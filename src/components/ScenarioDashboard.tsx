"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookmarkPlus,
  Check,
  Copy,
  Database,
  ExternalLink,
  FileDown,
  GitCompare,
  Loader2,
  Trash2,
} from "lucide-react";
import { DEFAULT_WORKLOAD } from "@/config/templates";
import { estimateWorkload } from "@/lib/calculator";
import { exportScenarioPdf } from "@/lib/exportPdf";
import { formatInr } from "@/lib/format";
import type { SavedScenario, WorkloadInput } from "@/lib/types";
import { WorkloadForm } from "@/components/WorkloadForm";
import { RecommendationCard } from "@/components/RecommendationCard";
import { CostComparison } from "@/components/CostComparison";
import { ElasticitySimulator } from "@/components/ElasticitySimulator";
import { MixedPlanCard } from "@/components/MixedPlanCard";
import { BreakEvenChart } from "@/components/BreakEvenChart";

interface ScenarioDashboardProps {
  initialWorkload?: WorkloadInput;
}

export function ScenarioDashboard({ initialWorkload }: ScenarioDashboardProps) {
  const [workload, setWorkload] = useState<WorkloadInput>(
    initialWorkload ?? DEFAULT_WORKLOAD
  );
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{
    type: "success" | "error";
    text: string;
    url?: string;
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>([]);
  const [dbConfigured, setDbConfigured] = useState<boolean | null>(null);

  const estimate = useMemo(() => estimateWorkload(workload), [workload]);

  useEffect(() => {
    let active = true;
    fetch("/api/scenarios")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setDbConfigured(Boolean(data.databaseConfigured));
        setSavedScenarios(Array.isArray(data.scenarios) ? data.scenarios : []);
      })
      .catch(() => {
        if (!active) return;
        setDbConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveScenario() {
    setSaving(true);
    setSaveMessage(null);
    setCopiedUrl(false);

    try {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(workload),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveMessage({
          type: "error",
          text:
            data?.error ||
            "Could not save scenario. Check DATABASE_URL configuration.",
        });
        return;
      }

      const fullUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}${data.url}`
          : data.url;
      setSaveMessage({
        type: "success",
        text: `Saved scenario "${workload.name}" to Postgres!`,
        url: fullUrl,
      });
      setSavedScenarios((prev) => [data.scenario, ...prev].slice(0, 12));
      setDbConfigured(true);
    } catch {
      setSaveMessage({
        type: "error",
        text: "Network error while saving scenario.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/scenarios/${id}`, { method: "DELETE" });
      if (res.ok) {
        setSavedScenarios((prev) => prev.filter((s) => s.id !== id));
      }
    } catch {
      // ignore transient failure
    }
  }

  function handleCopyLink(url: string) {
    navigator.clipboard?.writeText(url).then(() => {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    });
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="cw-card px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Service-Model &amp; Cost Advisor
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5 max-w-2xl">
            Compare IaaS, PaaS, SaaS, and on-premise costs on the{" "}
            <strong className="text-slate-800">ABES Cloud</strong> rate card and
            simulate 24-hour elastic scaling.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportScenarioPdf(estimate)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            <FileDown className="w-4 h-4 text-slate-600" />
            Export PDF
          </button>

          <button
            type="button"
            onClick={handleSaveScenario}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <BookmarkPlus className="w-4 h-4" />
            )}
            Save Scenario
          </button>
        </div>
      </div>

      {/* Quick Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="cw-card px-4 py-3">
          <div className="text-[11px] font-medium text-slate-500">
            Recommended
          </div>
          <div className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
            {estimate.recommendation.deploymentModel}{" "}
            {estimate.recommendation.serviceModel}
          </div>
          <div className="text-[11px] text-slate-500">
            Rules {estimate.recommendation.serviceRuleId} ·{" "}
            {estimate.recommendation.deploymentRuleId}
          </div>
        </div>

        <div className="cw-card px-4 py-3">
          <div className="text-[11px] font-medium text-slate-500">
            Lowest Monthly Cost
          </div>
          <div className="text-base sm:text-lg font-bold font-mono text-emerald-700 mt-0.5">
            {formatInr(estimate.cheapestOption.totalMonthlyInr)}
            <span className="text-xs font-sans font-normal text-slate-500">
              /mo
            </span>
          </div>
          <div className="text-[11px] text-slate-500 truncate">
            {estimate.cheapestOption.shortLabel}
          </div>
        </div>

        <div className="cw-card px-4 py-3">
          <div className="text-[11px] font-medium text-slate-500">
            Peak-Provision Waste
          </div>
          <div className="text-base sm:text-lg font-bold font-mono text-amber-700 mt-0.5">
            {estimate.elasticity.overProvisioningWastePct.toFixed(1)}%
          </div>
          <div className="text-[11px] text-slate-500">
            Saves {formatInr(estimate.elasticity.moneySavedMonthlyInr)}/mo
          </div>
        </div>

        <div className="cw-card px-4 py-3">
          <div className="text-[11px] font-medium text-slate-500">
            SLA Breach Hours
          </div>
          <div
            className={`text-base sm:text-lg font-bold font-mono mt-0.5 ${
              estimate.elasticity.slaBreachCount > 0
                ? "text-rose-600"
                : "text-emerald-700"
            }`}
          >
            {estimate.elasticity.slaBreachCount} / 24h
          </div>
          <div className="text-[11px] text-slate-500">
            With {estimate.paramsUsed.scaleUpDelayHours}h scale-up delay
          </div>
        </div>
      </div>

      {/* Save Feedback Banner */}
      {saveMessage && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm ${
            saveMessage.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{saveMessage.text}</span>
          {saveMessage.url && (
            <div className="flex items-center gap-2">
              <Link
                href={saveMessage.url.replace(
                  typeof window !== "undefined" ? window.location.origin : "",
                  ""
                )}
                className="inline-flex items-center gap-1 font-semibold underline text-emerald-800 hover:text-emerald-950"
              >
                Open share link
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => handleCopyLink(saveMessage.url!)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-xs font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy URL
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-4 xl:sticky xl:top-20 space-y-4">
          <WorkloadForm workload={workload} onChange={setWorkload} />

          {/* Saved Scenarios Quick Panel */}
          <section className="cw-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-slate-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Saved Scenarios
                </h2>
              </div>
              <Link
                href="/compare"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900"
              >
                <GitCompare className="w-3.5 h-3.5" />
                Compare
              </Link>
            </div>

            {dbConfigured === false ? (
              <p className="text-xs text-slate-500 leading-relaxed rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                Connect a free <strong>Neon</strong> or{" "}
                <strong>Supabase Postgres</strong> database by setting{" "}
                <code className="font-mono text-[11px] bg-white px-1 rounded border border-slate-200">
                  DATABASE_URL
                </code>{" "}
                to enable cloud-saved shareable links.
              </p>
            ) : savedScenarios.length === 0 ? (
              <p className="text-xs text-slate-500">
                No saved scenarios yet. Click{" "}
                <strong className="text-slate-700">Save Scenario</strong> above
                to generate a shareable URL.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {savedScenarios.map((s) => (
                  <li
                    key={s.id}
                    className="py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/scenario/${s.id}`}
                        className="font-medium text-slate-900 hover:text-blue-700 truncate block"
                      >
                        {s.name}
                      </Link>
                      <div className="text-[11px] text-slate-500">
                        {s.estimate.recommendation.deploymentModel}{" "}
                        {s.estimate.recommendation.serviceModel} ·{" "}
                        {formatInr(s.estimate.cheapestOption.totalMonthlyInr)}/mo
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setWorkload(s.workload)}
                        className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:text-blue-700 text-[11px] font-medium cursor-pointer"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(s.id)}
                        aria-label={`Delete ${s.name}`}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Results Column */}
        <div className="xl:col-span-8 space-y-6">
          <RecommendationCard recommendation={estimate.recommendation} />

          <CostComparison
            costComparison={estimate.costComparison}
            vmBreakdown={estimate.vmBreakdown}
            storageMonthlyInr={estimate.storageMonthlyInr}
            transferMonthlyInr={estimate.transferMonthlyInr}
          />

          <ElasticitySimulator
            key={estimate.elasticity.target}
            elasticityByTarget={estimate.elasticityByTarget}
            defaultTarget={estimate.elasticity.target}
            scaleUpDelayHours={estimate.paramsUsed.scaleUpDelayHours}
            targetUtilisation={estimate.paramsUsed.targetUtilisation}
          />

          <MixedPlanCard mixedPlan={estimate.mixedPlan} />

          <BreakEvenChart breakEven={estimate.breakEven} />
        </div>
      </div>
    </div>
  );
}
