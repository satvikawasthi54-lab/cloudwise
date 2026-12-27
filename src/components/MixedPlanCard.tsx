"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Sparkles } from "lucide-react";
import type { MixedPlanResult } from "@/lib/types";
import { formatInr, formatPct } from "@/lib/format";

interface MixedPlanCardProps {
  mixedPlan: MixedPlanResult;
}

export function MixedPlanCard({ mixedPlan }: MixedPlanCardProps) {
  return (
    <section className="rounded-2xl border border-emerald-200/90 bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Auto-Optimized Mixed Plan
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Reserved IaaS for the steady base load + On-demand IaaS for peaks
          </p>
        </div>
        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
          Bonus Feature
        </span>
      </div>

      {/* Winner Summary */}
      <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <div className="text-[11px] font-medium text-emerald-800">
            Cheapest Mix Found
          </div>
          <div className="text-lg font-bold text-slate-900 mt-0.5">
            {mixedPlan.reservedBaseInstances} Reserved +{" "}
            {mixedPlan.maxOnDemandPeakInstances} On-Demand
          </div>
          <div className="text-[11px] text-slate-600">{mixedPlan.vmLabel}</div>
        </div>

        <div>
          <div className="text-[11px] font-medium text-emerald-800">
            Monthly Compute Cost
          </div>
          <div className="text-lg font-bold font-mono text-emerald-700 mt-0.5">
            {formatInr(mixedPlan.totalMonthlyComputeInr)}
          </div>
          <div className="text-[11px] text-slate-600">
            {formatInr(mixedPlan.reservedMonthlyComputeInr)} base +{" "}
            {formatInr(mixedPlan.onDemandMonthlyComputeInr)} peak
          </div>
        </div>

        <div>
          <div className="text-[11px] font-medium text-emerald-800">
            Savings vs Single Plan
          </div>
          <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">
            {formatPct(Math.max(0, mixedPlan.savingsVsBestSinglePlanPct))}
          </div>
          <div className="text-[11px] text-slate-600">
            {formatInr(mixedPlan.savingsVsOnDemandInr)} vs OD ·{" "}
            {formatInr(mixedPlan.savingsVsReservedInr)} vs Res.
          </div>
        </div>
      </div>

      {/* Stacked Hourly Split */}
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={mixedPlan.hourlyBreakdown}
            margin={{ top: 6, right: 12, left: 0, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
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
              width={32}
            />
            <Tooltip
              contentStyle={{
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                fontSize: "12px",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
            <Bar
              dataKey="reserved"
              stackId="m"
              name="Reserved Base (40% off)"
              fill="#059669"
            />
            <Bar
              dataKey="onDemand"
              stackId="m"
              name="On-Demand Peak"
              fill="#f59e0b"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Candidate VM sizes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        {mixedPlan.allVmCandidates.map((c) => {
          const isWinner = c.vmSize === mixedPlan.vmSize;
          return (
            <div
              key={c.vmSize}
              className={`rounded-lg border p-2.5 ${
                isWinner
                  ? "border-emerald-300 bg-emerald-50/50"
                  : "border-slate-200 bg-slate-50/50"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold uppercase text-slate-800">
                  {c.vmSize}
                </span>
                {isWinner && (
                  <span className="text-[10px] font-semibold text-emerald-700">
                    Optimal
                  </span>
                )}
              </div>
              <div className="font-mono text-sm font-bold text-slate-900 mt-0.5">
                {formatInr(c.totalMonthlyComputeInr)}/mo
              </div>
              <div className="text-[11px] text-slate-500">
                {c.reservedBaseInstances} reserved ·{" "}
                {Math.max(0, c.peakTotalInstances - c.reservedBaseInstances)}{" "}
                peak OD
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
