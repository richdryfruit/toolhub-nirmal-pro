import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  FileText,
  CheckCircle2,
  TrendingUp,
  IndianRupee,
  ArrowUp,
  ArrowDown,
  Inbox,
  Clock,

} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useStaffMode, getStaffMode, isBossMode } from "@/lib/staffMode";
import { useTheme } from "@/lib/theme";
import { formatINR } from "@/lib/taparia";

// Theme-aware Recharts palette
const CHART_DARK = {
  grid: "#2d2d2d",
  axis: "#9e9e9e",
  tooltipBg: "#121212",
  tooltipBorder: "#2d2d2d",
  tooltipText: "#ffffff",
  primary: "#E8820C",
  secondary: "#9e9e9e",
};
const CHART_LIGHT = {
  grid: "hsl(var(--border))",
  axis: "hsl(var(--muted-foreground))",
  tooltipBg: "hsl(var(--background))",
  tooltipBorder: "hsl(var(--border))",
  tooltipText: "hsl(var(--foreground))",
  primary: "#E8820C",
  secondary: "#9ca3af",
};

type Status = "Quoted" | "Follow-up Due" | "Converted" | "Lost";

interface SnapshotItem {
  brand: string;
  model_no: string;
  description: string;
  qty: number;
  unit_price: number;
  discount_pct: number;
  line_total: number;
  line_total_incl_gst: number;
}
interface Snapshot {
  items: SnapshotItem[];
  grand_total_incl_gst: number;
}
interface Row {
  id: string;
  company_name: string;
  created_at: string;
  status: Status;
  status_updated_at: string;
  grand_total: number | null;
  quotation_snapshot: Snapshot | null;
}

const BRANDS = ["Taparia", "Stanley", "Bosch", "Kristeel"] as const;
type Brand = (typeof BRANDS)[number];
type BrandFilter = "All" | Brand;

const STATUS_COLORS: Record<Status, string> = {
  Quoted: "#60a5fa",
  "Follow-up Due": "#fbbf24",
  Converted: "#34d399",
  Lost: "#f87171",
};

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Performance Dashboard — Staff" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  beforeLoad: () => {
    if (typeof window !== "undefined" && !getStaffMode()) {
      throw redirect({ to: "/" });
    }
  },
  component: DashboardPage,
});

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function monthLabel(d: Date) {
  return d.toLocaleString("en-IN", { month: "long", year: "numeric" });
}
function startOfMonth(y: number, m: number) {
  return new Date(y, m, 1).getTime();
}
function endOfMonth(y: number, m: number) {
  return new Date(y, m + 1, 1).getTime();
}
function pctChange(curr: number, prev: number) {
  if (prev === 0) return curr > 0 ? 100 : 0;
  return ((curr - prev) / prev) * 100;
}

