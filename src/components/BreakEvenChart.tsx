"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingUp } from "lucide-react";
import type { BreakEvenAnalysis, CostOptionKey } from "@/lib/types";
import { formatCompactInr, formatInr } from "@/lib/format";

interface BreakEvenChartProps {
  breakEven: BreakEvenAnalysis;
}

type CloudCompareKey = Exclude<CostOptionKey, "on_premise">;

const COMPARE_OPTIONS: Array<{
  key: CloudCompareKey;
  label: string;
  field: keyof BreakEvenAnalysis["series"][number];
}> = [
  { key: "iaas_mixed", label: "Mixed IaaS", field: "mixedIaasCumulativeInr" },
  {
    key: "iaas_on_demand",
    label: "On-Demand IaaS",
    field: "onDemandIaasCumulativeInr",
  },
  {
    key: "iaas_reserved",
    label: "Reserved IaaS",
    field: "reservedIaasCumulativeInr",
  },
  { key: "paas", label: "PaaS", field: "paasCumulativeInr" },
  { key: "saas", label: "SaaS", field: "saasCumulativeInr" },
];

export function BreakEvenChart({ breakEven }: BreakEvenChartProps) {
  const [compareKey, setCompareKey] = useState<CloudCompareKey>(
    breakEven.cheapestCloudKey
  );

  const selectedOption =
    COMPARE_OPTIONS.find((o) => o.key === compareKey) ?? COMPARE_OPTIONS[0];
  const breakEvenMonth = breakEven.breakEvenMonthsByOption[compareKey];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              On-Premise vs Cloud Break-Even Chart
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {breakEven.onPremServersRequired} server
            {breakEven.onPremServersRequired > 1 ? "s" : ""} upfront (
            {formatInr(breakEven.onPremUpfrontCapexInr)}) +{" "}
            {formatInr(breakEven.onPremMonthlyRecurringInr)}/mo upkeep, storage
            & egress
          </p>
        </div>

        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200">
          Bonus Feature
        </span>
      </div>

      {/* Selector + Callout */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1">
          {COMPARE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setCompareKey(opt.key)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                compareKey === opt.key
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {opt.label}
              {opt.key === breakEven.cheapestCloudKey ? " ★" : ""}
            </button>
          ))}
        </div>

        <div
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
            breakEvenMonth !== null
              ? "bg-amber-50 text-amber-900 border-amber-200"
              : "bg-emerald-50 text-emerald-800 border-emerald-200"
          }`}
        >
          {breakEvenMonth !== null
            ? `Break-even at Month ${breakEvenMonth} (${(breakEvenMonth / 12).toFixed(1)} yrs)`
            : "Cloud stays cheaper indefinitely (recurring >= cloud)"}
        </div>
      </div>

      {/* Line Chart */}
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={breakEven.series}
            margin={{ top: 10, right: 18, left: 6, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fill: "#475569", fontSize: 11 }}
              tickFormatter={(m) => `M${m}`}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => formatCompactInr(Number(v))}
              tick={{ fill: "#475569", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={66}
            />
            <Tooltip
              formatter={(value: number, name: string) => [
                formatInr(value),
                name,
              ]}
              labelFormatter={(m) => `Month ${m}`}
              contentStyle={{
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                fontSize: "12px",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "6px" }} />
            {breakEvenMonth !== null &&
              breakEvenMonth <= breakEven.horizonMonths && (
                <ReferenceLine
                  x={breakEvenMonth}
                  stroke="#d97706"
                  strokeDasharray="4 4"
                  label={{
                    value: `M${breakEvenMonth}`,
                    position: "top",
                    fill: "#b45309",
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                />
              )}
            <Line
              type="monotone"
              dataKey="onPremCumulativeInr"
              name="On-Premise (CapEx + OpEx)"
              stroke="#0f172a"
              strokeWidth={2.5}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey={selectedOption.field}
              name={`Cloud: ${selectedOption.label}`}
              stroke="#2563eb"
              strokeWidth={2.5}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
