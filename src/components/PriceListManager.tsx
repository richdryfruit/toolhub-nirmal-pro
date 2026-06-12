import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Upload, History, Trash2, Undo2, AlertTriangle, FileSpreadsheet, Check } from "lucide-react";
import {
  Sheet as Drawer,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  findMatchingBrand,
  parseWorkbook,
  autoMapHeaders,
  headersIdentical,
  importPriceList,
  fetchHistory,
  undoLast,
  listActiveBrands,
  deleteBrand,
  EMPTY_MAPPING,
  type BrandMatch,
  type ParsedSheet,
  type SheetMapping,
  type HistoryRow,
  type BrandSummary,
  type SheetImportPlan,
} from "@/lib/priceListAdmin";

interface Props {
  open: boolean;
  onClose: () => void;
}

type Step = 1 | 2 | 3 | 4;
type Tab = "upload" | "history" | "brands";

export function PriceListManager({ open, onClose }: Props) {
  const [tab, setTab] = useState<Tab>("upload");

  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="font-display uppercase tracking-wide">
            Price List Manager
          </SheetTitle>
          <SheetDescription>
            Staff-only tools to upload, manage, and roll back brand price lists.
          </SheetDescription>
        </SheetHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="mt-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="upload">
              <Upload className="mr-1" /> Upload
            </TabsTrigger>
            <TabsTrigger value="history">
              <History className="mr-1" /> History
            </TabsTrigger>
            <TabsTrigger value="brands">
              <FileSpreadsheet className="mr-1" /> Brands
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="mt-4">
            <UploadFlow onDone={() => setTab("history")} />
          </TabsContent>
          <TabsContent value="history" className="mt-4">
            <HistoryPanel />
          </TabsContent>
          <TabsContent value="brands" className="mt-4">
            <ManageBrandsPanel />
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Drawer>
  );
}

// =================== Upload flow ===================

