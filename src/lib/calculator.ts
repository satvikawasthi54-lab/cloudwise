import {
  RATE_CARD,
  SYSTEM_PARAMS,
  VM_SIZES,
  type VmSizeKey,
} from "@/config/cloudParams";
import {
  DECISION_THRESHOLDS,
  DEPLOYMENT_MODEL_RULES,
  SERVICE_MODEL_RULES,
} from "@/config/recommendationRules";
import type {
  BreakEvenAnalysis,
  BreakEvenPoint,
  ComputeTargetKey,
  CostBreakdownItem,
  CostOptionKey,
  DeploymentModel,
  ElasticitySimulation,
  EstimateResult,
  HourlyElasticityPoint,
  MixedPlanResult,
  RecommendationResult,
  ServiceModel,
  SlaBreachEvent,
  TrafficStats,
  VmComparisonRow,
  WorkloadInput,
} from "@/lib/types";
import { formatHour, formatInr } from "@/lib/format";

/**
 * Exact formula from Page 1:
 *   Instances needed in an hour = ceiling(rps / (capacity * targetUtilisation)), never below minimum.
 * Tiny epsilon avoids IEEE-754 rounding errors like 210 / 70.00000000000001 -> 3.0000000000000004.
 */
export function computeInstancesNeeded(
  rps: number,
  instanceCapacityRps: number,
  targetUtilisation = SYSTEM_PARAMS.targetUtilisation,
  minInstances = SYSTEM_PARAMS.minInstances
): number {
  const safeRps = Math.max(0, rps);
  const effectiveCapacity = instanceCapacityRps * targetUtilisation;
  if (effectiveCapacity <= 0) return minInstances;
  const raw = safeRps / effectiveCapacity;
  return Math.max(minInstances, Math.ceil(raw - 1e-9));
}

function computeTrafficStats(curve: number[]): TrafficStats {
  let peakRps = -Infinity;
  let peakHour = 0;
  let minRps = Infinity;
  let sum = 0;

  for (let h = 0; h < curve.length; h++) {
    const val = curve[h];
    sum += val;
    if (val > peakRps) {
      peakRps = val;
      peakHour = h;
    }
    if (val < minRps) {
      minRps = val;
    }
  }

  const avgRps = sum / curve.length;
  const peakToAvgRatio = avgRps > 0 ? peakRps / avgRps : 1;
  // Approximate requests in 24 hours (rps * 3600 seconds per hour)
  const totalDailyRequests = Math.round(sum * 3600);

  return {
    peakRps,
    peakHour,
    minRps,
    avgRps: Number(avgRps.toFixed(1)),
    peakToAvgRatio: Number(peakToAvgRatio.toFixed(2)),
    totalDailyRequests,
  };
}

/**
 * Finds the globally optimal reserved base instance count `r` for a single VM size.
 * Total monthly compute(r) = 720 * r * (rate * (1 - discount)) + 30 * sum_h(max(0, needed[h] - r)) * rate.
 * Because this function is piecewise linear & convex in `r`, its minimum ALWAYS occurs at
 * either `r = 0` or one of the 24 hourly `needed[h]` values (exact in O(24)).
 */
function optimizeMixedPlanForVm(
  vmSize: VmSizeKey,
  neededCurve: number[]
): {
  reservedBaseInstances: number;
  peakTotalInstances: number;
  reservedMonthlyComputeInr: number;
  onDemandMonthlyComputeInr: number;
  totalMonthlyComputeInr: number;
} {
  const spec = RATE_CARD.iaasVms[vmSize];
  const hourlyRate = spec.hourlyRateInr;
  const reservedRate = hourlyRate * (1 - SYSTEM_PARAMS.reservedDiscountRate);
  const peakTotalInstances = Math.max(...neededCurve);

  const candidateBases = Array.from(new Set([0, ...neededCurve])).sort(
    (a, b) => a - b
  );

  let best = {
    reservedBaseInstances: 0,
    peakTotalInstances,
    reservedMonthlyComputeInr: 0,
    onDemandMonthlyComputeInr: Infinity,
    totalMonthlyComputeInr: Infinity,
  };

  for (const r of candidateBases) {
    const reservedMonthly = SYSTEM_PARAMS.hoursPerMonth * r * reservedRate;
    let onDemandHoursPerDay = 0;
    for (const needed of neededCurve) {
      if (needed > r) onDemandHoursPerDay += needed - r;
    }
    const onDemandMonthly =
      SYSTEM_PARAMS.daysPerMonth * onDemandHoursPerDay * hourlyRate;
    const total = reservedMonthly + onDemandMonthly;

    if (total < best.totalMonthlyComputeInr - 1e-6) {
      best = {
        reservedBaseInstances: r,
        peakTotalInstances,
        reservedMonthlyComputeInr: reservedMonthly,
        onDemandMonthlyComputeInr: onDemandMonthly,
        totalMonthlyComputeInr: total,
      };
    }
  }

  return best;
}

