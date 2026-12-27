"use client";

import { useState } from "react";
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
import { ChevronDown, ChevronUp, IndianRupee, Trophy } from "lucide-react";
import type { CostBreakdownItem, VmComparisonRow } from "@/lib/types";
import { formatCompactInr, formatInr } from "@/lib/format";

interface CostComparisonProps {
  costComparison: CostBreakdownItem[];
  vmBreakdown: VmComparisonRow[];
  storageMonthlyInr: number;
  transferMonthlyInr: number;
}

export function CostComparison({
  costComparison,
  vmBreakdown,
  storageMonthlyInr,
  transferMonthlyInr,
}: CostComparisonProps) {
  const [showVmTable, setShowVmTable] = useState(false);

  const chartData = costComparison.map((item) => ({
    name: item.shortLabel,
    Compute: item.computeCostInr,
    Storage: item.storageCostInr,
    "Data Transfer": item.transferCostInr,
    total: item.totalMonthlyInr,
  }));

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Monthly Cost Comparison (30 Days)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Compute, storage ({formatInr(storageMonthlyInr)}/mo), and data-out
            transfer ({formatInr(transferMonthlyInr)}/mo) shown separately.
          </p>
        </div>
        <span className="text-[11px] font-mono bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full">
          720 hrs/month
        </span>
      </div>

      {/* Stacked Bar Chart */}
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fill: "#475569", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "#cbd5e1" }}
            />
            <YAxis
              tickFormatter={(v) => formatCompactInr(Number(v))}
              tick={{ fill: "#475569", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={66}
            />
            <Tooltip
              cursor={{ fill: "#f1f5f9" }}
              formatter={(value: number, name: string) => [
                formatInr(value),
                name,
              ]}
              contentStyle={{
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
                fontSize: "12px",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
            <Bar dataKey="Compute" stackId="a" fill="#2563eb" radius={[0, 0, 0, 0]} />
            <Bar dataKey="Storage" stackId="a" fill="#0ea5e9" />
            <Bar
              dataKey="Data Transfer"
              stackId="a"
              fill="#8b5cf6"
              radius={[6, 6, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Full Cost Breakdown Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3">Option</th>
              <th className="py-2.5 px-3 text-right">Compute</th>
              <th className="py-2.5 px-3 text-right">Storage</th>
              <th className="py-2.5 px-3 text-right">Transfer</th>
              <th className="py-2.5 px-3 text-right">Total / mo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {costComparison.map((row) => (
              <tr
                key={row.key}
                className={
                  row.isCheapest
                    ? "bg-emerald-50/60"
                    : "hover:bg-slate-50/70 transition-colors"
                }
              >
                <td className="py-3 px-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium text-slate-900">
                      {row.label}
                    </span>
                    {row.isCheapest && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                        <Trophy className="w-2.5 h-2.5" />
                        Cheapest
                      </span>
                    )}
                    {row.isRecommendedModel && !row.isCheapest && (
                      <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 border border-blue-200">
                        Rec. Model
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {row.detail}
                  </div>
                </td>
                <td className="py-3 px-3 text-right font-mono text-slate-700 whitespace-nowrap">
                  {formatInr(row.computeCostInr)}
                </td>
                <td className="py-3 px-3 text-right font-mono text-slate-600 whitespace-nowrap">
                  {formatInr(row.storageCostInr)}
                </td>
                <td className="py-3 px-3 text-right font-mono text-slate-600 whitespace-nowrap">
                  {formatInr(row.transferCostInr)}
                </td>
                <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                  {formatInr(row.totalMonthlyInr)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Expandable VM Size Verification Table */}
      <div className="border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={() => setShowVmTable((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
        >
          {showVmTable ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
          {showVmTable ? "Hide" : "Show"} all IaaS VM sizes (compute-only math)
        </button>

        {showVmTable && (
          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 font-semibold text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3">VM Size</th>
                  <th className="py-2 px-3 text-right">Eff. Cap (70%)</th>
                  <th className="py-2 px-3 text-right">Peak Inst.</th>
                  <th className="py-2 px-3 text-right">Inst-hrs/day</th>
                  <th className="py-2 px-3 text-right">On-Demand / mo</th>
                  <th className="py-2 px-3 text-right">Reserved / mo</th>
                  <th className="py-2 px-3 text-right">Mixed / mo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vmBreakdown.map((vm) => (
                  <tr key={vm.vmSize} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-medium text-slate-800">
                      {vm.label}{" "}
                      <span className="text-slate-400 font-mono">
                        (₹{vm.hourlyRateInr}/h)
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono">
                      {vm.effectiveCapacityRps} req/s
                    </td>
                    <td className="py-2 px-3 text-right font-mono">
                      {vm.peakInstances}
                    </td>
                    <td className="py-2 px-3 text-right font-mono">
                      {vm.totalInstanceHoursPerDay}
                    </td>
                    <td className="py-2 px-3 text-right font-mono">
                      {formatInr(vm.onDemandComputeInr)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono">
                      {formatInr(vm.reservedComputeInr)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-emerald-700 font-semibold">
                      {formatInr(vm.mixedComputeInr)}{" "}
                      <span className="text-[10px] text-slate-400 font-normal">
                        ({vm.mixedReservedBase}R+{vm.mixedPeakOnDemand}OD)
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-500 leading-relaxed">
        <strong>Note:</strong> Storage (₹2/GB-mo) and data-out transfer (₹5/GB)
        are included on all rows for apples-to-apples rate-card comparison.
        On-premise compute equals amortized capex (₹2,40,000 ÷ 36 mo per VM
        Large-equivalent server) plus ₹3,000/mo power and upkeep.
      </p>
    </section>
  );
}
