"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowLeft, Database, GitCompare, Loader2 } from "lucide-react";
import { WORKLOAD_TEMPLATES } from "@/config/templates";
import { estimateWorkload } from "@/lib/calculator";
import { formatCompactInr, formatHour, formatInr, formatPct } from "@/lib/format";
import type { SavedScenario } from "@/lib/types";

export function CompareView() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbConfigured, setDbConfigured] = useState<boolean>(false);

  const [idA, setIdA] = useState<string>(searchParams.get("a") || "");
  const [idB, setIdB] = useState<string>(searchParams.get("b") || "");

  useEffect(() => {
    let active = true;
    fetch("/api/scenarios")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const list: SavedScenario[] = Array.isArray(data.scenarios)
          ? data.scenarios
          : [];
        setScenarios(list);
        setDbConfigured(Boolean(data.databaseConfigured));
        setIdA((prev) => prev || list[0]?.id || `tpl:${WORKLOAD_TEMPLATES[0].id}`);
        setIdB(
          (prev) =>
            prev ||
            list[1]?.id ||
            (list.length === 1
              ? `tpl:${WORKLOAD_TEMPLATES[1].id}`
              : `tpl:${WORKLOAD_TEMPLATES[1].id}`)
        );
      })
      .catch(() => {
        if (!active) return;
        setIdA((prev) => prev || `tpl:${WORKLOAD_TEMPLATES[0].id}`);
        setIdB((prev) => prev || `tpl:${WORKLOAD_TEMPLATES[1].id}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Build unified option list: saved DB scenarios + built-in templates for instant demoing
  const allEntries = useMemo(() => {
    const saved = scenarios.map((s) => ({
      key: s.id,
      group: "Saved in Cloud DB",
      label: `${s.name} (#${s.id})`,
      name: s.name,
      workload: s.workload,
      estimate: s.estimate,
    }));
    const templates = WORKLOAD_TEMPLATES.map((t) => ({
      key: `tpl:${t.id}`,
      group: "Built-in Templates",
      label: `${t.label} (template)`,
      name: t.workload.name,
      workload: t.workload,
      estimate: estimateWorkload(t.workload),
    }));
    return [...saved, ...templates];
  }, [scenarios]);

  const entryA =
    allEntries.find((e) => e.key === idA) ?? allEntries[0];
  const entryB =
    allEntries.find((e) => e.key === idB) ?? allEntries[1] ?? allEntries[0];

  function updateSelection(nextA: string, nextB: string) {
    setIdA(nextA);
    setIdB(nextB);
    const params = new URLSearchParams();
    if (nextA) params.set("a", nextA);
    if (nextB) params.set("b", nextB);
    router.replace(`/compare?${params.toString()}`, { scroll: false });
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500 gap-2 text-sm">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading saved scenarios...
      </div>
    );
  }

  const costChartData = entryA.estimate.costComparison.map((rowA, idx) => {
    const rowB = entryB.estimate.costComparison[idx];
    return {
      option: rowA.shortLabel,
      [entryA.name]: rowA.totalMonthlyInr,
      [entryB.name]: rowB?.totalMonthlyInr ?? 0,
    };
  });

  const trafficChartData = Array.from({ length: 24 }, (_, h) => ({
    hour: formatHour(h),
    [entryA.name]: entryA.workload.trafficCurve[h],
    [entryB.name]: entryB.workload.trafficCurve[h],
  }));

  const savedOnly = allEntries.filter((e) => e.group === "Saved in Cloud DB");
  const templatesOnly = allEntries.filter(
    (e) => e.group === "Built-in Templates"
  );

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Advisor
        </Link>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
          <GitCompare className="w-7 h-7 text-blue-600" />
          Side-by-Side Scenario Comparison
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Compare any two saved cloud scenarios (or built-in templates) across
          recommendations, 30-day costs, elasticity, and break-even timelines.
        </p>
      </div>

      {!dbConfigured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
          <Database className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
          <span>
            Showing built-in templates because{" "}
            <code className="font-mono bg-white px-1 rounded">DATABASE_URL</code>{" "}
            is not configured yet. Once connected to Neon or Supabase Postgres,
            all saved scenarios appear here automatically.
          </span>
        </div>
      )}

      {/* Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <label
            htmlFor="compare-a"
            className="block text-xs font-semibold uppercase tracking-wide text-blue-700 mb-1.5"
          >
            Scenario A
          </label>
          <select
            id="compare-a"
            value={entryA.key}
            onChange={(e) => updateSelection(e.target.value, entryB.key)}
            className="w-full rounded-xl border border-blue-300 bg-blue-50/40 px-3 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {savedOnly.length > 0 && (
              <optgroup label="Saved in Cloud DB">
                {savedOnly.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Built-in Templates">
              {templatesOnly.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <div>
          <label
            htmlFor="compare-b"
            className="block text-xs font-semibold uppercase tracking-wide text-emerald-700 mb-1.5"
          >
            Scenario B
          </label>
          <select
            id="compare-b"
            value={entryB.key}
            onChange={(e) => updateSelection(entryA.key, e.target.value)}
            className="w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-3 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {savedOnly.length > 0 && (
              <optgroup label="Saved in Cloud DB">
                {savedOnly.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Built-in Templates">
              {templatesOnly.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Monthly Total Cost (₹/month)
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={costChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="option" tick={{ fontSize: 10, fill: "#475569" }} />
                <YAxis
                  tickFormatter={(v) => formatCompactInr(Number(v))}
                  tick={{ fontSize: 11, fill: "#475569" }}
                  width={62}
                />
                <Tooltip
                  formatter={(v: number) => formatInr(v)}
                  contentStyle={{ borderRadius: "12px", fontSize: "12px" }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey={entryA.name} fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey={entryB.name} fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            24-Hour Traffic Curve Overlay (req/s)
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trafficChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="hour" interval={2} tick={{ fontSize: 10, fill: "#475569" }} />
                <YAxis tick={{ fontSize: 11, fill: "#475569" }} width={46} />
                <Tooltip contentStyle={{ borderRadius: "12px", fontSize: "12px" }} />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Line
                  type="monotone"
                  dataKey={entryA.name}
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey={entryB.name}
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Detailed Delta Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          Side-by-Side Metrics &amp; Cost Deltas
        </h2>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3">Metric</th>
              <th className="py-2.5 px-3 text-right text-blue-700">
                A: {entryA.name}
              </th>
              <th className="py-2.5 px-3 text-right text-emerald-700">
                B: {entryB.name}
              </th>
              <th className="py-2.5 px-3 text-right">Delta (B − A)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr>
              <td className="py-2.5 px-3 font-medium">Recommendation</td>
              <td className="py-2.5 px-3 text-right font-semibold">
                {entryA.estimate.recommendation.deploymentModel}{" "}
                {entryA.estimate.recommendation.serviceModel}
              </td>
              <td className="py-2.5 px-3 text-right font-semibold">
                {entryB.estimate.recommendation.deploymentModel}{" "}
                {entryB.estimate.recommendation.serviceModel}
              </td>
              <td className="py-2.5 px-3 text-right text-slate-400">–</td>
            </tr>
            <tr>
              <td className="py-2.5 px-3 font-medium">Users / Peak req/s</td>
              <td className="py-2.5 px-3 text-right font-mono">
                {entryA.workload.users.toLocaleString("en-IN")} /{" "}
                {entryA.estimate.trafficStats.peakRps}
              </td>
              <td className="py-2.5 px-3 text-right font-mono">
                {entryB.workload.users.toLocaleString("en-IN")} /{" "}
                {entryB.estimate.trafficStats.peakRps}
              </td>
              <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                {entryB.estimate.trafficStats.peakRps -
                  entryA.estimate.trafficStats.peakRps >=
                0
                  ? "+"
                  : ""}
                {entryB.estimate.trafficStats.peakRps -
                  entryA.estimate.trafficStats.peakRps}{" "}
                req/s
              </td>
            </tr>
            <tr>
              <td className="py-2.5 px-3 font-medium">
                Over-provisioning waste
              </td>
              <td className="py-2.5 px-3 text-right font-mono">
                {formatPct(entryA.estimate.elasticity.overProvisioningWastePct)}
              </td>
              <td className="py-2.5 px-3 text-right font-mono">
                {formatPct(entryB.estimate.elasticity.overProvisioningWastePct)}
              </td>
              <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                {(
                  entryB.estimate.elasticity.overProvisioningWastePct -
                  entryA.estimate.elasticity.overProvisioningWastePct
                ).toFixed(1)}
                %
              </td>
            </tr>
            <tr>
              <td className="py-2.5 px-3 font-medium">SLA breach hours</td>
              <td className="py-2.5 px-3 text-right font-mono">
                {entryA.estimate.elasticity.slaBreachCount}h
              </td>
              <td className="py-2.5 px-3 text-right font-mono">
                {entryB.estimate.elasticity.slaBreachCount}h
              </td>
              <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                {entryB.estimate.elasticity.slaBreachCount -
                  entryA.estimate.elasticity.slaBreachCount >=
                0
                  ? "+"
                  : ""}
                {entryB.estimate.elasticity.slaBreachCount -
                  entryA.estimate.elasticity.slaBreachCount}
                h
              </td>
            </tr>
            <tr>
              <td className="py-2.5 px-3 font-medium">
                On-Premise Break-Even
              </td>
              <td className="py-2.5 px-3 text-right font-mono">
                {entryA.estimate.breakEven.breakEvenMonthVsCheapestCloud
                  ? `Month ${entryA.estimate.breakEven.breakEvenMonthVsCheapestCloud}`
                  : "Never"}
              </td>
              <td className="py-2.5 px-3 text-right font-mono">
                {entryB.estimate.breakEven.breakEvenMonthVsCheapestCloud
                  ? `Month ${entryB.estimate.breakEven.breakEvenMonthVsCheapestCloud}`
                  : "Never"}
              </td>
              <td className="py-2.5 px-3 text-right text-slate-400">–</td>
            </tr>
            {entryA.estimate.costComparison.map((rowA, idx) => {
              const rowB = entryB.estimate.costComparison[idx];
              const delta = rowB.totalMonthlyInr - rowA.totalMonthlyInr;
              return (
                <tr key={rowA.key} className="bg-slate-50/40">
                  <td className="py-2.5 px-3 font-medium">
                    {rowA.shortLabel} (total/mo)
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {formatInr(rowA.totalMonthlyInr)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {formatInr(rowB.totalMonthlyInr)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono font-semibold ${
                      delta > 0
                        ? "text-rose-600"
                        : delta < 0
                        ? "text-emerald-600"
                        : "text-slate-500"
                    }`}
                  >
                    {delta > 0 ? "+" : ""}
                    {formatInr(delta)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