/**
 * Simulates hourly elastic scaling with the configured scale-up delay.
 * A scale-up request triggered in hour `h` takes `scaleUpDelayHours` before serving traffic,
 * so newly launched instances cannot absorb the spike during hour `h` itself (causing an SLA breach).
 */
export function simulateElasticity(
  trafficCurve: number[],
  target: ComputeTargetKey
): ElasticitySimulation {
  const isPaas = target === "paas";
  const targetLabel = isPaas
    ? RATE_CARD.paas.label
    : RATE_CARD.iaasVms[target].label;
  const hourlyRateInr = isPaas
    ? RATE_CARD.paas.hourlyRateInr
    : RATE_CARD.iaasVms[target].hourlyRateInr;
  const capacityRps = isPaas
    ? RATE_CARD.paas.capacityRps
    : RATE_CARD.iaasVms[target].capacityRps;
  const effectiveCapPerInstance = capacityRps * SYSTEM_PARAMS.targetUtilisation;
  const delay = Math.max(0, Math.floor(SYSTEM_PARAMS.scaleUpDelayHours));

  const neededCurve = trafficCurve.map((rps) =>
    computeInstancesNeeded(rps, capacityRps)
  );
  const peakInstances = Math.max(...neededCurve);
  const minNeededInstances = Math.min(...neededCurve);

  // Initialize steady state wrapping from hour 23 (repeating 24-hour cycle)
  let ready = neededCurve[neededCurve.length - 1];
  const pendingArrivals = new Map<number, number>();

  const hourly: HourlyElasticityPoint[] = [];
  const slaBreaches: SlaBreachEvent[] = [];

  let totalNeededInstanceHours = 0;

  for (let h = 0; h < SYSTEM_PARAMS.hoursPerDay; h++) {
    // Any instances that finished launching at start of hour `h` become active
    const arrived = pendingArrivals.get(h) ?? 0;
    if (arrived > 0) {
      ready += arrived;
      pendingArrivals.delete(h);
    }

    const rps = trafficCurve[h];
    const needed = neededCurve[h];
    totalNeededInstanceHours += needed;

    let running: number;
    if (delay === 0) {
      ready = needed;
      running = needed;
      pendingArrivals.clear();
    } else if (needed <= ready) {
      // Scale-down happens immediately; cancel unneeded pending launches
      ready = needed;
      running = needed;
      pendingArrivals.clear();
    } else {
      // Scale-up needed: current hour only has `ready` instances serving traffic
      running = ready;
      let inFlight = 0;
      for (const count of pendingArrivals.values()) {
        inFlight += count;
      }
      const toLaunch = needed - (ready + inFlight);
      if (toLaunch > 0) {
        const readyHour = h + delay;
        pendingArrivals.set(
          readyHour,
          (pendingArrivals.get(readyHour) ?? 0) + toLaunch
        );
      }
    }

    const effectiveCapacityRps = running * effectiveCapPerInstance;
    const isSlaBreach = running < needed;
    const deficitInstances = Math.max(0, needed - running);
    const unservedRps = isSlaBreach
      ? Math.max(0, Math.round(rps - effectiveCapacityRps))
      : 0;

    if (isSlaBreach) {
      const prevHour = (h + SYSTEM_PARAMS.hoursPerDay - 1) % SYSTEM_PARAMS.hoursPerDay;
      slaBreaches.push({
        hour: h,
        label: formatHour(h),
        rps,
        neededInstances: needed,
        runningInstances: running,
        deficitInstances,
        unservedRps,
        reason: `Traffic jumped from ${trafficCurve[prevHour]} to ${rps} req/s; ${deficitInstances} newly launched instance${deficitInstances > 1 ? "s are" : " is"} delayed by ${delay}h.`,
      });
    }

    hourly.push({
      hour: h,
      label: formatHour(h),
      rps,
      neededInstances: needed,
      runningInstances: running,
      fixedPeakInstances: peakInstances,
      effectiveCapacityRps: Number(effectiveCapacityRps.toFixed(1)),
      isSlaBreach,
      deficitInstances,
      unservedRps,
      hourlyElasticCostInr: needed * hourlyRateInr,
      hourlyFixedCostInr: peakInstances * hourlyRateInr,
    });
  }

  const totalFixedInstanceHours = SYSTEM_PARAMS.hoursPerDay * peakInstances;
  const wastedInstanceHours = totalFixedInstanceHours - totalNeededInstanceHours;
  const overProvisioningWastePct =
    totalFixedInstanceHours > 0
      ? (wastedInstanceHours / totalFixedInstanceHours) * 100
      : 0;

  const elasticDailyCostInr = totalNeededInstanceHours * hourlyRateInr;
  const fixedDailyCostInr = totalFixedInstanceHours * hourlyRateInr;
  const moneySavedDailyInr = fixedDailyCostInr - elasticDailyCostInr;
  const moneySavedMonthlyInr = moneySavedDailyInr * SYSTEM_PARAMS.daysPerMonth;

  return {
    target,
    targetLabel,
    hourlyRateInr,
    capacityRps,
    effectiveCapacityPerInstanceRps: Number(effectiveCapPerInstance.toFixed(1)),
    peakInstances,
    minNeededInstances,
    avgNeededInstances: Number(
      (totalNeededInstanceHours / SYSTEM_PARAMS.hoursPerDay).toFixed(2)
    ),
    totalNeededInstanceHoursPerDay: totalNeededInstanceHours,
    totalFixedInstanceHoursPerDay: totalFixedInstanceHours,
    wastedInstanceHoursPerDay: wastedInstanceHours,
    overProvisioningWastePct: Number(overProvisioningWastePct.toFixed(1)),
    elasticDailyCostInr,
    fixedDailyCostInr,
    moneySavedDailyInr,
    moneySavedMonthlyInr,
    slaBreachCount: slaBreaches.length,
    slaBreaches,
    hourly,
  };
}

