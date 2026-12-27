"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Info,
  Layers,
  AlertCircle,
} from "lucide-react";
import type { RecommendationResult } from "@/lib/types";

interface RecommendationCardProps {
  recommendation: RecommendationResult;
}

const DEPLOYMENT_COLORS: Record<string, string> = {
  Public: "bg-sky-50 text-sky-700 border-sky-200",
  Private: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Hybrid: "bg-amber-50 text-amber-800 border-amber-200",
  Community: "bg-violet-50 text-violet-700 border-violet-200",
};

export function RecommendationCard({ recommendation }: RecommendationCardProps) {
  return (
    <section className="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50/70 via-white to-indigo-50/40 p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
            Recommendation Engine
          </p>
          <h2 className="text-lg font-bold text-slate-900 mt-0.5">
            Recommended Cloud Strategy
          </h2>
        </div>

        <Link
          href="/how-we-decide"
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 bg-white border border-blue-200 rounded-lg px-2.5 py-1.5 transition-colors"
        >
          How we decide
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Prominent Service + Deployment Model Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Layers className="w-3.5 h-3.5 text-blue-600" />
              Service Model
            </span>
            <Link
              href="/how-we-decide#service-rules"
              className="text-[11px] font-mono font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200"
            >
              {recommendation.serviceRuleId}
            </Link>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 tracking-tight">
            {recommendation.serviceModel}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {recommendation.serviceRuleTitle}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Compass className="w-3.5 h-3.5 text-indigo-600" />
              Deployment Model
            </span>
            <Link
              href="/how-we-decide#deployment-rules"
              className="text-[11px] font-mono font-semibold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200"
            >
              {recommendation.deploymentRuleId}
            </Link>
          </div>
          <div className="flex items-center gap-2 mt-1.5">
            <span className="text-2xl font-bold text-slate-900 tracking-tight">
              {recommendation.deploymentModel}
            </span>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                DEPLOYMENT_COLORS[recommendation.deploymentModel] ||
                "bg-slate-100 text-slate-700 border-slate-200"
              }`}
            >
              Cloud
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {recommendation.deploymentRuleTitle}
          </p>
        </div>
      </div>

      {/* Tailored Reasons */}
      <div className="mt-4 space-y-2">
        {recommendation.reasons.map((reason, idx) => (
          <div
            key={idx}
            className="flex items-start gap-2 text-sm text-slate-700 leading-snug"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
            <span>{reason}</span>
          </div>
        ))}
      </div>

      {/* Trade-offs + tip */}
      <div className="mt-4 pt-3 border-t border-blue-200/60 flex flex-col gap-2 text-xs text-slate-600">
        {recommendation.tradeOffs.map((t, i) => (
          <div key={i} className="flex items-start gap-2">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
            <span>
              <strong className="text-slate-700">Trade-off:</strong> {t}
            </span>
          </div>
        ))}
        <div className="flex items-start gap-2 text-blue-800 bg-blue-100/60 rounded-lg px-2.5 py-1.5">
          <Info className="w-3.5 h-3.5 text-blue-700 mt-0.5 shrink-0" />
          <span>{recommendation.alternativeNote}</span>
        </div>
      </div>
    </section>
  );
}
