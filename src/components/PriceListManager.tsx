import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Loader2,
  Upload,
  AlertTriangle,
  FileSpreadsheet,
  Check,
  ChevronLeft,
  X,
} from "lucide-react";
import {
  Sheet as Drawer,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useDebounced } from "@/hooks/useDebounced";
import {
  findMatchingBrand,
  parseWorkbook,
  autoMapHeaders,
  headersIdentical,
  importPriceList,
  EMPTY_MAPPING,
  type BrandMatch,
  type ParsedSheet,
  type SheetMapping,
  type SheetImportPlan,
  type FieldKey,
  type ImportProgress,
} from "@/lib/priceListAdmin";

interface Props {
  open: boolean;
  onClose: () => void;
}

type Step = "brand" | "file" | "mapping" | "importing" | "done";

const REQUIRED_FIELDS: FieldKey[] = ["model_no", "description", "price"];

const FIELD_LABELS: Record<FieldKey, string> = {
  model_no: "Model Number / Item Code *",
  item_name: "Item Name",
  description: "Description *",
  price: "Price *",
  hsn_code: "HSN Code",
  category: "Group / Category",
  brand: "Brand",
};

export function PriceListManager({ open, onClose }: Props) {
  const [step, setStep] = useState<Step>("brand");

  // Phase A
  const [brandInput, setBrandInput] = useState("");
  const debouncedBrand = useDebounced(brandInput, 250);
  const [match, setMatch] = useState<BrandMatch | null>(null);
  const [checkingMatch, setCheckingMatch] = useState(false);
  const [overwriteChoice, setOverwriteChoice] = useState<"overwrite" | "new" | null>(null);

  // Phase B
  const [file, setFile] = useState<File | null>(null);
  const [sheets, setSheets] = useState<ParsedSheet[]>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [parsing, setParsing] = useState(false);

  // Phase C
  const [mappings, setMappings] = useState<Record<string, SheetMapping>>({});
  const [sharedMapping, setSharedMapping] = useState<SheetMapping>(EMPTY_MAPPING);
  const [shared, setShared] = useState(true);

  // Phase D
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [result, setResult] = useState<null | {
    ok: boolean;
    message: string;
    total?: number;
    perSheet?: Array<{ sheet: string; inserted: number; error?: string }>;
  }>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setStep("brand");
    setBrandInput("");
    setMatch(null);
    setOverwriteChoice(null);
    setFile(null);
    setSheets([]);
    setSelected({});
    setMappings({});
    setSharedMapping(EMPTY_MAPPING);
    setShared(true);
    setProgress(null);
    setResult(null);
  };

  useEffect(() => {
    if (!open) {
      // Delay to allow closing animation
      const t = setTimeout(reset, 200);
      return () => clearTimeout(t);
    }
  }, [open]);

  // Fuzzy match on brand input
  useEffect(() => {
    let cancelled = false;
    if (debouncedBrand.trim().length < 2) {
      setMatch(null);
      setCheckingMatch(false);
      return;
    }
    setCheckingMatch(true);
    findMatchingBrand(debouncedBrand)
      .then((m) => {
        if (!cancelled) {
          setMatch(m);
          setCheckingMatch(false);
        }
      })
      .catch(() => {
        if (!cancelled) setCheckingMatch(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedBrand]);

  const effectiveBrandName =
    overwriteChoice === "overwrite" && match ? match.company_name : brandInput.trim();

  const canContinueFromBrand =
    brandInput.trim().length >= 2 && (!match || overwriteChoice !== null);

  const goToFile = () => {
    if (!canContinueFromBrand) return;
    setStep("file");
  };

  const onFileChosen = async (f: File) => {
    setFile(f);
    setParsing(true);
    try {
      const parsed = await parseWorkbook(f);
      setSheets(parsed);
      const sel: Record<string, boolean> = {};
      const maps: Record<string, SheetMapping> = {};
      for (const s of parsed) {
        sel[s.name] = !s.autoSkipped;
        maps[s.name] = autoMapHeaders(s.headers);
      }
      setSelected(sel);
      setMappings(maps);
      const activeSheets = parsed.filter((s) => sel[s.name]);
      if (activeSheets.length > 0) {
        const same = headersIdentical(activeSheets);
        setShared(same);
        setSharedMapping(autoMapHeaders(activeSheets[0].headers));
      }
    } catch (e) {
      toast.error(`Failed to read file: ${(e as Error).message}`);
      setFile(null);
    } finally {
      setParsing(false);
    }
  };

  const activeSheets = useMemo(
    () => sheets.filter((s) => selected[s.name]),
    [sheets, selected],
  );

  const goToMapping = () => {
    if (activeSheets.length === 0) {
      toast.error("Select at least one sheet.");
      return;
    }
    const same = headersIdentical(activeSheets);
    setShared(same);
    if (same) {
      setSharedMapping(autoMapHeaders(activeSheets[0].headers));
    }
    setStep("mapping");
  };

  const getMappingFor = (sheetName: string): SheetMapping =>
    shared ? sharedMapping : mappings[sheetName] ?? EMPTY_MAPPING;

  const setMappingFor = (sheetName: string, m: SheetMapping) => {
    if (shared) setSharedMapping(m);
    else setMappings((prev) => ({ ...prev, [sheetName]: m }));
  };

  const mappingValid = (m: SheetMapping) =>
    REQUIRED_FIELDS.every((f) => m[f] != null);

  const allMappingsValid = shared
    ? mappingValid(sharedMapping)
    : activeSheets.every((s) => mappingValid(mappings[s.name] ?? EMPTY_MAPPING));

  const runImport = async () => {
    setStep("importing");
    setProgress({ stage: "clearing" });
    setResult(null);
    const plans: SheetImportPlan[] = activeSheets.map((s) => ({
      sheet: s,
      mapping: shared ? sharedMapping : mappings[s.name] ?? EMPTY_MAPPING,
    }));
    try {
      const r = await importPriceList({
        companyName: effectiveBrandName,
        overwriteOf: overwriteChoice === "overwrite" ? match : null,
        plans,
        onProgress: (p) => setProgress(p),
      });
      const anyErr = r.perSheet.some((s) => s.error);
      setResult({
        ok: !anyErr,
        message: anyErr
          ? `Imported ${r.totalInserted} products with some sheet errors.`
          : `Successfully imported ${r.totalInserted} products for ${r.companyName}.`,
        total: r.totalInserted,
        perSheet: r.perSheet,
      });
      if (anyErr) {
        toast.error("Import completed with errors — see details.");
      } else {
        toast.success(`Imported ${r.totalInserted} products for ${r.companyName}`);
      }
      setStep("done");
    } catch (e) {
      const msg = (e as Error).message;
      console.error("[importPriceList]", e);
      toast.error(msg);
      setResult({ ok: false, message: msg });
      setStep("done");
    }
  };

  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-3xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="font-display uppercase tracking-wide">
            Price List Manager
          </SheetTitle>
          <SheetDescription>
            Upload an Excel price list and import it into a brand table.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          <Stepper step={step} />

          {step === "brand" && (
            <section className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-2">
                  Brand / Company Name
                </label>
                <Input
                  value={brandInput}
                  onChange={(e) => {
                    setBrandInput(e.target.value);
                    setOverwriteChoice(null);
                  }}
                  placeholder="e.g. Taparia, Bosch, or a new brand"
                  autoFocus
                />
                {checkingMatch && (
                  <p className="mt-2 text-xs text-muted-foreground flex items-center gap-1">
                    <Loader2 size={12} className="animate-spin" /> Checking existing brands…
                  </p>
                )}
              </div>

              {match && (
                <div className="border border-yellow-500/40 bg-yellow-500/10 p-4 rounded-md">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={18} className="text-yellow-600 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold">
                        A price list for {match.company_name} already exists with{" "}
                        {match.product_count} product{match.product_count === 1 ? "" : "s"}.
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Do you want to overwrite it?
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant={overwriteChoice === "overwrite" ? "default" : "outline"}
                          onClick={() => setOverwriteChoice("overwrite")}
                        >
                          Yes, overwrite
                        </Button>
                        <Button
                          size="sm"
                          variant={overwriteChoice === "new" ? "default" : "outline"}
                          onClick={() => setOverwriteChoice("new")}
                        >
                          No, create a new version
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {!match && debouncedBrand.trim().length >= 2 && !checkingMatch && (
                <p className="text-xs text-muted-foreground">
                  No existing brand found — a new table will be created.
                </p>
              )}

              <div className="flex justify-end pt-2">
                <Button onClick={goToFile} disabled={!canContinueFromBrand}>
                  Continue <span aria-hidden>→</span>
                </Button>
              </div>
            </section>
          )}

          {step === "file" && (
            <section className="space-y-4">
              <BackRow onBack={() => setStep("brand")} label="Change brand name" />
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-2">
                  Excel File (.xlsx, .xls)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onFileChosen(f);
                  }}
                />
                <Button
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={parsing}
                >
                  {parsing ? (
                    <>
                      <Loader2 className="animate-spin mr-2" size={14} /> Reading…
                    </>
                  ) : (
                    <>
                      <Upload size={14} className="mr-2" />{" "}
                      {file ? "Choose a different file" : "Choose file"}
                    </>
                  )}
                </Button>
                {file && (
                  <p className="mt-2 text-xs text-muted-foreground flex items-center gap-1">
                    <FileSpreadsheet size={12} /> {file.name}
                  </p>
                )}
              </div>

              {sheets.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider">
                    Select sheets to import
                  </p>
                  {sheets.map((s) => (
                    <div
                      key={s.name}
                      className="border rounded-md p-3 flex items-start gap-3"
                    >
                      <Checkbox
                        checked={!!selected[s.name]}
                        onCheckedChange={(v) =>
                          setSelected((prev) => ({ ...prev, [s.name]: !!v }))
                        }
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm">{s.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {s.totalRows} rows · {s.headers.length} cols
                          </span>
                          {s.autoSkipped && (
                            <span className="text-[10px] uppercase tracking-wider text-yellow-700 bg-yellow-500/10 px-2 py-0.5 rounded">
                              {s.skipReason ?? "Auto-skipped"}
                            </span>
                          )}
                        </div>
                        {selected[s.name] && s.rows.length > 0 && (
                          <PreviewTable headers={s.headers} rows={s.rows.slice(0, 3)} />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {sheets.length > 0 && (
                <div className="flex justify-end pt-2">
                  <Button onClick={goToMapping} disabled={activeSheets.length === 0}>
                    Continue to Column Mapping →
                  </Button>
                </div>
              )}
            </section>
          )}

          {step === "mapping" && (
            <section className="space-y-6">
              <BackRow onBack={() => setStep("file")} label="Back to sheets" />
              {shared ? (
                <MappingPanel
                  title="Column Mapping (all sheets share the same headers)"
                  headers={activeSheets[0]?.headers ?? []}
                  mapping={sharedMapping}
                  onChange={(m) => setSharedMapping(m)}
                  previewRows={activeSheets[0]?.rows.slice(0, 5) ?? []}
                />
              ) : (
                activeSheets.map((s) => (
                  <MappingPanel
                    key={s.name}
                    title={`Column Mapping — ${s.name}`}
                    headers={s.headers}
                    mapping={mappings[s.name] ?? EMPTY_MAPPING}
                    onChange={(m) => setMappingFor(s.name, m)}
                    previewRows={s.rows.slice(0, 5)}
                  />
                ))
              )}

              {!allMappingsValid && (
                <p className="text-xs text-red-600">
                  Model Number, Description and Price are required for every selected sheet.
                </p>
              )}

              <div className="flex justify-end pt-2">
                <Button onClick={runImport} disabled={!allMappingsValid}>
                  Confirm Mapping & Import
                </Button>
              </div>
            </section>
          )}

          {step === "importing" && (
            <section className="py-10 text-center space-y-3">
              <Loader2 className="animate-spin inline" size={28} />
              <p className="text-sm text-muted-foreground">
                {progress?.stage === "clearing" && "Clearing existing rows…"}
                {progress?.stage === "creating" && "Creating new brand table…"}
                {progress?.stage === "inserting" &&
                  `Importing sheet ${progress.sheetIndex} of ${progress.sheetCount}: ${progress.sheetName}`}
                {progress?.stage === "registering" && "Registering brand…"}
                {!progress && "Starting…"}
              </p>
            </section>
          )}

          {step === "done" && result && (
            <section className="space-y-4">
              <div
                className={`p-4 rounded-md border flex items-start gap-2 ${
                  result.ok
                    ? "border-green-500/40 bg-green-500/10"
                    : "border-red-500/40 bg-red-500/10"
                }`}
              >
                {result.ok ? (
                  <Check size={18} className="text-green-700 mt-0.5" />
                ) : (
                  <X size={18} className="text-red-700 mt-0.5" />
                )}
                <p className="text-sm">{result.message}</p>
              </div>
              {result.perSheet && result.perSheet.length > 0 && (
                <div className="border rounded-md divide-y text-sm">
                  {result.perSheet.map((s) => (
                    <div key={s.sheet} className="p-2 flex justify-between gap-3">
                      <span className="truncate">{s.sheet}</span>
                      <span
                        className={
                          s.error ? "text-red-600 text-xs" : "text-muted-foreground text-xs"
                        }
                      >
                        {s.error ? `Error: ${s.error}` : `${s.inserted} rows`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={reset}>
                  Import another
                </Button>
                <Button onClick={onClose}>Done</Button>
              </div>
            </section>
          )}
        </div>
      </SheetContent>
    </Drawer>
  );
}

function BackRow({ onBack, label }: { onBack: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onBack}
      className="text-xs text-muted-foreground inline-flex items-center gap-1 hover:text-foreground"
    >
      <ChevronLeft size={12} /> {label}
    </button>
  );
}

function Stepper({ step }: { step: Step }) {
  const items: Array<{ key: Step | "importing"; label: string }> = [
    { key: "brand", label: "Brand" },
    { key: "file", label: "File & Sheets" },
    { key: "mapping", label: "Mapping" },
    { key: "done", label: "Import" },
  ];
  const idxOf = (s: Step) =>
    s === "brand" ? 0 : s === "file" ? 1 : s === "mapping" ? 2 : 3;
  const active = idxOf(step);
  return (
    <ol className="flex items-center gap-2 text-[11px] uppercase tracking-wider">
      {items.map((it, i) => (
        <li key={it.key} className="flex items-center gap-2">
          <span
            className={`px-2 py-1 rounded ${
              i === active
                ? "bg-primary text-primary-foreground"
                : i < active
                  ? "bg-muted text-foreground"
                  : "bg-muted/40 text-muted-foreground"
            }`}
          >
            {i + 1}. {it.label}
          </span>
          {i < items.length - 1 && <span className="text-muted-foreground">›</span>}
        </li>
      ))}
    </ol>
  );
}

function PreviewTable({
  headers,
  rows,
}: {
  headers: string[];
  rows: (string | number | null)[][];
}) {
  return (
    <div className="mt-2 overflow-x-auto border rounded-sm">
      <table className="text-[11px] w-full">
        <thead className="bg-muted/40">
          <tr>
            {headers.map((h, i) => (
              <th key={i} className="px-2 py-1 text-left font-semibold whitespace-nowrap">
                {h || `Col ${i + 1}`}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri} className="border-t">
              {headers.map((_, ci) => (
                <td key={ci} className="px-2 py-1 whitespace-nowrap">
                  {r[ci] == null ? "" : String(r[ci])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MappingPanel({
  title,
  headers,
  mapping,
  onChange,
  previewRows,
}: {
  title: string;
  headers: string[];
  mapping: SheetMapping;
  onChange: (m: SheetMapping) => void;
  previewRows: (string | number | null)[][];
}) {
  const fields: FieldKey[] = [
    "model_no",
    "item_name",
    "description",
    "price",
    "hsn_code",
    "category",
    "brand",
  ];

  const applyPreview = (row: (string | number | null)[]) => {
    const cell = (i: number | null) => (i == null ? "" : row[i] == null ? "" : String(row[i]));
    return {
      model_no: cell(mapping.model_no),
      item_name: cell(mapping.item_name),
      description: cell(mapping.description),
      price: cell(mapping.price),
      hsn_code: cell(mapping.hsn_code),
      category: cell(mapping.category),
      brand: cell(mapping.brand),
    };
  };

  return (
    <div className="border rounded-md p-4 space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wider">{title}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map((f) => (
          <label key={f} className="flex flex-col gap-1 text-xs">
            <span className="font-medium">{FIELD_LABELS[f]}</span>
            <select
              className="border rounded-sm px-2 py-1.5 bg-background"
              value={mapping[f] == null ? "" : String(mapping[f])}
              onChange={(e) => {
                const v = e.target.value === "" ? null : Number(e.target.value);
                onChange({ ...mapping, [f]: v });
              }}
            >
              <option value="">— none —</option>
              {headers.map((h, i) => (
                <option key={i} value={i}>
                  {h || `Col ${i + 1}`}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      {previewRows.length > 0 && (
        <div className="overflow-x-auto border rounded-sm">
          <table className="text-[11px] w-full">
            <thead className="bg-muted/40">
              <tr>
                <th className="px-2 py-1 text-left">Model</th>
                <th className="px-2 py-1 text-left">Item Name</th>
                <th className="px-2 py-1 text-left">Description</th>
                <th className="px-2 py-1 text-left">Price</th>
                <th className="px-2 py-1 text-left">HSN</th>
                <th className="px-2 py-1 text-left">Category</th>
                <th className="px-2 py-1 text-left">Brand</th>
              </tr>
            </thead>
            <tbody>
              {previewRows.map((r, ri) => {
                const p = applyPreview(r);
                return (
                  <tr key={ri} className="border-t">
                    <td className="px-2 py-1 whitespace-nowrap">{p.model_no}</td>
                    <td className="px-2 py-1 whitespace-nowrap">{p.item_name}</td>
                    <td className="px-2 py-1 whitespace-nowrap">{p.description}</td>
                    <td className="px-2 py-1 whitespace-nowrap">{p.price}</td>
                    <td className="px-2 py-1 whitespace-nowrap">{p.hsn_code}</td>
                    <td className="px-2 py-1 whitespace-nowrap">{p.category}</td>
                    <td className="px-2 py-1 whitespace-nowrap">{p.brand}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