function buildRecommendation(
  workload: WorkloadInput,
  stats: TrafficStats,
  costMap: Record<CostOptionKey, CostBreakdownItem>,
  cheapestOption: CostBreakdownItem
): RecommendationResult {
  const bestIaasTotal = Math.min(
    costMap.iaas_on_demand.totalMonthlyInr,
    costMap.iaas_reserved.totalMonthlyInr,
    costMap.iaas_mixed.totalMonthlyInr
  );
  const paasTotal = costMap.paas.totalMonthlyInr;
  const saasTotal = costMap.saas.totalMonthlyInr;
  const onPremTotal = costMap.on_premise.totalMonthlyInr;

  // --- Service model rules (mirroring src/config/recommendationRules.ts) ---
  let serviceModel: ServiceModel;
  let serviceRuleId: string;
  let serviceRuleTitle: string;

  if (workload.osControlNeeded) {
    serviceModel = "IaaS";
    serviceRuleId = SERVICE_MODEL_RULES[0].id;
    serviceRuleTitle = SERVICE_MODEL_RULES[0].title;
  } else if (
    workload.dataOnCampus &&
    (stats.peakRps >= 200 || onPremTotal <= paasTotal)
  ) {
    serviceModel = "IaaS";
    serviceRuleId = SERVICE_MODEL_RULES[1].id;
    serviceRuleTitle = SERVICE_MODEL_RULES[1].title;
  } else if (
    !workload.osControlNeeded &&
    !workload.dataOnCampus &&
    saasTotal <= Math.min(bestIaasTotal, paasTotal)
  ) {
    serviceModel = "SaaS";
    serviceRuleId = SERVICE_MODEL_RULES[2].id;
    serviceRuleTitle = SERVICE_MODEL_RULES[2].title;
  } else if (
    paasTotal <= bestIaasTotal * DECISION_THRESHOLDS.paasCostToleranceMultiplier
  ) {
    serviceModel = "PaaS";
    serviceRuleId = SERVICE_MODEL_RULES[3].id;
    serviceRuleTitle = SERVICE_MODEL_RULES[3].title;
  } else {
    serviceModel = "IaaS";
    serviceRuleId = SERVICE_MODEL_RULES[4].id;
    serviceRuleTitle = SERVICE_MODEL_RULES[4].title;
  }

  // --- Deployment model rules (mirroring src/config/recommendationRules.ts) ---
  let deploymentModel: DeploymentModel;
  let deploymentRuleId: string;
  let deploymentRuleTitle: string;

  if (
    workload.dataOnCampus &&
    (stats.peakToAvgRatio >= DECISION_THRESHOLDS.hybridBurstRatioThreshold ||
      workload.dataOutGb >= DECISION_THRESHOLDS.hybridDataOutThresholdGb)
  ) {
    deploymentModel = "Hybrid";
    deploymentRuleId = DEPLOYMENT_MODEL_RULES[0].id;
    deploymentRuleTitle = DEPLOYMENT_MODEL_RULES[0].title;
  } else if (workload.dataOnCampus) {
    deploymentModel = "Private";
    deploymentRuleId = DEPLOYMENT_MODEL_RULES[1].id;
    deploymentRuleTitle = DEPLOYMENT_MODEL_RULES[1].title;
  } else if (workload.sharedCommunity) {
    deploymentModel = "Community";
    deploymentRuleId = DEPLOYMENT_MODEL_RULES[2].id;
    deploymentRuleTitle = DEPLOYMENT_MODEL_RULES[2].title;
  } else {
    deploymentModel = "Public";
    deploymentRuleId = DEPLOYMENT_MODEL_RULES[3].id;
    deploymentRuleTitle = DEPLOYMENT_MODEL_RULES[3].title;
  }

  const reasons: string[] = [];

  if (serviceRuleId === "SM-1") {
    reasons.push(
      `OS-level control is required, so you need full VM access (IaaS) rather than managed PaaS or SaaS.`
    );
  } else if (serviceRuleId === "SM-2") {
    reasons.push(
      `Data must stay on campus with peak traffic of ${stats.peakRps} req/s (on-premise monthly equivalent: ${formatInr(onPremTotal)} vs PaaS ${formatInr(paasTotal)}).`
    );
  } else if (serviceRuleId === "SM-3") {
    reasons.push(
      `For ${workload.users.toLocaleString("en-IN")} users with no custom OS or campus residency constraint, SaaS at ${formatInr(saasTotal)}/mo is cheaper than both best IaaS (${formatInr(bestIaasTotal)}/mo) and PaaS (${formatInr(paasTotal)}/mo).`
    );
  } else if (serviceRuleId === "SM-4") {
    const diffPct =
      bestIaasTotal > 0
        ? (((paasTotal - bestIaasTotal) / bestIaasTotal) * 100).toFixed(1)
        : "0";
    reasons.push(
      `No OS-level control is required and PaaS (${formatInr(paasTotal)}/mo) is ${Number(diffPct) <= 0 ? `${Math.abs(Number(diffPct))}% cheaper than` : `only ${diffPct}% above`} best IaaS (${formatInr(bestIaasTotal)}/mo), trading minimal cost for zero VM ops.`
    );
  } else {
    const savingPct =
      paasTotal > 0
        ? (((paasTotal - bestIaasTotal) / paasTotal) * 100).toFixed(1)
        : "0";
    reasons.push(
      `IaaS (${formatInr(bestIaasTotal)}/mo best plan) saves ${savingPct}% over PaaS (${formatInr(paasTotal)}/mo), exceeding the 15% managed-platform threshold.`
    );
  }

  if (deploymentRuleId === "DM-1") {
    reasons.push(
      `Data must remain on campus, yet traffic is bursty (${stats.peakToAvgRatio}× peak-to-average, ${workload.dataOutGb} GB egress/mo), making Hybrid ideal for keeping sensitive records local while bursting peaks.`
    );
  } else if (deploymentRuleId === "DM-2") {
    reasons.push(
      `Data must stay on campus and traffic is steady (${stats.peakToAvgRatio}× peak-to-average, ${workload.dataOutGb} GB egress/mo), fitting a dedicated Private cloud inside campus infrastructure.`
    );
  } else if (deploymentRuleId === "DM-3") {
    reasons.push(
      `Marked as a shared multi-institution workload without strict single-campus isolation, making Community cloud well-suited for pooled governance and cost sharing.`
    );
  } else {
    reasons.push(
      `No campus residency restriction applies; Public cloud enables elastic pay-as-you-go scaling across ${stats.peakRps} req/s peaks and ${workload.dataOutGb} GB monthly transfer with ₹0 upfront capex.`
    );
  }

  reasons.push(
    `Cheapest raw monthly option on the ABES Cloud rate card is ${cheapestOption.label} at ${formatInr(cheapestOption.totalMonthlyInr)}/mo.`
  );

  const tradeOffs: string[] = [];
  if (serviceModel === "IaaS") {
    tradeOffs.push(
      "Your team handles OS patching, security updates, and auto-scaling scripts."
    );
  } else if (serviceModel === "PaaS") {
    tradeOffs.push(
      "Less low-level runtime control, and scale-up delay still applies during sharp spikes."
    );
  } else {
    tradeOffs.push(
      "Per-user pricing grows linearly with headcount; revisit PaaS/IaaS if user count surges."
    );
  }

  if (deploymentModel === "Private" || deploymentModel === "Hybrid") {
    tradeOffs.push(
      "On-campus servers require upfront capital (₹2,40,000 per VM Large-equivalent server) plus power and upkeep."
    );
  }

  const alternativeNote =
    cheapestOption.key !== "saas" &&
    costMap.iaas_mixed.totalMonthlyInr < costMap.iaas_on_demand.totalMonthlyInr
      ? `Tip: The auto-optimized Mixed IaaS plan saves ${formatInr(costMap.iaas_on_demand.totalMonthlyInr - costMap.iaas_mixed.totalMonthlyInr)}/mo compared to pure on-demand IaaS.`
      : `Lowest total bill is ${cheapestOption.label} (${formatInr(cheapestOption.totalMonthlyInr)}/mo).`;

  const confidence: "High" | "Medium" =
    serviceRuleId === "SM-1" ||
    serviceRuleId === "SM-3" ||
    deploymentRuleId === "DM-1" ||
    deploymentRuleId === "DM-2"
      ? "High"
      : "Medium";

  return {
    serviceModel,
    deploymentModel,
    serviceRuleId,
    serviceRuleTitle,
    deploymentRuleId,
    deploymentRuleTitle,
    confidence,
    summary: `Run on ${deploymentModel} ${serviceModel} (${cheapestOption.shortLabel} is lowest raw cost at ${formatInr(cheapestOption.totalMonthlyInr)}/mo).`,
    reasons,
    tradeOffs,
    alternativeNote,
  };
}

