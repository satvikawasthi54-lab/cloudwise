"use client";

import { useState } from "react";
import {
  Sparkles,
  Server,
  ShieldCheck,
  Users,
  HardDrive,
  ArrowUpRight,
  Loader2,
  Building2,
  RotateCcw,
} from "lucide-react";
import { WORKLOAD_TEMPLATES } from "@/config/templates";
import type { WorkloadInput } from "@/lib/types";
import { formatHour } from "@/lib/format";

interface WorkloadFormProps {
  workload: WorkloadInput;
  onChange: (next: WorkloadInput) => void;
}

const AI_EXAMPLES = [
  "Food delivery app for 1500 students peaking at 650 req/s at dinner, 300 GB storage, 800 GB egress",
  "On-campus research lab for 80 users needing root OS control, 2 TB storage, steady 260 req/s",
  "Small college startup MVP with 35 users, steady 50 req/s, 100 GB storage",
];

export function WorkloadForm({ workload, onChange }: WorkloadFormProps) {
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{
    type: "success" | "error";
    text: string;
    provider?: string;
  } | null>(null);

  const maxCurve = Math.max(...workload.trafficCurve, 10);

  function updateField<K extends keyof WorkloadInput>(
    key: K,
    value: WorkloadInput[K]
  ) {
    onChange({ ...workload, [key]: value, templateId: undefined });
  }

  function updateHourValue(hour: number, raw: string) {
    const num = Math.max(0, Math.min(100_000, Number(raw) || 0));
    const nextCurve = [...workload.trafficCurve];
    nextCurve[hour] = num;
    onChange({ ...workload, trafficCurve: nextCurve, templateId: undefined });
  }

  function scaleCurve(multiplier: number) {
    const nextCurve = workload.trafficCurve.map((v) =>
      Math.max(0, Math.min(100_000, Math.round(v * multiplier)))
    );
    onChange({ ...workload, trafficCurve: nextCurve, templateId: undefined });
  }

  function flattenCurve() {
    const avg = Math.round(
      workload.trafficCurve.reduce((a, b) => a + b, 0) / 24
    );
    onChange({
      ...workload,
      trafficCurve: Array(24).fill(avg),
      templateId: undefined,
    });
  }

  async function handleAiParse(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = aiPrompt.trim();
    if (trimmed.length < 5) {
      setAiFeedback({
        type: "error",
        text: "Please enter at least 5 characters describing your workload.",
      });
      return;
    }

    setAiLoading(true);
    setAiFeedback(null);
    try {
      const res = await fetch("/api/parse-workload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiFeedback({
          type: "error",
          text: data?.error || "Could not parse description.",
        });
        return;
      }
      onChange(data.workload);
      setAiFeedback({
        type: "success",
        text: data.explanation,
        provider: data.provider,
      });
    } catch {
      setAiFeedback({
        type: "error",
        text: "Network error while parsing description. Try again.",
      });
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Optional AI Bonus: Plain-English Workload Autofill */}
      <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-white to-blue-50/50 p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">
              Describe workload in plain English
            </h2>
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
            AI Bonus
          </span>
        </div>

        <form onSubmit={handleAiParse} className="space-y-2">
          <textarea
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            rows={2}
            placeholder="e.g., Campus food delivery app for 900 students peaking at 700 req/s during lunch and dinner, 250 GB storage..."
            className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {AI_EXAMPLES.map((ex, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setAiPrompt(ex)}
                  className="text-[11px] text-indigo-700 bg-white hover:bg-indigo-50 border border-indigo-200/80 rounded-full px-2 py-0.5 transition-colors cursor-pointer"
                >
                  Example {i + 1}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold px-3 py-1.5 transition-colors cursor-pointer"
            >
              {aiLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              Autofill form
            </button>
          </div>
        </form>

        {aiFeedback && (
          <p
            role="status"
            className={`mt-2 text-xs rounded-lg px-2.5 py-1.5 ${
              aiFeedback.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-rose-50 text-rose-700 border border-rose-200"
            }`}
          >
            {aiFeedback.text}
          </p>
        )}
      </section>

      {/* Main Workload Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            1. Workload Profile
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pick a quick template or customize every input below.
          </p>

          {/* Templates */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {WORKLOAD_TEMPLATES.map((tpl) => {
              const isSelected = workload.templateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onChange({ ...tpl.workload })}
                  title={tpl.tagline}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700"
                  }`}
                >
                  <span>{tpl.label}</span>
                  <span
                    className={`text-[10px] px-1 rounded ${
                      isSelected
                        ? "bg-white/20 text-white"
                        : "bg-slate-200/70 text-slate-600"
                    }`}
                  >
                    {tpl.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scenario Name */}
        <div>
          <label
            htmlFor="scenario-name"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Scenario name
          </label>
          <input
            id="scenario-name"
            type="text"
            value={workload.name}
            maxLength={80}
            onChange={(e) => updateField("name", e.target.value)}
            placeholder="e.g., Campus Food Delivery App"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        {/* Numeric Inputs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="users-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1"
            >
              <Users className="w-3.5 h-3.5 text-slate-400" />
              Users
            </label>
            <input
              id="users-input"
              type="number"
              min={1}
              max={1_000_000}
              value={workload.users}
              onChange={(e) =>
                updateField("users", Math.max(1, Number(e.target.value) || 1))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label
              htmlFor="storage-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1"
            >
              <HardDrive className="w-3.5 h-3.5 text-slate-400" />
              Storage (GB)
            </label>
            <input
              id="storage-input"
              type="number"
              min={0}
              max={1_000_000}
              value={workload.storageGb}
              onChange={(e) =>
                updateField("storageGb", Math.max(0, Number(e.target.value) || 0))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label
              htmlFor="dataout-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1"
            >
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
              Data-out (GB)
            </label>
            <input
              id="dataout-input"
              type="number"
              min={0}
              max={1_000_000}
              value={workload.dataOutGb}
              onChange={(e) =>
                updateField("dataOutGb", Math.max(0, Number(e.target.value) || 0))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Toggle Constraints */}
        <div className="space-y-2.5 pt-1">
          <p className="text-xs font-semibold text-slate-700">
            Requirements & Constraints
          </p>

          <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 cursor-pointer hover:bg-slate-50 transition-colors">
            <div className="flex items-start gap-2.5">
              <Server className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
              <div>
                <div className="text-sm font-medium text-slate-900">
                  OS-level control needed
                </div>
                <div className="text-xs text-slate-500">
                  Custom kernel, SSH/root packages, or background daemons
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={workload.osControlNeeded}
              onChange={(e) => updateField("osControlNeeded", e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
          </label>

          <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 cursor-pointer hover:bg-slate-50 transition-colors">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
              <div>
                <div className="text-sm font-medium text-slate-900">
                  Data must stay on campus
                </div>
                <div className="text-xs text-slate-500">
                  Strict campus residency (leads to Private or Hybrid cloud)
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={workload.dataOnCampus}
              onChange={(e) => updateField("dataOnCampus", e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
            />
          </label>

          <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 cursor-pointer hover:bg-slate-50 transition-colors">
            <div className="flex items-start gap-2.5">
              <Building2 className="w-4 h-4 text-violet-600 mt-0.5 shrink-0" />
              <div>
                <div className="text-sm font-medium text-slate-900">
                  Shared across colleges (Community)
                </div>
                <div className="text-xs text-slate-500">
                  Consortium infrastructure when campus isolation isn&apos;t strict
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(workload.sharedCommunity)}
              onChange={(e) => updateField("sharedCommunity", e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500 cursor-pointer"
            />
          </label>
        </div>

        {/* 24-Hour Traffic Curve Editor */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">
                24-Hour Traffic Curve (req/s)
              </h3>
              <p className="text-[11px] text-slate-500">
                Peak: <span className="font-mono font-semibold text-slate-700">{Math.max(...workload.trafficCurve)}</span> req/s · Edit any hour directly
              </p>
            </div>
            <div className="flex items-center gap-1">
              {[
                { label: "×0.5", fn: () => scaleCurve(0.5) },
                { label: "×1.5", fn: () => scaleCurve(1.5) },
                { label: "×2", fn: () => scaleCurve(2) },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={btn.fn}
                  className="px-2 py-1 text-[11px] font-mono font-medium rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
                >
                  {btn.label}
                </button>
              ))}
              <button
                type="button"
                onClick={flattenCurve}
                title="Flatten all hours to current average"
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Flat
              </button>
            </div>
          </div>

          {/* Mini live preview bar strip */}
          <div
            aria-hidden="true"
            className="h-20 flex items-end gap-0.5 rounded-xl bg-slate-50 border border-slate-200 px-2 pt-3 pb-1.5"
          >
            {workload.trafficCurve.map((val, h) => {
              const pct = Math.max(4, Math.round((val / maxCurve) * 100));
              const isPeak = val === Math.max(...workload.trafficCurve);
              return (
                <div
                  key={h}
                  className="flex-1 flex flex-col items-center justify-end h-full"
                  title={`${formatHour(h)}: ${val} req/s`}
                >
                  <div
                    className={`w-full rounded-t transition-all duration-150 ${
                      isPeak ? "bg-blue-600" : "bg-blue-300 hover:bg-blue-400"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
              );
            })}
          </div>

          {/* 24 hourly inputs */}
          <div className="grid grid-cols-6 sm:grid-cols-6 gap-1.5">
            {workload.trafficCurve.map((val, h) => (
              <div key={h} className="flex flex-col">
                <label
                  htmlFor={`hour-${h}`}
                  className="text-[10px] font-mono text-slate-500 text-center mb-0.5"
                >
                  {String(h).padStart(2, "0")}h
                </label>
                <input
                  id={`hour-${h}`}
                  type="number"
                  min={0}
                  max={100_000}
                  value={val}
                  onChange={(e) => updateHourValue(h, e.target.value)}
                  aria-label={`Requests per second at ${formatHour(h)}`}
                  className="w-full rounded-md border border-slate-200 bg-white px-1 py-1 text-center text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