function DashboardPage() {
  const staff = useStaffMode();
  const [theme] = useTheme();
  const C = theme === "dark" ? CHART_DARK : CHART_LIGHT;
  const navigate = useNavigate();
  const [rows, setRows] = useState<Row[]>([]);
  const [followupsDueCount, setFollowupsDueCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [brandFilter, setBrandFilter] = useState<BrandFilter>("All");

  useEffect(() => {
    if (!staff) navigate({ to: "/" });
  }, [staff, navigate]);

  const load = useCallback(async () => {
    setLoading(true);
    // pull 7 months of history for trend charts
    const sevenMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 6, 1).toISOString();
    const [{ data, error }, { count: fuCount }] = await Promise.all([
      supabase
        .from("quote_history")
        .select("id, company_name, created_at, status, status_updated_at, grand_total, quotation_snapshot")
        .gte("created_at", sevenMonthsAgo)
        .order("created_at", { ascending: false })
        .limit(2000),
      supabase
        .from("quote_history")
        .select("id", { count: "exact", head: true })
        .eq("status", "Follow-up Due"),
    ]);
    if (!error && data) setRows(data as unknown as Row[]);
    setFollowupsDueCount(fuCount ?? 0);
    setLastUpdated(new Date());
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  useEffect(() => {
    if (staff) load();
  }, [staff, load]);

  const prevYear = month === 0 ? year - 1 : year;
  const prevMonth = month === 0 ? 11 : month - 1;

  const inRange = (r: Row, y: number, m: number) => {
    const ts = new Date(r.created_at).getTime();
    return ts >= startOfMonth(y, m) && ts < endOfMonth(y, m);
  };

  // Filter row's snapshot items to brand, return matching items (or all if brand=All)
  const itemsForBrand = (r: Row): SnapshotItem[] => {
    const items = r.quotation_snapshot?.items ?? [];
    if (brandFilter === "All") return items;
    return items.filter((it) => it.brand === brandFilter);
  };

  // Value (incl GST) contributed by selected brand for this row
  const rowValueForBrand = (r: Row): number => {
    if (brandFilter === "All") return r.grand_total ?? 0;
    const its = itemsForBrand(r);
    return its.reduce((s, it) => s + (it.line_total_incl_gst ?? 0), 0);
  };

  const rowMatchesBrand = (r: Row): boolean => {
    if (brandFilter === "All") return true;
    return (r.quotation_snapshot?.items ?? []).some((it) => it.brand === brandFilter);
  };

  // Compute monthly aggregate (for stats, filtered by brand)
  const aggregateMonth = useCallback(
    (y: number, m: number) => {
      const monthRows = rows.filter((r) => inRange(r, y, m) && rowMatchesBrand(r));
      let totalQuoted = 0;
      let totalConverted = 0;
      let convertedCount = 0;
      const quotedCount = monthRows.length;
      for (const r of monthRows) {
        const v = rowValueForBrand(r);
        totalQuoted += v;
        if (r.status === "Converted") {
          convertedCount++;
          totalConverted += v;
        }
      }
      const rate = quotedCount > 0 ? (convertedCount / quotedCount) * 100 : 0;
      const avgDeal = quotedCount > 0 ? totalQuoted / quotedCount : 0;
      return { totalQuoted, totalConverted, rate, avgDeal, quotedCount, convertedCount, rows: monthRows };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [rows, brandFilter],
  );

  const curr = useMemo(() => aggregateMonth(year, month), [aggregateMonth, year, month]);
  const prev = useMemo(() => aggregateMonth(prevYear, prevMonth), [aggregateMonth, prevYear, prevMonth]);

  // Per-brand breakdown for current month (always computed against All rows)
  const brandTable = useMemo(() => {
    const monthRows = rows.filter((r) => inRange(r, year, month));
    return BRANDS.map((b) => {
      const rs = monthRows.filter((r) =>
        (r.quotation_snapshot?.items ?? []).some((it) => it.brand === b),
      );
      let quoted = 0;
      let converted = 0;
      let convertedCount = 0;
      for (const r of rs) {
        const v = (r.quotation_snapshot?.items ?? [])
          .filter((it) => it.brand === b)
          .reduce((s, it) => s + (it.line_total_incl_gst ?? 0), 0);
        quoted += v;
        if (r.status === "Converted") {
          convertedCount++;
          converted += v;
        }
      }
      const rate = rs.length > 0 ? (convertedCount / rs.length) * 100 : 0;
      return {
        brand: b,
        quotes: rs.length,
        quoted,
        convertedCount,
        converted,
        rate,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, year, month]);

  // Trend: last 6 months for selected brand
  const trendData = useMemo(() => {
    const arr: { month: string; quoted: number; converted: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(year, month - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      const agg = aggregateMonth(y, m);
      arr.push({
        month: d.toLocaleString("en-IN", { month: "short" }),
        quoted: Math.round(agg.totalQuoted),
        converted: Math.round(agg.totalConverted),
      });
    }
    return arr;
  }, [aggregateMonth, year, month]);

  // Top products for selected brand this month
  const topProducts = useMemo(() => {
    if (brandFilter === "All") return { quoted: [], converted: [] };
    const monthRows = rows.filter((r) => inRange(r, year, month));
    const tally = (filterConverted: boolean) => {
      const m = new Map<
        string,
        { model_no: string; description: string; times: number; qty: number; value: number }
      >();
      for (const r of monthRows) {
        if (filterConverted && r.status !== "Converted") continue;
        for (const it of r.quotation_snapshot?.items ?? []) {
          if (it.brand !== brandFilter) continue;
          const key = it.model_no;
          const ex = m.get(key) ?? {
            model_no: it.model_no,
            description: it.description,
            times: 0,
            qty: 0,
            value: 0,
          };
          ex.times += 1;
          ex.qty += it.qty;
          ex.value += it.line_total_incl_gst ?? 0;
          m.set(key, ex);
        }
      }
      return Array.from(m.values())
        .sort((a, b) => b.value - a.value)
        .slice(0, 10);
    };
    return { quoted: tally(false), converted: tally(true) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, year, month, brandFilter]);

  // Fastest converting customers this month
  const fastestCustomers = useMemo(() => {
    const monthRows = rows.filter(
      (r) => inRange(r, year, month) && r.status === "Converted" && rowMatchesBrand(r),
    );
    return monthRows
      .map((r) => {
        const days = Math.max(
          0,
          Math.round(
            (new Date(r.status_updated_at).getTime() - new Date(r.created_at).getTime()) /
              (24 * 60 * 60 * 1000),
          ),
        );
        const brandSet = new Set<string>();
        for (const it of r.quotation_snapshot?.items ?? []) brandSet.add(it.brand);
        return {
          id: r.id,
          company: r.company_name,
          days,
          value: rowValueForBrand(r),
          brands: Array.from(brandSet),
        };
      })
      .sort((a, b) => a.days - b.days || b.value - a.value)
      .slice(0, 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, year, month, brandFilter]);

  // Pipeline status this month
  const pipeline = useMemo(() => {
    const monthRows = rows.filter((r) => inRange(r, year, month) && rowMatchesBrand(r));
    const buckets: Record<Status, { count: number; value: number }> = {
      Quoted: { count: 0, value: 0 },
      "Follow-up Due": { count: 0, value: 0 },
      Converted: { count: 0, value: 0 },
      Lost: { count: 0, value: 0 },
    };
    for (const r of monthRows) {
      buckets[r.status].count += 1;
      buckets[r.status].value += rowValueForBrand(r);
    }
    return buckets;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, year, month, brandFilter]);

  // Top product across all brands this month (for MoM comparison)
  const topProductOverall = (rs: Row[]) => {
    const m = new Map<string, number>();
    for (const r of rs) {
      for (const it of r.quotation_snapshot?.items ?? []) {
        const key = `${it.brand} ${it.model_no}`;
        m.set(key, (m.get(key) ?? 0) + (it.line_total_incl_gst ?? 0));
      }
    }
    let best = "—";
    let bestV = 0;
    for (const [k, v] of m) {
      if (v > bestV) {
        bestV = v;
        best = k;
      }
    }
    return best;
  };
  const mostQuotedBrand = (rs: Row[]) => {
    const m = new Map<string, number>();
    for (const r of rs) {
      for (const it of r.quotation_snapshot?.items ?? []) {
        m.set(it.brand, (m.get(it.brand) ?? 0) + (it.line_total_incl_gst ?? 0));
      }
    }
    let best = "—";
    let bestV = 0;
    for (const [k, v] of m) {
      if (v > bestV) {
        bestV = v;
        best = k;
      }
    }
    return best;
  };
  const currTopProduct = useMemo(() => topProductOverall(curr.rows), [curr.rows]);
  const prevTopProduct = useMemo(() => topProductOverall(prev.rows), [prev.rows]);
  const currTopBrand = useMemo(() => mostQuotedBrand(curr.rows), [curr.rows]);
  const prevTopBrand = useMemo(() => mostQuotedBrand(prev.rows), [prev.rows]);

  if (!staff) return null;

  const stepMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  const isEmpty = !loading && curr.quotedCount === 0;

  return (
    <div className="ne-container py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-primary mb-1">
            Staff Dashboard
          </div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-wide">
            Performance Dashboard
          </h1>
          <div className="mt-2 flex items-center gap-3 text-sm text-muted-foreground">
            <button
              onClick={() => stepMonth(-1)}
              className="border hairline-strong p-1.5 hover:border-primary hover:text-foreground"
              aria-label="Previous month"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="font-display text-base font-semibold text-foreground min-w-[140px] text-center">
              {monthLabel(new Date(year, month, 1))}
            </span>
            <button
              onClick={() => stepMonth(1)}
              className="border hairline-strong p-1.5 hover:border-primary hover:text-foreground"
              aria-label="Next month"
            >
              <ChevronRight size={14} />
            </button>
            <span className="text-xs">
              compared to {monthLabel(new Date(prevYear, prevMonth, 1))}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span>
            Last updated:{" "}
            {lastUpdated ? lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—"}
          </span>
          <button
            onClick={load}
            disabled={loading}
            className="border hairline-strong p-1.5 hover:border-primary hover:text-foreground disabled:opacity-50"
            aria-label="Refresh"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {isEmpty && (
        <EmptyState message="No quotations found for this period" />
      )}

      {!isEmpty && (
        <>
          {/* Section 1: summary cards */}
          <section className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
            <SummaryCard
              icon={<FileText size={14} />}
              label="Total Quoted"
              value={formatINR(curr.totalQuoted)}
              change={pctChange(curr.totalQuoted, prev.totalQuoted)}
            />
            <SummaryCard
              icon={<CheckCircle2 size={14} />}
              label="Total Converted"
              value={formatINR(curr.totalConverted)}
              change={pctChange(curr.totalConverted, prev.totalConverted)}
            />
            <SummaryCard
              icon={<TrendingUp size={14} />}
              label="Conversion Rate"
              value={`${curr.rate.toFixed(1)}%`}
              change={pctChange(curr.rate, prev.rate)}
              ring={curr.rate}
            />
            <SummaryCard
              icon={<IndianRupee size={14} />}
              label="Avg Deal Size"
              value={formatINR(curr.avgDeal)}
              change={pctChange(curr.avgDeal, prev.avgDeal)}
            />
            <FollowupsDueCard count={followupsDueCount} />
          </section>


          {/* Section 2: Brand breakdown */}
          <section className="space-y-4">
            <SectionHeader title="Brand Breakdown" />
            <div className="flex flex-wrap gap-1">
              {(["All", ...BRANDS] as const).map((b) => (
                <button
                  key={b}
                  onClick={() => setBrandFilter(b)}
                  className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider border transition-colors ${
                    brandFilter === b
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>

            {brandFilter === "All" ? (
              <>
                <Card>
                  <div className="h-72 w-full overflow-x-auto">
                    <div className="min-w-[500px] h-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={brandTable} margin={{ top: 16, right: 16, left: 0, bottom: 8 }}>
                          <CartesianGrid stroke={C.grid} strokeDasharray="3 3" />
                          <XAxis dataKey="brand" stroke={C.axis} tick={{ fill: C.axis }} fontSize={12} />
                          <YAxis stroke={C.axis} tick={{ fill: C.axis }} fontSize={11} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                          <Tooltip
                            contentStyle={{
                              background: C.tooltipBg,
                              border: `1px solid ${C.tooltipBorder}`,
                              color: C.tooltipText,
                              fontSize: 12,
                            }}
                            labelStyle={{ color: C.tooltipText }}
                            itemStyle={{ color: C.tooltipText }}
                            formatter={(v: number) => formatINR(v)}
                          />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          <Bar dataKey="quoted" name="Quoted" fill={C.secondary} radius={[2, 2, 0, 0]} />
                          <Bar dataKey="converted" name="Converted" fill={C.primary} radius={[2, 2, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </Card>
                <Card>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-muted-foreground">
                        <tr className="text-left">
                          <Th>Brand</Th>
                          <Th className="text-right">Quotes Sent</Th>
                          <Th className="text-right">Value Quoted</Th>
                          <Th className="text-right">Converted</Th>
                          <Th className="text-right">Value Converted</Th>
                          <Th className="text-right">Conv. Rate</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {brandTable.map((b) => (
                          <tr key={b.brand} className="border-t hairline">
                            <td className="px-3 py-2 font-semibold">{b.brand}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{b.quotes}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{formatINR(b.quoted)}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{b.convertedCount}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{formatINR(b.converted)}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{b.rate.toFixed(1)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </>
            ) : (
              <>
                <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
                  <SummaryCard
                    label="Value Quoted"
                    value={formatINR(curr.totalQuoted)}
                    change={pctChange(curr.totalQuoted, prev.totalQuoted)}
                  />
                  <SummaryCard
                    label="Value Converted"
                    value={formatINR(curr.totalConverted)}
                    change={pctChange(curr.totalConverted, prev.totalConverted)}
                  />
                  <SummaryCard
                    label="Avg Deal Size"
                    value={formatINR(curr.avgDeal)}
                    change={pctChange(curr.avgDeal, prev.avgDeal)}
                  />
                </div>

                <Card>
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-3">
                    {brandFilter} — 6 Month Trend
                  </div>
                  <div className="h-64 overflow-x-auto">
                    <div className="min-w-[500px] h-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={trendData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                          <CartesianGrid stroke={C.grid} strokeDasharray="3 3" />
                          <XAxis dataKey="month" stroke={C.axis} tick={{ fill: C.axis }} fontSize={12} />
                          <YAxis stroke={C.axis} tick={{ fill: C.axis }} fontSize={11} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                          <Tooltip
                            contentStyle={{
                              background: C.tooltipBg,
                              border: `1px solid ${C.tooltipBorder}`,
                              color: C.tooltipText,
                              fontSize: 12,
                            }}
                            labelStyle={{ color: C.tooltipText }}
                            itemStyle={{ color: C.tooltipText }}
                            formatter={(v: number) => formatINR(v)}
                          />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          <Line type="monotone" dataKey="quoted" name="Quoted" stroke={C.secondary} strokeWidth={2} dot={{ r: 3, fill: C.secondary }} />
                          <Line type="monotone" dataKey="converted" name="Converted" stroke={C.primary} strokeWidth={2} dot={{ r: 3, fill: C.primary }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </Card>

                <ProductTable title={`Top Quoted ${brandFilter} Products`} data={topProducts.quoted} />
                <ProductTable title={`Top Converted ${brandFilter} Products`} data={topProducts.converted} />
              </>
            )}
          </section>

          {/* Section 3: Fastest converting */}
          <section className="space-y-3">
            <SectionHeader
              title="Fastest Converting Customers"
              subtitle="These customers decided fastest this month — prioritise them for future outreach"
            />
            <Card>
              {fastestCustomers.length === 0 ? (
                <div className="text-sm text-muted-foreground py-4 text-center">
                  No converted customers this month yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-muted-foreground">
                      <tr className="text-left">
                        <Th>Rank</Th>
                        <Th>Company</Th>
                        <Th className="text-right">Days to Convert</Th>
                        <Th className="text-right">Deal Value</Th>
                        <Th>Brands</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {fastestCustomers.map((c, i) => (
                        <tr
                          key={c.id}
                          className={`border-t hairline ${i < 3 ? "bg-primary/5" : ""}`}
                        >
                          <td className={`px-3 py-2 font-mono ${rankColor(i)}`}>{i + 1}</td>
                          <td className="px-3 py-2 font-semibold">{c.company}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{c.days}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{formatINR(c.value)}</td>
                          <td className="px-3 py-2 text-xs text-muted-foreground">
                            {c.brands.join(", ") || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </section>

          {/* Section 4: MoM comparison */}
          <section className="space-y-3">
            <SectionHeader
              title="Month-on-Month Comparison"
              subtitle="How this month compares to last month at a glance"
            />
            <Card>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
                <ComparisonColumn
                  label={monthLabel(new Date(year, month, 1))}
                  highlight
                  rows={[
                    ["Total Quoted", formatINR(curr.totalQuoted)],
                    ["Total Converted", formatINR(curr.totalConverted)],
                    ["Conversion Rate", `${curr.rate.toFixed(1)}%`],
                    ["Avg Deal Size", formatINR(curr.avgDeal)],
                    ["Most Quoted Brand", currTopBrand],
                    ["Top Product", currTopProduct],
                  ]}
                  compareRows={[
                    curr.totalQuoted - prev.totalQuoted,
                    curr.totalConverted - prev.totalConverted,
                    curr.rate - prev.rate,
                    curr.avgDeal - prev.avgDeal,
                    0,
                    0,
                  ]}
                />
                <ComparisonColumn
                  label={monthLabel(new Date(prevYear, prevMonth, 1))}
                  rows={[
                    ["Total Quoted", formatINR(prev.totalQuoted)],
                    ["Total Converted", formatINR(prev.totalConverted)],
                    ["Conversion Rate", `${prev.rate.toFixed(1)}%`],
                    ["Avg Deal Size", formatINR(prev.avgDeal)],
                    ["Most Quoted Brand", prevTopBrand],
                    ["Top Product", prevTopProduct],
                  ]}
                />
              </div>
            </Card>
          </section>

          {/* Section 5: Pipeline */}
          <section className="space-y-3">
            <SectionHeader
              title="Pipeline Status Overview"
              subtitle="Where your active deals stand right now"
            />
            <Card>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={(Object.keys(pipeline) as Status[]).map((s) => ({
                          name: s,
                          value: pipeline[s].count,
                        }))}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={50}
                        outerRadius={90}
                        paddingAngle={2}
                      >
                        {(Object.keys(pipeline) as Status[]).map((s) => (
                          <Cell key={s} fill={STATUS_COLORS[s]} stroke={C.tooltipBg} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          background: C.tooltipBg,
                          border: `1px solid ${C.tooltipBorder}`,
                          color: C.tooltipText,
                          fontSize: 12,
                        }}
                        labelStyle={{ color: C.tooltipText }}
                        itemStyle={{ color: C.tooltipText }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2">
                  {(Object.keys(pipeline) as Status[]).map((s) => (
                    <div key={s} className="flex items-center justify-between gap-4 text-sm border-b hairline pb-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ background: STATUS_COLORS[s] }}
                        />
                        <span className="font-semibold">{s}</span>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-xs text-muted-foreground">
                          {pipeline[s].count} {pipeline[s].count === 1 ? "quote" : "quotes"}
                        </div>
                        <div className="tabular-nums font-semibold">{formatINR(pipeline[s].value)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </section>
        </>
      )}
    </div>
  );
}

function rankColor(i: number) {
  if (i === 0) return "text-primary font-bold";
  if (i < 3) return "text-foreground font-bold";
  return "text-muted-foreground";
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div>
      <h2 className="font-display text-xl font-bold uppercase tracking-wider">{title}</h2>
      {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="border hairline-strong bg-surface p-4">{children}</div>;
}

function Th({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return (
    <th className={`px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] ${className}`}>
      {children}
    </th>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  change,
  ring,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
  change: number;
  ring?: number;
}) {
  const up = change >= 0;
  return (
    <div className="border hairline-strong bg-surface p-4 border-t-2 border-t-primary relative overflow-hidden">
      <div className="flex items-center justify-between">
        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-1.5">
          {icon}
          {label}
        </div>
        {typeof ring === "number" && <RingMini pct={Math.min(100, Math.max(0, ring))} />}
      </div>
      <div className="mt-2 font-display text-2xl font-bold tabular-nums">{value}</div>
      <div
        className={`mt-1 text-xs font-mono flex items-center gap-1 ${
          up ? "text-emerald-400" : "text-red-400"
        }`}
      >
        {up ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
        {Math.abs(change).toFixed(1)}% vs last month
      </div>
    </div>
  );
}

function FollowupsDueCard({ count }: { count: number }) {
  return (
    <div className="border hairline-strong bg-surface p-4 border-t-2 border-t-amber-400 relative overflow-hidden">
      <div className="flex items-center justify-between">
        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber-400 flex items-center gap-1.5">
          <Clock size={14} />
          Follow-ups Due
        </div>
      </div>
      <div className="mt-2 font-display text-2xl font-bold tabular-nums text-amber-400">
        {count}
      </div>
      <div className="mt-1 text-xs font-mono text-muted-foreground">
        {count === 1 ? "quote pending follow-up" : "quotes pending follow-up"}
      </div>
    </div>
  );
}


function RingMini({ pct }: { pct: number }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" className="-mr-1">
      <circle cx="18" cy="18" r={r} fill="none" stroke="hsl(var(--border))" strokeWidth="3" />
      <circle
        cx="18"
        cy="18"
        r={r}
        fill="none"
        stroke="hsl(var(--primary))"
        strokeWidth="3"
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 18 18)"
      />
    </svg>
  );
}

function ProductTable({
  title,
  data,
}: {
  title: string;
  data: { model_no: string; description: string; times: number; qty: number; value: number }[];
}) {
  return (
    <Card>
      <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-3">
        {title}
      </div>
      {data.length === 0 ? (
        <div className="text-sm text-muted-foreground py-4 text-center">No data</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-muted-foreground">
              <tr className="text-left">
                <Th>Rank</Th>
                <Th>Model</Th>
                <Th>Description</Th>
                <Th className="text-right">Times Quoted</Th>
                <Th className="text-right">Total Qty</Th>
                <Th className="text-right">Total Value</Th>
              </tr>
            </thead>
            <tbody>
              {data.map((p, i) => (
                <tr key={p.model_no} className="border-t hairline">
                  <td className={`px-3 py-2 font-mono ${rankColor(i)}`}>{i + 1}</td>
                  <td className="px-3 py-2 font-mono text-xs">{p.model_no}</td>
                  <td className="px-3 py-2 text-muted-foreground">{p.description}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{p.times}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{p.qty}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatINR(p.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function ComparisonColumn({
  label,
  rows,
  compareRows,
  highlight,
}: {
  label: string;
  rows: [string, string][];
  compareRows?: number[];
  highlight?: boolean;
}) {
  return (
    <div className={`p-4 ${highlight ? "bg-primary/5 border-r hairline" : ""}`}>
      <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-3">
        {label}
      </div>
      <div className="space-y-2">
        {rows.map(([k, v], i) => {
          const diff = compareRows?.[i];
          const tone =
            diff == null
              ? ""
              : diff > 0
                ? "text-emerald-400"
                : diff < 0
                  ? "text-red-400"
                  : "";
          return (
            <div key={k} className="flex justify-between gap-4 text-sm border-b hairline pb-1.5">
              <span className="text-muted-foreground">{k}</span>
              <span className={`tabular-nums font-semibold ${tone}`}>{v}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="border hairline-strong bg-surface p-12 flex flex-col items-center justify-center gap-3 text-muted-foreground">
      <Inbox size={32} />
      <div className="text-sm">{message}</div>
    </div>
  );
}