function buildBreakEvenAnalysis(
  onPremServersRequired: number,
  storageMonthlyInr: number,
  transferMonthlyInr: number,
  costMap: Record<CostOptionKey, CostBreakdownItem>,
  horizonMonths = 48
): BreakEvenAnalysis {
  const onPremUpfrontCapexInr =
    onPremServersRequired * RATE_CARD.onPremise.oneTimeCostInr;
  const onPremMonthlyRecurringInr =
    onPremServersRequired * RATE_CARD.onPremise.monthlyUpkeepInr +
    storageMonthlyInr +
    transferMonthlyInr;

  const cloudKeys: Array<Exclude<CostOptionKey, "on_premise">> = [
    "iaas_on_demand",
    "iaas_reserved",
    "iaas_mixed",
    "paas",
    "saas",
  ];

  let cheapestCloudKey: Exclude<CostOptionKey, "on_premise"> = "iaas_on_demand";
  for (const key of cloudKeys) {
    if (
      costMap[key].totalMonthlyInr < costMap[cheapestCloudKey].totalMonthlyInr
    ) {
      cheapestCloudKey = key;
    }
  }

  const breakEvenMonthsByOption: Record<
    Exclude<CostOptionKey, "on_premise">,
    number | null
  > = {
    iaas_on_demand: null,
    iaas_reserved: null,
    iaas_mixed: null,
    paas: null,
    saas: null,
  };

  // Analytic break-even month (first integer month >= 1 where on-prem <= cloud)
  for (const key of cloudKeys) {
    const cloudMonthly = costMap[key].totalMonthlyInr;
    const monthlySavings = cloudMonthly - onPremMonthlyRecurringInr;
    if (monthlySavings > 0) {
      const m = Math.ceil(onPremUpfrontCapexInr / monthlySavings);
      breakEvenMonthsByOption[key] = m;
    } else {
      breakEvenMonthsByOption[key] = null;
    }
  }

  const maxChartMonth = Math.max(
    horizonMonths,
    Math.min(
      72,
      breakEvenMonthsByOption[cheapestCloudKey]
        ? breakEvenMonthsByOption[cheapestCloudKey]! + 6
        : horizonMonths
    )
  );

  const series: BreakEvenPoint[] = [];
  for (let m = 0; m <= maxChartMonth; m++) {
    series.push({
      month: m,
      onPremCumulativeInr: Math.round(
        onPremUpfrontCapexInr + m * onPremMonthlyRecurringInr
      ),
      onDemandIaasCumulativeInr: Math.round(
        m * costMap.iaas_on_demand.totalMonthlyInr
      ),
      reservedIaasCumulativeInr: Math.round(
        m * costMap.iaas_reserved.totalMonthlyInr
      ),
      mixedIaasCumulativeInr: Math.round(
        m * costMap.iaas_mixed.totalMonthlyInr
      ),
      paasCumulativeInr: Math.round(m * costMap.paas.totalMonthlyInr),
      saasCumulativeInr: Math.round(m * costMap.saas.totalMonthlyInr),
      cheapestCloudCumulativeInr: Math.round(
        m * costMap[cheapestCloudKey].totalMonthlyInr
      ),
    });
  }

  return {
    onPremServersRequired,
    onPremUpfrontCapexInr,
    onPremMonthlyRecurringInr,
    cheapestCloudKey,
    cheapestCloudLabel: costMap[cheapestCloudKey].shortLabel,
    cheapestCloudMonthlyInr: costMap[cheapestCloudKey].totalMonthlyInr,
    breakEvenMonthVsCheapestCloud: breakEvenMonthsByOption[cheapestCloudKey],
    breakEvenMonthsByOption,
    horizonMonths: maxChartMonth,
    series,
  };
}

