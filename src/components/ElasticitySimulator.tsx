"use client";

import { useState } from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, AlertTriangle, CheckCircle2 } from "lucide-react";
import type { ComputeTargetKey, ElasticitySimulation } from "@/lib/types";
import { formatInr, formatPct } from "@/lib/format";

interface ElasticitySimulatorProps {
  elasticityByTarget: Record<ComputeTargetKey, ElasticitySimulation>;
  defaultTarget: ComputeTargetKey;
  scaleUpDelayHours: number;
  targetUtilisation: number;
}

const TARGET_TABS: Array<{ key: ComputeTargetKey; label: string }> = [
  { key: "small", label: "VM Small" },
  { key: "medium", label: "VM Medium" },
  { key: "large", label: "VM Large" },
  { key: "paas", label: "PaaS App" },
];

export function ElasticitySimulator({
  elasticityByTarget,
  defaultTarget,
  scaleUpDelayHours,
  targetUtilisation,
}: ElasticitySimulatorProps) {
  const [selectedTarget, setSelectedTarget] =
    useState<ComputeTargetKey>(defaultTarget);
  const [viewMode, setViewMode] = useState<"instances" | "traffic">("instances");

  const sim = elasticityByTarget[selectedTarget] ?? elasticityByTarget[defaultTarget];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Elasticity Simulator (24-Hour Curve)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {sim.targetLabel} · {Math.round(targetUtilisation * 100)}% target
            utilisation ({sim.effectiveCapacityPerInstanceRps} req/s per inst.) ·{" "}
            {scaleUpDelayHours}h scale-up delay
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {TARGET_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setSelectedTarget(t.key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  selectedTarget === t.key
                    ? "bg-white text-blue-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("instances")}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === "instances"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Instances
            </button>
            <button
              type="button"
              onClick={() => setViewMode("traffic")}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === "traffic"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              req/s
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] font-medium text-slate-500">
            Over-provisioning waste
          </div>
          <div className="text-xl font-bold font-mono text-amber-600 mt-1">
            {formatPct(sim.overProvisioningWastePct)}
          </div>
          <div className="text-[11px] text-slate-500">
            {sim.wastedInstanceHoursPerDay} idle inst-hrs/day
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] font-medium text-slate-500">
            Money saved by scaling
          </div>
          <div className="text-xl font-bold font-mono text-emerald-600 mt-1">
            {formatInr(sim.moneySavedMonthlyInr)}
            <span className="text-xs font-normal text-slate-500">/mo</span>
          </div>
          <div className="text-[11px] text-slate-500">
            {formatInr(sim.moneySavedDailyInr)} saved per day
          </div>
        </div>

        <div
          className={`rounded-xl border p-3 ${
            sim.slaBreachCount > 0
              ? "border-rose-200 bg-rose-50/70"
              : "border-emerald-200 bg-emerald-50/70"
          }`}
        >
          <div className="text-[11px] font-medium text-slate-600">
            SLA breach hours
          </div>
          <div
            className={`text-xl font-bold font-mono mt-1 ${
              sim.slaBreachCount > 0 ? "text-rose-600" : "text-emerald-700"
            }`}
          >
            {sim.slaBreachCount} / 24h
          </div>
          <div className="text-[11px] text-slate-600">
            Due to {scaleUpDelayHours}h scale-up delay
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] font-medium text-slate-500">
            Fixed peak vs avg
          </div>
          <div className="text-xl font-bold font-mono text-slate-900 mt-1">
            {sim.peakInstances}{" "}
            <span className="text-sm font-normal text-slate-500">
              vs {sim.avgNeededInstances}
            </span>
          </div>
          <div className="text-[11px] text-slate-500">
            instances running per hour
          </div>
        </div>
      </div>

      {/* Main Chart */}
      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {viewMode === "instances" ? (
            <ComposedChart
              data={sim.hourly}
              margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              {sim.slaBreaches.map((b) => (
                <ReferenceArea
                  key={b.hour}
                  x1={b.label}
                  x2={b.label}
                  fill="#fecdd3"
                  fillOpacity={0.55}
                />
              ))}
              <XAxis
                dataKey="label"
                tick={{ fill: "#475569", fontSize: 10 }}
                interval={1}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "#475569", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={38}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
                  fontSize: "12px",
                }}
                formatter={(value: number, name: string) => [value, name]}
                labelFormatter={(label) => {
                  const pt = sim.hourly.find((h) => h.label === label);
                  return pt?.isSlaBreach
                    ? `${label} — SLA BREACH (${pt.rps} req/s)`
                    : `${label} (${pt?.rps ?? 0} req/s)`;
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
              <Area
                type="stepAfter"
                dataKey="neededInstances"
                name="Instances Needed"
                fill="#dbeafe"
                stroke="#2563eb"
                strokeWidth={2}
              />
              <Line
                type="stepAfter"
                dataKey="runningInstances"
                name={`Running (${scaleUpDelayHours}h delay)`}
                stroke="#e11d48"
                strokeWidth={2}
                dot={(props) => {
                  const { cx, cy, payload } = props;
                  if (!payload?.isSlaBreach) return <g key={payload?.hour} />;
                  return (
                    <circle
                      key={`dot-${payload.hour}`}
                      cx={cx}
                      cy={cy}
                      r={4.5}
                      fill="#e11d48"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                  );
                }}
              />
              <Line
                type="monotone"
                dataKey="fixedPeakInstances"
                name="Fixed Provisioning (Peak)"
                stroke="#64748b"
                strokeDasharray="6 4"
                strokeWidth={2}
                dot={false}
              />
            </ComposedChart>
          ) : (
            <ComposedChart
              data={sim.hourly}
              margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "#475569", fontSize: 10 }}
                interval={1}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "#475569", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={48}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
              <Bar
                dataKey="rps"
                name="Incoming Traffic (req/s)"
                fill="#3b82f6"
                radius={[4, 4, 0, 0]}
              />
              <Line
                type="stepAfter"
                dataKey="effectiveCapacityRps"
                name="Effective Serving Capacity (70%)"
                stroke="#059669"
                strokeWidth={2.5}
                dot={false}
              />
            </ComposedChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* SLA Breach Log */}
      {sim.slaBreaches.length > 0 ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 overflow-hidden">
          <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 flex items-center gap-2 text-xs font-semibold text-rose-800">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              {sim.slaBreachCount} SLA Breach Hour
              {sim.slaBreachCount > 1 ? "s" : ""} caused by the{" "}
              {scaleUpDelayHours}-hour scale-up delay
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-rose-700 bg-white/60 border-b border-rose-100">
                <tr>
                  <th className="py-2 px-3">Hour</th>
                  <th className="py-2 px-3 text-right">Traffic</th>
                  <th className="py-2 px-3 text-right">Needed</th>
                  <th className="py-2 px-3 text-right">Running</th>
                  <th className="py-2 px-3 text-right">Deficit</th>
                  <th className="py-2 px-3 text-right">Unserved req/s</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100">
                {sim.slaBreaches.map((b) => (
                  <tr key={b.hour} className="bg-white/40">
                    <td className="py-2 px-3 font-mono font-semibold text-rose-800">
                      {b.label}
                    </td>
                    <td className="py-2 px-3 text-right font-mono">
                      {b.rps} req/s
                    </td>
                    <td className="py-2 px-3 text-right font-mono">
                      {b.neededInstances}
                    </td>
                    <td className="py-2 px-3 text-right font-mono">
                      {b.runningInstances}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-rose-700 font-semibold">
                      −{b.deficitInstances} inst.
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-rose-700">
                      {b.unservedRps} req/s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 flex items-center gap-2 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            No SLA breach hours for this traffic curve on {sim.targetLabel}. Try
            the <strong>Food Delivery</strong> or{" "}
            <strong>Flash Sale E-Commerce</strong> template to see scale-up lag
            in action.
          </span>
        </div>
      )}
    </section>
  );
}
