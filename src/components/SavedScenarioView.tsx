"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Copy,
  FileDown,
  GitCompare,
  SlidersHorizontal,
} from "lucide-react";
import { exportScenarioPdf } from "@/lib/exportPdf";
import type { SavedScenario } from "@/lib/types";
import { RecommendationCard } from "@/components/RecommendationCard";
import { CostComparison } from "@/components/CostComparison";
import { ElasticitySimulator } from "@/components/ElasticitySimulator";
import { MixedPlanCard } from "@/components/MixedPlanCard";
import { BreakEvenChart } from "@/components/BreakEvenChart";

interface SavedScenarioViewProps {
  scenario: SavedScenario;
}

export function SavedScenarioView({ scenario }: SavedScenarioViewProps) {
  const [copied, setCopied] = useState(false);
  const { estimate, workload } = scenario;

  function handleCopy() {
    if (typeof window === "undefined") return;
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Advisor
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {scenario.name}
            </h1>
            <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600">
              #{scenario.id}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Saved {new Date(scenario.createdAt).toLocaleString("en-IN")} ·{" "}
            {workload.users.toLocaleString("en-IN")} users · peak{" "}
            {estimate.trafficStats.peakRps} req/s · {workload.storageGb} GB
            storage · {workload.dataOutGb} GB egress
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Link Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Share URL
              </>
            )}
          </button>

          <Link
            href={`/compare?a=${scenario.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <GitCompare className="w-3.5 h-3.5 text-indigo-600" />
            Compare
          </Link>

          <button
            type="button"
            onClick={() =>
              exportScenarioPdf(estimate, {
                scenarioId: scenario.id,
                shareUrl:
                  typeof window !== "undefined" ? window.location.href : undefined,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Input Snapshot */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Users", value: workload.users.toLocaleString("en-IN") },
          { label: "Peak req/s", value: `${estimate.trafficStats.peakRps}` },
          { label: "Storage", value: `${workload.storageGb} GB` },
          { label: "Data-out", value: `${workload.dataOutGb} GB` },
          {
            label: "OS Control",
            value: workload.osControlNeeded ? "Required" : "Not needed",
          },
          {
            label: "On Campus",
            value: workload.dataOnCampus ? "Yes" : "No",
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white p-3"
          >
            <div className="text-[11px] text-slate-500">{item.label}</div>
            <div className="text-sm font-bold font-mono text-slate-900 mt-0.5">
              {item.value}
            </div>
          </div>
        ))}
      </section>

      <RecommendationCard recommendation={estimate.recommendation} />

      <CostComparison
        costComparison={estimate.costComparison}
        vmBreakdown={estimate.vmBreakdown}
        storageMonthlyInr={estimate.storageMonthlyInr}
        transferMonthlyInr={estimate.transferMonthlyInr}
      />

      <ElasticitySimulator
        elasticityByTarget={estimate.elasticityByTarget}
        defaultTarget={estimate.elasticity.target}
        scaleUpDelayHours={estimate.paramsUsed.scaleUpDelayHours}
        targetUtilisation={estimate.paramsUsed.targetUtilisation}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MixedPlanCard mixedPlan={estimate.mixedPlan} />
        <BreakEvenChart breakEven={estimate.breakEven} />
      </div>

      <div className="flex justify-center pt-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-900"
        >
          <SlidersHorizontal className="w-4 h-4" />
          Create a new scenario in the Advisor
        </Link>
      </div>
    </div>
  );
}
