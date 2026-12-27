import Link from "next/link";
import { ArrowLeft, BookOpen, Compass, Layers, Settings2, Table2 } from "lucide-react";
import { RATE_CARD, SYSTEM_PARAMS, VM_SIZES } from "@/config/cloudParams";
import {
  DECISION_THRESHOLDS,
  DEPLOYMENT_MODEL_RULES,
  SERVICE_MODEL_RULES,
} from "@/config/recommendationRules";
import { formatInr } from "@/lib/format";

export default function HowWeDecidePage() {
  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Advisor
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
            <BookOpen className="w-7 h-7 text-blue-600" />
            How We Decide
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Every recommendation in CloudWise is deterministic and transparent.
            All rules, thresholds, system parameters, and prices below are read
            directly from{" "}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
              src/config/cloudParams.ts
            </code>{" "}
            and{" "}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
              src/config/recommendationRules.ts
            </code>
            .
          </p>
        </div>
      </div>

      {/* System Parameters & Scaling Formula */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Settings2 className="w-5 h-5 text-blue-600" />
          <h2 className="text-lg font-semibold text-slate-900">
            System Parameters (Single Config File)
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <div className="text-xs text-slate-500">Target utilisation</div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-1">
              {Math.round(SYSTEM_PARAMS.targetUtilisation * 100)}%
            </div>
            <div className="text-[11px] text-slate-500">per instance</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <div className="text-xs text-slate-500">Minimum instances</div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-1">
              {SYSTEM_PARAMS.minInstances}
            </div>
            <div className="text-[11px] text-slate-500">at every hour</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <div className="text-xs text-slate-500">Scale-up delay</div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-1">
              {SYSTEM_PARAMS.scaleUpDelayHours} hr
            </div>
            <div className="text-[11px] text-slate-500">
              ready next hour
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <div className="text-xs text-slate-500">Billing month</div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-1">
              {SYSTEM_PARAMS.daysPerMonth} days
            </div>
            <div className="text-[11px] text-slate-500">
              {SYSTEM_PARAMS.hoursPerMonth} hours total
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-4 text-sm text-slate-800 space-y-1.5">
          <div className="font-semibold text-blue-900">
            Core Elasticity Formula
          </div>
          <code className="block font-mono text-xs sm:text-sm text-blue-950 bg-white/80 rounded-lg p-3 border border-blue-200/80">
            instances_needed(h) = max(minInstances, ceil(rps(h) / (capacity *
            targetUtilisation)))
          </code>
          <p className="text-xs text-slate-600 pt-1">
            Scale-down occurs immediately when demand drops. Scale-up takes{" "}
            <strong>{SYSTEM_PARAMS.scaleUpDelayHours} hour</strong>: during any
            hour where <code>needed(h) &gt; ready(h)</code>, the gap triggers an{" "}
            <strong className="text-rose-700">SLA breach</strong>. The initial
            state wraps seamlessly from hour 23 to hour 0.
          </p>
        </div>
      </section>

      {/* Service Model Rules */}
      <section
        id="service-rules"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 scroll-mt-20"
      >
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-blue-600" />
          <h2 className="text-lg font-semibold text-slate-900">
            Service Model Rules (Evaluated Top to Bottom)
          </h2>
        </div>
        <p className="text-xs text-slate-500">
          First matching rule wins. PaaS tolerance multiplier:{" "}
          <span className="font-mono font-semibold text-slate-700">
            {DECISION_THRESHOLDS.paasCostToleranceMultiplier}×
          </span>{" "}
          (within 15% of best IaaS).
        </p>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">ID</th>
                <th className="py-2.5 px-3">Condition</th>
                <th className="py-2.5 px-3">Result</th>
                <th className="py-2.5 px-3">Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SERVICE_MODEL_RULES.map((rule) => (
                <tr key={rule.id} className="align-top">
                  <td className="py-3 px-3 font-mono font-semibold text-blue-700 whitespace-nowrap">
                    {rule.id}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-medium text-slate-900">
                      {rule.title}
                    </div>
                    <code className="block text-[11px] font-mono text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded mt-1">
                      {rule.condition}
                    </code>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                      {rule.outcome}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600 leading-relaxed">
                    {rule.rationale}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Deployment Model Rules */}
      <section
        id="deployment-rules"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 scroll-mt-20"
      >
        <div className="flex items-center gap-2">
          <Compass className="w-5 h-5 text-indigo-600" />
          <h2 className="text-lg font-semibold text-slate-900">
            Deployment Model Rules (Evaluated Top to Bottom)
          </h2>
        </div>
        <p className="text-xs text-slate-500">
          Hybrid burst threshold:{" "}
          <span className="font-mono font-semibold text-slate-700">
            {DECISION_THRESHOLDS.hybridBurstRatioThreshold}×
          </span>{" "}
          peak-to-average ratio OR{" "}
          <span className="font-mono font-semibold text-slate-700">
            {DECISION_THRESHOLDS.hybridDataOutThresholdGb} GB
          </span>{" "}
          monthly egress.
        </p>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">ID</th>
                <th className="py-2.5 px-3">Condition</th>
                <th className="py-2.5 px-3">Result</th>
                <th className="py-2.5 px-3">Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {DEPLOYMENT_MODEL_RULES.map((rule) => (
                <tr key={rule.id} className="align-top">
                  <td className="py-3 px-3 font-mono font-semibold text-indigo-700 whitespace-nowrap">
                    {rule.id}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-medium text-slate-900">
                      {rule.title}
                    </div>
                    <code className="block text-[11px] font-mono text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded mt-1">
                      {rule.condition}
                    </code>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">
                      {rule.outcome}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600 leading-relaxed">
                    {rule.rationale}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ABES Cloud Rate Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Table2 className="w-5 h-5 text-emerald-600" />
          <h2 className="text-lg font-semibold text-slate-900">
            ABES Cloud Rate Card (Fictional)
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Option</th>
                <th className="py-2.5 px-3">Price</th>
                <th className="py-2.5 px-3">Capacity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {VM_SIZES.map((size) => {
                const vm = RATE_CARD.iaasVms[size];
                return (
                  <tr key={size}>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {vm.label}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">
                      ₹{vm.hourlyRateInr} per hour
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">
                      {vm.capacityRps} req/s
                    </td>
                  </tr>
                );
              })}
              <tr>
                <td className="py-2.5 px-3 font-medium text-slate-900">
                  Reserved IaaS (any size)
                </td>
                <td className="py-2.5 px-3 text-slate-700">
                  {Math.round(SYSTEM_PARAMS.reservedDiscountRate * 100)}% off,
                  charged for all {SYSTEM_PARAMS.hoursPerMonth} hours/month
                </td>
                <td className="py-2.5 px-3 text-slate-700">Same as on-demand</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-medium text-slate-900">
                  {RATE_CARD.paas.label}
                </td>
                <td className="py-2.5 px-3 font-mono text-slate-700">
                  ₹{RATE_CARD.paas.hourlyRateInr} per hour (scales 1 at a time)
                </td>
                <td className="py-2.5 px-3 font-mono text-slate-700">
                  {RATE_CARD.paas.capacityRps} req/s
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-medium text-slate-900">
                  {RATE_CARD.saas.label}
                </td>
                <td className="py-2.5 px-3 font-mono text-slate-700">
                  ₹{RATE_CARD.saas.monthlyPerUserInr} per user per month
                </td>
                <td className="py-2.5 px-3 text-slate-700">Unlimited</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-medium text-slate-900">
                  {RATE_CARD.onPremise.label}
                </td>
                <td className="py-2.5 px-3 text-slate-700">
                  {formatInr(RATE_CARD.onPremise.oneTimeCostInr)} one-time over{" "}
                  {SYSTEM_PARAMS.onPremAmortizeMonths} months +{" "}
                  {formatInr(RATE_CARD.onPremise.monthlyUpkeepInr)}/mo upkeep
                </td>
                <td className="py-2.5 px-3 font-mono text-slate-700">
                  {RATE_CARD.onPremise.capacityRps} req/s
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-medium text-slate-900">
                  Storage
                </td>
                <td className="py-2.5 px-3 font-mono text-slate-700">
                  ₹{RATE_CARD.storagePerGbMonthInr} per GB-month
                </td>
                <td className="py-2.5 px-3 text-slate-400">–</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-medium text-slate-900">
                  Data transfer out
                </td>
                <td className="py-2.5 px-3 font-mono text-slate-700">
                  ₹{RATE_CARD.dataTransferOutPerGbInr} per GB
                </td>
                <td className="py-2.5 px-3 text-slate-400">–</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
