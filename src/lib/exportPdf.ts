import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { EstimateResult } from "@/lib/types";
import { formatInr, formatPct } from "@/lib/format";

function pdfInr(amount: number): string {
  // jsPDF's built-in Helvetica lacks the ₹ glyph, so use "INR " for clean crisp PDF typography
  return `INR ${Math.round(amount).toLocaleString("en-IN")}`;
}

export function exportScenarioPdf(
  estimate: EstimateResult,
  options?: { scenarioId?: string; shareUrl?: string }
): void {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 40;
  let y = 48;

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 86, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("CloudWise — Scenario Report", margin, 42);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `ABES Cloud Hackathon 2026 (Problem 2) · Generated ${new Date().toLocaleString("en-IN")}`,
    margin,
    62
  );
  if (options?.scenarioId) {
    doc.text(
      `Scenario ID: ${options.scenarioId}${options.shareUrl ? ` · ${options.shareUrl}` : ""}`,
      margin,
      76
    );
  }

  y = 112;
  doc.setTextColor(15, 23, 42);

  // 1. Workload Summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(`1. Workload Summary — ${estimate.workload.name}`, margin, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [37, 99, 235] },
    head: [["Parameter", "Value", "Parameter", "Value"]],
    body: [
      [
        "Users",
        estimate.workload.users.toLocaleString("en-IN"),
        "Peak / Avg req/s",
        `${estimate.trafficStats.peakRps} / ${estimate.trafficStats.avgRps} req/s`,
      ],
      [
        "Storage (GB-month)",
        `${estimate.workload.storageGb} GB`,
        "Data Transfer Out",
        `${estimate.workload.dataOutGb} GB`,
      ],
      [
        "OS-level control",
        estimate.workload.osControlNeeded ? "Yes" : "No",
        "Data on campus",
        estimate.workload.dataOnCampus ? "Yes" : "No",
      ],
      [
        "Peak-to-Avg Ratio",
        `${estimate.trafficStats.peakToAvgRatio}x`,
        "Shared Community",
        estimate.workload.sharedCommunity ? "Yes" : "No",
      ],
    ],
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 22;

  // 2. Recommendation
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("2. Recommended Architecture", margin, y);
  y += 16;

  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(147, 197, 253);
  doc.roundedRect(margin, y - 6, 515, 58, 6, 6, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(30, 64, 175);
  doc.text(
    `${estimate.recommendation.deploymentModel} Cloud  +  ${estimate.recommendation.serviceModel}   (${estimate.recommendation.serviceRuleId} / ${estimate.recommendation.deploymentRuleId})`,
    margin + 12,
    y + 12
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  const summaryLines = doc.splitTextToSize(
    estimate.recommendation.reasons.join(" "),
    490
  );
  doc.text(summaryLines.slice(0, 3), margin + 12, y + 28);

  y += 72;

  // 3. Monthly Cost Comparison
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("3. Monthly Cost Comparison (30-Day Month, Simulated INR)", margin, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "striped",
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [15, 23, 42] },
    head: [["Option", "Compute", "Storage", "Transfer", "Total / mo", "Flag"]],
    body: estimate.costComparison.map((row) => [
      row.label,
      pdfInr(row.computeCostInr),
      pdfInr(row.storageCostInr),
      pdfInr(row.transferCostInr),
      pdfInr(row.totalMonthlyInr),
      row.isCheapest ? "Cheapest" : row.isRecommendedModel ? "Recommended" : "-",
    ]),
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 22;

  // 4. Elasticity, Mixed Plan & Break-Even Summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("4. Elasticity, Mixed Plan & Break-Even Highlights", margin, y);
  y += 10;

  const beMonth = estimate.breakEven.breakEvenMonthVsCheapestCloud;
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "grid",
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [5, 150, 105] },
    head: [["Metric", "Value"]],
    body: [
      [
        `Elasticity target (${estimate.elasticity.targetLabel})`,
        `Peak ${estimate.elasticity.peakInstances} inst. vs avg ${estimate.elasticity.avgNeededInstances} inst.`,
      ],
      [
        "Over-provisioning waste (fixed peak vs elastic)",
        formatPct(estimate.elasticity.overProvisioningWastePct),
      ],
      [
        "Money saved by elastic scaling",
        `${pdfInr(estimate.elasticity.moneySavedDailyInr)} / day (${pdfInr(estimate.elasticity.moneySavedMonthlyInr)} / month)`,
      ],
      [
        `SLA breach hours (with ${estimate.paramsUsed.scaleUpDelayHours}h scale-up delay)`,
        `${estimate.elasticity.slaBreachCount} hour(s)`,
      ],
      [
        "Optimal Mixed Plan (Bonus)",
        `${estimate.mixedPlan.reservedBaseInstances} reserved ${estimate.mixedPlan.vmSize.toUpperCase()} + up to ${estimate.mixedPlan.maxOnDemandPeakInstances} on-demand (${pdfInr(estimate.mixedPlan.totalMonthlyWithStorageTransferInr)}/mo)`,
      ],
      [
        `On-Premise Break-Even vs ${estimate.breakEven.cheapestCloudLabel}`,
        beMonth
          ? `Month ${beMonth} (${estimate.breakEven.onPremServersRequired} server(s), upfront ${pdfInr(estimate.breakEven.onPremUpfrontCapexInr)})`
          : `Never breaks even within ${estimate.breakEven.horizonMonths} months`,
      ],
    ],
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 20;

  if (estimate.elasticity.slaBreaches.length > 0 && y < 700) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("5. SLA Breach Hours Detail", margin, y);
    y += 8;
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: "grid",
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [220, 38, 38] },
      head: [["Hour", "Traffic (req/s)", "Needed", "Running", "Deficit", "Unserved req/s"]],
      body: estimate.elasticity.slaBreaches.map((b) => [
        b.label,
        String(b.rps),
        String(b.neededInstances),
        String(b.runningInstances),
        `-${b.deficitInstances}`,
        String(b.unservedRps),
      ]),
    });
  }

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `System params: target util ${estimate.paramsUsed.targetUtilisation * 100}% · min ${estimate.paramsUsed.minInstances} inst. · ${estimate.paramsUsed.scaleUpDelayHours}h scale-up delay · All costs simulated (ABES Cloud rate card).  Page ${i}/${pageCount}`,
      margin,
      doc.internal.pageSize.getHeight() - 22
    );
  }

  const slug = estimate.workload.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  doc.save(`cloudwise-${slug || "scenario"}.pdf`);
}

// Re-export formatInr just in case callers want it handy
export { formatInr };