function UploadFlow({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<Step>(1);
  const [companyName, setCompanyName] = useState("");
  const [match, setMatch] = useState<BrandMatch | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const [overwriteAck, setOverwriteAck] = useState(false);
  const [existingCount, setExistingCount] = useState<number | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [sheets, setSheets] = useState<ParsedSheet[]>([]);
  const [selectedSheets, setSelectedSheets] = useState<Record<string, boolean>>({});
  const [mappings, setMappings] = useState<Record<string, SheetMapping>>({});
  const [importing, setImporting] = useState(false);

  // Fuzzy-match company name as the user types
  useEffect(() => {
    const q = companyName.trim();
    if (!q) {
      setMatch(null);
      setExistingCount(null);
      setOverwriteAck(false);
      return;
    }
    setMatchLoading(true);
    const t = setTimeout(async () => {
      const m = await findMatchingBrand(q);
      setMatch(m);
      setMatchLoading(false);
      if (m) {
        // Fetch count
        try {
          const { supabase } = await import("@/integrations/supabase/client");
          const { data } = await (supabase as unknown as {
            rpc: (n: string, a: Record<string, unknown>) => Promise<{ data: unknown }>;
          }).rpc("count_table_rows", { p_table_name: m.table_name });
          setExistingCount(typeof data === "number" ? data : Number(data ?? 0));
        } catch {
          setExistingCount(null);
        }
      } else {
        setExistingCount(null);
        setOverwriteAck(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [companyName]);

  const onFile = async (f: File) => {
    setFile(f);
    try {
      const parsed = await parseWorkbook(f);
      setSheets(parsed);
      const sel: Record<string, boolean> = {};
      const maps: Record<string, SheetMapping> = {};
      parsed.forEach((s) => {
        sel[s.name] = !s.autoSkipped;
        maps[s.name] = autoMapHeaders(s.headers);
      });
      setSelectedSheets(sel);
      setMappings(maps);
      setStep(2);
    } catch (e) {
      toast.error(`Failed to read workbook: ${(e as Error).message}`);
    }
  };

  const selectedList = sheets.filter((s) => selectedSheets[s.name]);
  const shared = headersIdentical(selectedList);

  const canStep1Next = companyName.trim().length > 0 && (!match || overwriteAck);
  const canStep3Next =
    selectedList.length > 0 &&
    selectedList.every((s) => {
      const m = mappings[s.name] ?? EMPTY_MAPPING;
      return m.model_no != null && m.description != null && m.price != null;
    });

  const doImport = async () => {
    setImporting(true);
    try {
      const plans: SheetImportPlan[] = selectedList.map((s) => ({
        sheet: s,
        mapping: mappings[s.name] ?? EMPTY_MAPPING,
      }));
      const result = await importPriceList({
        companyName: companyName.trim(),
        overwriteOf: match && overwriteAck ? match : null,
        plans,
      });
      const failures = result.perSheet.filter((p) => p.error);
      if (failures.length && result.totalInserted === 0) {
        toast.error(
          `Import failed. ${failures.map((f) => `${f.sheet}: ${f.error}`).join("; ")}`,
        );
      } else {
        const breakdown = result.perSheet
          .map((p) => `${p.sheet}: ${p.inserted}${p.error ? ` (err: ${p.error})` : ""}`)
          .join(", ");
        toast.success(
          `Imported ${result.totalInserted} products for ${result.companyName} (${breakdown})`,
        );
        onDone();
        // Reset
        setStep(1);
        setCompanyName("");
        setFile(null);
        setSheets([]);
        setSelectedSheets({});
        setMappings({});
        setOverwriteAck(false);
        setMatch(null);
      }
    } catch (e) {
      toast.error(`Import failed: ${(e as Error).message}`);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Stepper step={step} />

      {step === 1 && (
        <div className="space-y-4">
          <div>
            <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Brand / Company name
            </label>
            <Input
              autoFocus
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Bosch, Hilti, Sandvik…"
              className="mt-1"
            />
          </div>
          {matchLoading && (
            <div className="text-xs text-muted-foreground flex items-center gap-2">
              <Loader2 className="animate-spin" size={12} /> checking…
            </div>
          )}
          {match && (
            <div className="border border-amber-400 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-3">
              <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200 text-sm">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                <div>
                  A price list for <strong>{match.company_name}</strong> already exists
                  {existingCount != null ? ` (${existingCount} products)` : ""}.
                  Do you want to overwrite it?
                </div>
              </div>
              <label className="flex items-start gap-2 text-sm cursor-pointer">
                <Checkbox
                  checked={overwriteAck}
                  onCheckedChange={(c) => setOverwriteAck(c === true)}
                />
                <span>Yes, overwrite the existing price list for {match.company_name}</span>
              </label>
              <div className="text-xs text-red-700 dark:text-red-400 border-l-2 border-red-500 pl-2">
                Warning: Overwriting will permanently delete all
                {existingCount != null ? ` ${existingCount}` : ""} existing products for this
                brand. This cannot be undone except via the Undo Last Change option.
              </div>
            </div>
          )}
          <div className="flex justify-end">
            <Button disabled={!canStep1Next} onClick={() => setStep(2)}>
              Next: Upload file
            </Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          {!file && (
            <div>
              <label className="block border-2 border-dashed border-border p-8 text-center cursor-pointer hover:border-primary transition-colors">
                <Upload className="mx-auto mb-2 text-muted-foreground" />
                <div className="text-sm">Click to select an Excel file (.xlsx, .xls)</div>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onFile(f);
                  }}
                />
              </label>
            </div>
          )}
          {file && sheets.length > 0 && (
            <>
              <div className="text-xs text-muted-foreground">
                {file.name} — {sheets.length} sheets detected
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto border hairline p-3">
                {sheets.map((s) => (
                  <div
                    key={s.name}
                    className="border hairline p-3 space-y-2 bg-background/60"
                  >
                    <label className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={!!selectedSheets[s.name]}
                        onCheckedChange={(c) =>
                          setSelectedSheets((prev) => ({ ...prev, [s.name]: c === true }))
                        }
                      />
                      <span className="font-semibold text-sm">{s.name}</span>
                      <span className="text-xs text-muted-foreground">
                        ({s.totalRows} rows, {s.headers.length} cols)
                      </span>
                      {s.autoSkipped && (
                        <span className="text-[10px] font-mono uppercase tracking-wider text-amber-600">
                          Skipped — {s.skipReason}
                        </span>
                      )}
                    </label>
                    {selectedSheets[s.name] && (
                      <div className="text-xs overflow-x-auto">
                        <table className="text-xs">
                          <thead>
                            <tr className="text-muted-foreground">
                              {s.headers.slice(0, 6).map((h, i) => (
                                <th key={i} className="px-2 py-1 text-left font-mono">
                                  {h || `col ${i + 1}`}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {s.rows.slice(0, 2).map((r, ri) => (
                              <tr key={ri}>
                                {r.slice(0, 6).map((c, ci) => (
                                  <td key={ci} className="px-2 py-1 border-t hairline">
                                    {c == null ? "—" : String(c)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex justify-between">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button
                  disabled={selectedList.length === 0}
                  onClick={() => setStep(3)}
                >
                  Next: Map columns
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          {shared ? (
            <MappingEditor
              title="All selected sheets share headers — one mapping applies to all"
              headers={selectedList[0].headers}
              mapping={mappings[selectedList[0].name] ?? EMPTY_MAPPING}
              onChange={(m) => {
                const next = { ...mappings };
                selectedList.forEach((s) => (next[s.name] = m));
                setMappings(next);
              }}
              previewRows={selectedList[0].rows.slice(0, 5)}
            />
          ) : (
            selectedList.map((s) => (
              <MappingEditor
                key={s.name}
                title={`Sheet: ${s.name}`}
                headers={s.headers}
                mapping={mappings[s.name] ?? EMPTY_MAPPING}
                onChange={(m) => setMappings((prev) => ({ ...prev, [s.name]: m }))}
                previewRows={s.rows.slice(0, 5)}
              />
            ))
          )}
          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => setStep(2)}>
              Back
            </Button>
            <Button disabled={!canStep3Next} onClick={() => setStep(4)}>
              Next: Confirm import
            </Button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4">
          <div className="border hairline-strong p-4 space-y-2 text-sm">
            <div>
              <strong>Company:</strong> {companyName}
            </div>
            <div>
              <strong>Action:</strong>{" "}
              {match && overwriteAck
                ? `Overwrite existing table ${match.table_name}`
                : `Create new table`}
            </div>
            <div>
              <strong>Sheets to import:</strong>{" "}
              {selectedList.map((s) => s.name).join(", ")}
            </div>
          </div>
          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => setStep(3)} disabled={importing}>
              Back
            </Button>
            <Button onClick={doImport} disabled={importing}>
              {importing ? (
                <>
                  <Loader2 className="animate-spin" /> Importing…
                </>
              ) : (
                <>
                  <Check /> Import
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Stepper({ step }: { step: Step }) {
  const labels = ["Company", "Sheets", "Columns", "Import"];
  return (
    <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider">
      {labels.map((l, i) => {
        const n = (i + 1) as Step;
        const active = n === step;
        const done = n < step;
        return (
          <div key={l} className="flex items-center gap-2">
            <div
              className={`w-6 h-6 grid place-content-center border ${
                active
                  ? "bg-primary text-primary-foreground border-primary"
                  : done
                    ? "bg-primary/20 border-primary text-primary"
                    : "border-border text-muted-foreground"
              }`}
            >
              {n}
            </div>
            <span
              className={active ? "text-foreground" : done ? "text-primary" : "text-muted-foreground"}
            >
              {l}
            </span>
            {i < labels.length - 1 && <span className="text-muted-foreground">›</span>}
          </div>
        );
      })}
    </div>
  );
}

function MappingEditor({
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
  const fields: Array<{ key: keyof SheetMapping; label: string; required: boolean }> = [
    { key: "model_no", label: "Model No / Item Code", required: true },
    { key: "description", label: "Description", required: true },
    { key: "price", label: "Price", required: true },
    { key: "hsn_code", label: "HSN Code", required: false },
    { key: "category", label: "Category", required: false },
  ];
  const opts = headers.map((h, i) => ({
    value: i,
    label: `${h || `col ${i + 1}`} (col ${i + 1})`,
  }));
  return (
    <div className="border hairline-strong p-3 space-y-3">
      <div className="font-semibold text-sm">{title}</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {fields.map((f) => (
          <div key={f.key}>
            <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              {f.label} {f.required && <span className="text-red-500">*</span>}
            </label>
            <select
              value={mapping[f.key] ?? ""}
              onChange={(e) => {
                const v = e.target.value === "" ? null : Number(e.target.value);
                onChange({ ...mapping, [f.key]: v });
              }}
              className="mt-1 w-full h-9 border border-input bg-background px-2 text-sm rounded-md"
            >
              <option value="">— not mapped —</option>
              {opts.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="text-xs w-full">
          <thead>
            <tr className="text-muted-foreground font-mono uppercase tracking-wider">
              {fields.map((f) => (
                <th key={f.key} className="px-2 py-1 text-left">
                  {f.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {previewRows.map((r, i) => (
              <tr key={i} className="border-t hairline">
                {fields.map((f) => {
                  const idx = mapping[f.key];
                  const v = idx == null ? null : r[idx];
                  return (
                    <td key={f.key} className="px-2 py-1">
                      {v == null ? "—" : String(v)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// =================== History panel ===================

function HistoryPanel() {
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [undoing, setUndoing] = useState(false);

  const load = async () => {
    setLoading(true);
    setRows(await fetchHistory(50));
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const lastUndoable = rows.find((r) => r.action !== "undo");
  const alreadyUndone =
    lastUndoable &&
    rows.some(
      (r) =>
        r.action === "undo" && new Date(r.performed_at) > new Date(lastUndoable.performed_at),
    );

  const doUndo = async () => {
    setUndoing(true);
    const res = await undoLast();
    setUndoing(false);
    setConfirmUndo(false);
    if (res.ok) toast.success(res.message);
    else toast.error(res.message);
    await load();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xs text-muted-foreground">
          Only the most recent change can be undone.
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={!lastUndoable || alreadyUndone || undoing}
          onClick={() => setConfirmUndo(true)}
        >
          <Undo2 /> Undo Last Change
        </Button>
      </div>

      {loading ? (
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <Loader2 className="animate-spin" size={14} /> loading…
        </div>
      ) : rows.length === 0 ? (
        <div className="text-sm text-muted-foreground">No history yet.</div>
      ) : (
        <div className="border hairline max-h-[60vh] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="bg-background/40 sticky top-0">
              <tr className="text-left font-mono uppercase tracking-wider text-muted-foreground">
                <th className="px-3 py-2">Time</th>
                <th className="px-3 py-2">Company</th>
                <th className="px-3 py-2">Action</th>
                <th className="px-3 py-2 text-right">Rows</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t hairline">
                  <td className="px-3 py-2 whitespace-nowrap">
                    {new Date(r.performed_at).toLocaleString()}
                  </td>
                  <td className="px-3 py-2">{r.company_name}</td>
                  <td className="px-3 py-2">{describeAction(r)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {countRows(r.rows_after) || countRows(r.rows_before) || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AlertDialog open={confirmUndo} onOpenChange={setConfirmUndo}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Undo last change?</AlertDialogTitle>
            <AlertDialogDescription>
              {lastUndoable
                ? `This will undo: ${describeAction(lastUndoable)} for ${lastUndoable.company_name} performed at ${new Date(lastUndoable.performed_at).toLocaleString()}.`
                : "Nothing to undo."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={undoing}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={doUndo} disabled={undoing}>
              {undoing ? <Loader2 className="animate-spin" /> : "Undo"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function describeAction(h: HistoryRow): string {
  const before = countRows(h.rows_before);
  const after = countRows(h.rows_after);
  switch (h.action) {
    case "overwrite":
      return `Overwritten (${before} → ${after} products)`;
    case "create":
      return `New table created (${after} products)`;
    case "delete":
      return `Deleted (${before} products)`;
    case "undo":
      return "Undo performed";
    default:
      return h.action;
  }
}

function countRows(j: unknown): number {
  return Array.isArray(j) ? j.length : 0;
}

// =================== Manage brands panel ===================

function ManageBrandsPanel() {
  const [rows, setRows] = useState<BrandSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState<BrandSummary | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setRows(await listActiveBrands());
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const doDelete = async () => {
    if (!confirm) return;
    if (typeof window !== "undefined" && sessionStorage.getItem("isStaffMode") !== "true") {
      toast.error("Staff mode required.");
      setConfirm(null);
      return;
    }
    setBusy(true);
    const res = await deleteBrand(confirm);
    setBusy(false);
    setConfirm(null);
    if (res.ok) toast.success(res.message);
    else toast.error(res.message);
    await load();
  };


  if (loading) {
    return (
      <div className="text-sm text-muted-foreground flex items-center gap-2">
        <Loader2 className="animate-spin" size={14} /> loading…
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="border hairline">
        <table className="w-full text-xs">
          <thead className="bg-background/40">
            <tr className="text-left font-mono uppercase tracking-wider text-muted-foreground">
              <th className="px-3 py-2">Company</th>
              <th className="px-3 py-2">Table</th>
              <th className="px-3 py-2 text-right">Products</th>
              <th className="px-3 py-2">Updated</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.table_name} className="border-t hairline">
                <td className="px-3 py-2 font-semibold">
                  {r.company_name}
                  {r.is_standard && (
                    <span className="ml-2 text-[10px] font-mono uppercase text-muted-foreground">
                      standard
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 font-mono text-muted-foreground">{r.table_name}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.product_count}</td>
                <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">
                  {r.last_updated ? new Date(r.last_updated).toLocaleDateString() : "—"}
                </td>
                <td className="px-3 py-2 text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirm(r)}
                    disabled={r.product_count === 0}
                  >
                    <Trash2 className="text-red-500" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete brand?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm &&
                `Are you sure you want to delete all ${confirm.product_count} products for ${confirm.company_name}? They will be removed from search and quotation.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={doDelete} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