/**
 * Main pure entrypoint — evaluates a complete workload against the ABES Cloud rate card.
 */
export function estimateWorkload(
  workload: WorkloadInput,
  options?: {
    breakEvenMonths?: number;
    simulatorTarget?: ComputeTargetKey;
  }
): EstimateResult {
  const trafficStats = computeTrafficStats(workload.trafficCurve);
  const storageMonthlyInr =
    workload.storageGb * RATE_CARD.storagePerGbMonthInr;
  const transferMonthlyInr =
    workload.dataOutGb * RATE_CARD.dataTransferOutPerGbInr;

  // Evaluate every IaaS VM size
  const vmBreakdown: VmComparisonRow[] = VM_SIZES.map((vmSize) => {
    const spec = RATE_CARD.iaasVms[vmSize];
    const neededCurve = workload.trafficCurve.map((rps) =>
      computeInstancesNeeded(rps, spec.capacityRps)
    );
    const peakInstances = Math.max(...neededCurve);
    const totalInstanceHoursPerDay = neededCurve.reduce((a, b) => a + b, 0);

    const onDemandComputeInr =
      SYSTEM_PARAMS.daysPerMonth * totalInstanceHoursPerDay * spec.hourlyRateInr;
    const fixedPeakOnDemandInr =
      SYSTEM_PARAMS.hoursPerMonth * peakInstances * spec.hourlyRateInr;
    const reservedRate =
      spec.hourlyRateInr * (1 - SYSTEM_PARAMS.reservedDiscountRate);
    const reservedComputeInr =
      SYSTEM_PARAMS.hoursPerMonth * peakInstances * reservedRate;

    const mixed = optimizeMixedPlanForVm(vmSize, neededCurve);

    return {
      vmSize,
      label: spec.label,
      hourlyRateInr: spec.hourlyRateInr,
      capacityRps: spec.capacityRps,
      effectiveCapacityRps: Number(
        (spec.capacityRps * SYSTEM_PARAMS.targetUtilisation).toFixed(1)
      ),
      peakInstances,
      totalInstanceHoursPerDay,
      onDemandComputeInr: Math.round(onDemandComputeInr),
      reservedComputeInr: Math.round(reservedComputeInr),
      mixedComputeInr: Math.round(mixed.totalMonthlyComputeInr),
      mixedReservedBase: mixed.reservedBaseInstances,
      mixedPeakOnDemand: Math.max(
        0,
        mixed.peakTotalInstances - mixed.reservedBaseInstances
      ),
      fixedPeakOnDemandInr: Math.round(fixedPeakOnDemandInr),
    };
  });

  const bestOnDemandRow = vmBreakdown.reduce((best, cur) =>
    cur.onDemandComputeInr < best.onDemandComputeInr ? cur : best
  );
  const bestReservedRow = vmBreakdown.reduce((best, cur) =>
    cur.reservedComputeInr < best.reservedComputeInr ? cur : best
  );

  // Mixed plan global winner across all 3 VM sizes
  const mixedCandidates = VM_SIZES.map((vmSize) => {
    const spec = RATE_CARD.iaasVms[vmSize];
    const neededCurve = workload.trafficCurve.map((rps) =>
      computeInstancesNeeded(rps, spec.capacityRps)
    );
    const opt = optimizeMixedPlanForVm(vmSize, neededCurve);
    return {
      vmSize,
      label: spec.label,
      neededCurve,
      hourlyRateInr: spec.hourlyRateInr,
      reservedHourlyRateInr:
        spec.hourlyRateInr * (1 - SYSTEM_PARAMS.reservedDiscountRate),
      ...opt,
    };
  });
  const bestMixed = mixedCandidates.reduce((best, cur) =>
    cur.totalMonthlyComputeInr < best.totalMonthlyComputeInr ? cur : best
  );

  const mixedTotalWithExtras =
    bestMixed.totalMonthlyComputeInr + storageMonthlyInr + transferMonthlyInr;
  const bestSingleIaasCompute = Math.min(
    bestOnDemandRow.onDemandComputeInr,
    bestReservedRow.reservedComputeInr
  );

  const mixedPlan: MixedPlanResult = {
    vmSize: bestMixed.vmSize,
    vmLabel: bestMixed.label,
    hourlyRateInr: bestMixed.hourlyRateInr,
    reservedHourlyRateInr: Number(bestMixed.reservedHourlyRateInr.toFixed(2)),
    reservedBaseInstances: bestMixed.reservedBaseInstances,
    peakTotalInstances: bestMixed.peakTotalInstances,
    maxOnDemandPeakInstances: Math.max(
      0,
      bestMixed.peakTotalInstances - bestMixed.reservedBaseInstances
    ),
    reservedMonthlyComputeInr: Math.round(bestMixed.reservedMonthlyComputeInr),
    onDemandMonthlyComputeInr: Math.round(bestMixed.onDemandMonthlyComputeInr),
    totalMonthlyComputeInr: Math.round(bestMixed.totalMonthlyComputeInr),
    totalMonthlyWithStorageTransferInr: Math.round(mixedTotalWithExtras),
    savingsVsOnDemandInr: Math.round(
      bestOnDemandRow.onDemandComputeInr - bestMixed.totalMonthlyComputeInr
    ),
    savingsVsReservedInr: Math.round(
      bestReservedRow.reservedComputeInr - bestMixed.totalMonthlyComputeInr
    ),
    savingsVsBestSinglePlanPct:
      bestSingleIaasCompute > 0
        ? Number(
            (
              ((bestSingleIaasCompute - bestMixed.totalMonthlyComputeInr) /
                bestSingleIaasCompute) *
              100
            ).toFixed(1)
          )
        : 0,
    allVmCandidates: mixedCandidates.map((c) => ({
      vmSize: c.vmSize,
      label: c.label,
      reservedBaseInstances: c.reservedBaseInstances,
      peakTotalInstances: c.peakTotalInstances,
      totalMonthlyComputeInr: Math.round(c.totalMonthlyComputeInr),
      onDemandComputeInr: Math.round(c.onDemandMonthlyComputeInr),
      reservedComputeInr: Math.round(c.reservedMonthlyComputeInr),
    })),
    hourlyBreakdown: bestMixed.neededCurve.map((needed, hour) => ({
      hour,
      label: formatHour(hour),
      needed,
      reserved: Math.min(needed, bestMixed.reservedBaseInstances),
      onDemand: Math.max(0, needed - bestMixed.reservedBaseInstances),
    })),
  };

  // PaaS cost
  const paasNeededCurve = workload.trafficCurve.map((rps) =>
    computeInstancesNeeded(rps, RATE_CARD.paas.capacityRps)
  );
  const paasPeak = Math.max(...paasNeededCurve);
  const paasComputeInr =
    SYSTEM_PARAMS.daysPerMonth *
    paasNeededCurve.reduce((a, b) => a + b, 0) *
    RATE_CARD.paas.hourlyRateInr;

  // SaaS cost (unlimited request capacity)
  const saasComputeInr = workload.users * RATE_CARD.saas.monthlyPerUserInr;

  // On-premise cost (= VM Large hardware, provisioned for peak)
  const onPremServers = Math.max(
    ...workload.trafficCurve.map((rps) =>
      computeInstancesNeeded(rps, RATE_CARD.onPremise.capacityRps)
    )
  );
  const onPremMonthlyAmortizedCapex =
    (onPremServers * RATE_CARD.onPremise.oneTimeCostInr) /
    SYSTEM_PARAMS.onPremAmortizeMonths;
  const onPremMonthlyUpkeep =
    onPremServers * RATE_CARD.onPremise.monthlyUpkeepInr;
  const onPremComputeInr = onPremMonthlyAmortizedCapex + onPremMonthlyUpkeep;

  const costComparison: CostBreakdownItem[] = [
    {
      key: "iaas_on_demand",
      label: `On-Demand IaaS (${RATE_CARD.iaasVms[bestOnDemandRow.vmSize].vcpu} vCPU ${bestOnDemandRow.vmSize.toUpperCase()})`,
      shortLabel: "On-Demand IaaS",
      detail: `Best VM: ${bestOnDemandRow.label} · peak ${bestOnDemandRow.peakInstances} inst.`,
      vmSize: bestOnDemandRow.vmSize,
      instancesPeak: bestOnDemandRow.peakInstances,
      computeCostInr: Math.round(bestOnDemandRow.onDemandComputeInr),
      storageCostInr: Math.round(storageMonthlyInr),
      transferCostInr: Math.round(transferMonthlyInr),
      totalMonthlyInr: Math.round(
        bestOnDemandRow.onDemandComputeInr + storageMonthlyInr + transferMonthlyInr
      ),
      isCheapest: false,
      isRecommendedModel: false,
    },
    {
      key: "iaas_reserved",
      label: `Reserved IaaS (${RATE_CARD.iaasVms[bestReservedRow.vmSize].vcpu} vCPU ${bestReservedRow.vmSize.toUpperCase()})`,
      shortLabel: "Reserved IaaS",
      detail: `40% off × 720h · ${bestReservedRow.peakInstances} fixed ${bestReservedRow.vmSize} VM${bestReservedRow.peakInstances > 1 ? "s" : ""}`,
      vmSize: bestReservedRow.vmSize,
      instancesPeak: bestReservedRow.peakInstances,
      reservedInstances: bestReservedRow.peakInstances,
      computeCostInr: Math.round(bestReservedRow.reservedComputeInr),
      storageCostInr: Math.round(storageMonthlyInr),
      transferCostInr: Math.round(transferMonthlyInr),
      totalMonthlyInr: Math.round(
        bestReservedRow.reservedComputeInr + storageMonthlyInr + transferMonthlyInr
      ),
      isCheapest: false,
      isRecommendedModel: false,
    },
    {
      key: "iaas_mixed",
      label: `Mixed IaaS (Bonus · ${bestMixed.vmSize.toUpperCase()})`,
      shortLabel: "Mixed Plan",
      detail: `${bestMixed.reservedBaseInstances} reserved base + up to ${mixedPlan.maxOnDemandPeakInstances} on-demand`,
      vmSize: bestMixed.vmSize,
      instancesPeak: bestMixed.peakTotalInstances,
      reservedInstances: bestMixed.reservedBaseInstances,
      computeCostInr: mixedPlan.totalMonthlyComputeInr,
      storageCostInr: Math.round(storageMonthlyInr),
      transferCostInr: Math.round(transferMonthlyInr),
      totalMonthlyInr: mixedPlan.totalMonthlyWithStorageTransferInr,
      isCheapest: false,
      isRecommendedModel: false,
      notes: "Optimal mix of reserved base load plus elastic on-demand peaks",
    },
    {
      key: "paas",
      label: "PaaS App Instance",
      shortLabel: "PaaS",
      detail: `₹${RATE_CARD.paas.hourlyRateInr}/h · ${RATE_CARD.paas.capacityRps} req/s · peak ${paasPeak} inst.`,
      instancesPeak: paasPeak,
      computeCostInr: Math.round(paasComputeInr),
      storageCostInr: Math.round(storageMonthlyInr),
      transferCostInr: Math.round(transferMonthlyInr),
      totalMonthlyInr: Math.round(
        paasComputeInr + storageMonthlyInr + transferMonthlyInr
      ),
      isCheapest: false,
      isRecommendedModel: false,
    },
    {
      key: "saas",
      label: "SaaS Subscription",
      shortLabel: "SaaS",
      detail: `${workload.users.toLocaleString("en-IN")} users × ₹${RATE_CARD.saas.monthlyPerUserInr}/mo (unlimited req/s)`,
      computeCostInr: Math.round(saasComputeInr),
      storageCostInr: Math.round(storageMonthlyInr),
      transferCostInr: Math.round(transferMonthlyInr),
      totalMonthlyInr: Math.round(
        saasComputeInr + storageMonthlyInr + transferMonthlyInr
      ),
      isCheapest: false,
      isRecommendedModel: false,
      notes:
        "Storage & data-out added at ABES Cloud rate card for apples-to-apples comparison",
    },
    {
      key: "on_premise",
      label: "On-Premise Server",
      shortLabel: "On-Premise",
      detail: `${onPremServers} × VM Large-equiv. (${formatInr(onPremMonthlyAmortizedCapex)} capex/mo + ${formatInr(onPremMonthlyUpkeep)} upkeep/mo)`,
      instancesPeak: onPremServers,
      computeCostInr: Math.round(onPremComputeInr),
      storageCostInr: Math.round(storageMonthlyInr),
      transferCostInr: Math.round(transferMonthlyInr),
      totalMonthlyInr: Math.round(
        onPremComputeInr + storageMonthlyInr + transferMonthlyInr
      ),
      isCheapest: false,
      isRecommendedModel: false,
      notes: "₹2,40,000/server amortized over 36 mo + ₹3,000/mo power & upkeep",
    },
  ];

  // Mark cheapest option
  const cheapestOption = costComparison.reduce((best, cur) =>
    cur.totalMonthlyInr < best.totalMonthlyInr ? cur : best
  );
  cheapestOption.isCheapest = true;

  const costMap = costComparison.reduce(
    (acc, item) => {
      acc[item.key] = item;
      return acc;
    },
    {} as Record<CostOptionKey, CostBreakdownItem>
  );

  const recommendation = buildRecommendation(
    workload,
    trafficStats,
    costMap,
    cheapestOption
  );

  // Flag cost options matching recommended service model
  for (const item of costComparison) {
    if (
      (recommendation.serviceModel === "IaaS" &&
        (item.key === "iaas_on_demand" ||
          item.key === "iaas_reserved" ||
          item.key === "iaas_mixed")) ||
      (recommendation.serviceModel === "PaaS" && item.key === "paas") ||
      (recommendation.serviceModel === "SaaS" && item.key === "saas")
    ) {
      item.isRecommendedModel = true;
    }
  }

  // Simulate elasticity for all 4 compute targets (Small, Medium, Large, PaaS)
  const elasticityByTarget: Record<ComputeTargetKey, ElasticitySimulation> = {
    small: simulateElasticity(workload.trafficCurve, "small"),
    medium: simulateElasticity(workload.trafficCurve, "medium"),
    large: simulateElasticity(workload.trafficCurve, "large"),
    paas: simulateElasticity(workload.trafficCurve, "paas"),
  };

  const defaultTarget: ComputeTargetKey =
    options?.simulatorTarget ??
    (recommendation.serviceModel === "PaaS" ? "paas" : bestOnDemandRow.vmSize);

  const breakEven = buildBreakEvenAnalysis(
    onPremServers,
    storageMonthlyInr,
    transferMonthlyInr,
    costMap,
    options?.breakEvenMonths ?? 48
  );

  return {
    workload,
    paramsUsed: {
      targetUtilisation: SYSTEM_PARAMS.targetUtilisation,
      minInstances: SYSTEM_PARAMS.minInstances,
      scaleUpDelayHours: SYSTEM_PARAMS.scaleUpDelayHours,
      daysPerMonth: SYSTEM_PARAMS.daysPerMonth,
      hoursPerMonth: SYSTEM_PARAMS.hoursPerMonth,
      reservedDiscountRate: SYSTEM_PARAMS.reservedDiscountRate,
      onPremAmortizeMonths: SYSTEM_PARAMS.onPremAmortizeMonths,
    },
    trafficStats,
    storageMonthlyInr: Math.round(storageMonthlyInr),
    transferMonthlyInr: Math.round(transferMonthlyInr),
    bestIaasOnDemandVm: bestOnDemandRow.vmSize,
    bestIaasReservedVm: bestReservedRow.vmSize,
    costComparison,
    vmBreakdown,
    cheapestOption,
    recommendation,
    elasticity: elasticityByTarget[defaultTarget],
    elasticityByTarget,
    mixedPlan,
    breakEven,
  };
}
