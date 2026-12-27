import type { VmSizeKey } from "@/config/cloudParams";

export type ServiceModel = "IaaS" | "PaaS" | "SaaS";
export type DeploymentModel = "Public" | "Private" | "Hybrid" | "Community";

export type CostOptionKey =
  | "iaas_on_demand"
  | "iaas_reserved"
  | "iaas_mixed"
  | "paas"
  | "saas"
  | "on_premise";

export type ComputeTargetKey = VmSizeKey | "paas";

export interface WorkloadInput {
  name: string;
  users: number;
  /** 24 hourly traffic values in requests per second (hour 0 to hour 23) */
  trafficCurve: number[];
  storageGb: number;
  dataOutGb: number;
  osControlNeeded: boolean;
  dataOnCampus: boolean;
  /** Optional: indicates multi-institution / shared college consortium workload (triggers Community deployment) */
  sharedCommunity?: boolean;
  templateId?: string;
}

export interface CostBreakdownItem {
  key: CostOptionKey;
  label: string;
  shortLabel: string;
  detail: string;
  vmSize?: VmSizeKey;
  instancesPeak?: number;
  reservedInstances?: number;
  computeCostInr: number;
  storageCostInr: number;
  transferCostInr: number;
  totalMonthlyInr: number;
  isCheapest: boolean;
  isRecommendedModel: boolean;
  notes?: string;
}

export interface VmComparisonRow {
  vmSize: VmSizeKey;
  label: string;
  hourlyRateInr: number;
  capacityRps: number;
  effectiveCapacityRps: number;
  peakInstances: number;
  totalInstanceHoursPerDay: number;
  onDemandComputeInr: number;
  reservedComputeInr: number;
  mixedComputeInr: number;
  mixedReservedBase: number;
  mixedPeakOnDemand: number;
  fixedPeakOnDemandInr: number;
}

export interface HourlyElasticityPoint {
  hour: number;
  label: string;
  rps: number;
  neededInstances: number;
  /** Instances actually serving traffic during this hour after applying scale-up delay */
  runningInstances: number;
  fixedPeakInstances: number;
  effectiveCapacityRps: number;
  isSlaBreach: boolean;
  deficitInstances: number;
  unservedRps: number;
  hourlyElasticCostInr: number;
  hourlyFixedCostInr: number;
}

export interface SlaBreachEvent {
  hour: number;
  label: string;
  rps: number;
  neededInstances: number;
  runningInstances: number;
  deficitInstances: number;
  unservedRps: number;
  reason: string;
}

export interface ElasticitySimulation {
  target: ComputeTargetKey;
  targetLabel: string;
  hourlyRateInr: number;
  capacityRps: number;
  effectiveCapacityPerInstanceRps: number;
  peakInstances: number;
  minNeededInstances: number;
  avgNeededInstances: number;
  totalNeededInstanceHoursPerDay: number;
  totalFixedInstanceHoursPerDay: number;
  wastedInstanceHoursPerDay: number;
  overProvisioningWastePct: number;
  elasticDailyCostInr: number;
  fixedDailyCostInr: number;
  moneySavedDailyInr: number;
  moneySavedMonthlyInr: number;
  slaBreachCount: number;
  slaBreaches: SlaBreachEvent[];
  hourly: HourlyElasticityPoint[];
}

export interface MixedPlanResult {
  vmSize: VmSizeKey;
  vmLabel: string;
  hourlyRateInr: number;
  reservedHourlyRateInr: number;
  reservedBaseInstances: number;
  peakTotalInstances: number;
  maxOnDemandPeakInstances: number;
  reservedMonthlyComputeInr: number;
  onDemandMonthlyComputeInr: number;
  totalMonthlyComputeInr: number;
  totalMonthlyWithStorageTransferInr: number;
  savingsVsOnDemandInr: number;
  savingsVsReservedInr: number;
  savingsVsBestSinglePlanPct: number;
  allVmCandidates: Array<{
    vmSize: VmSizeKey;
    label: string;
    reservedBaseInstances: number;
    peakTotalInstances: number;
    totalMonthlyComputeInr: number;
    onDemandComputeInr: number;
    reservedComputeInr: number;
  }>;
  hourlyBreakdown: Array<{
    hour: number;
    label: string;
    needed: number;
    reserved: number;
    onDemand: number;
  }>;
}

export interface BreakEvenPoint {
  month: number;
  onPremCumulativeInr: number;
  onDemandIaasCumulativeInr: number;
  reservedIaasCumulativeInr: number;
  mixedIaasCumulativeInr: number;
  paasCumulativeInr: number;
  saasCumulativeInr: number;
  cheapestCloudCumulativeInr: number;
}

export interface BreakEvenAnalysis {
  onPremServersRequired: number;
  onPremUpfrontCapexInr: number;
  onPremMonthlyRecurringInr: number;
  cheapestCloudKey: Exclude<CostOptionKey, "on_premise">;
  cheapestCloudLabel: string;
  cheapestCloudMonthlyInr: number;
  breakEvenMonthVsCheapestCloud: number | null;
  breakEvenMonthsByOption: Record<Exclude<CostOptionKey, "on_premise">, number | null>;
  horizonMonths: number;
  series: BreakEvenPoint[];
}

export interface RecommendationResult {
  serviceModel: ServiceModel;
  deploymentModel: DeploymentModel;
  serviceRuleId: string;
  serviceRuleTitle: string;
  deploymentRuleId: string;
  deploymentRuleTitle: string;
  confidence: "High" | "Medium";
  summary: string;
  reasons: string[];
  tradeOffs: string[];
  alternativeNote: string;
}

export interface TrafficStats {
  peakRps: number;
  peakHour: number;
  minRps: number;
  avgRps: number;
  peakToAvgRatio: number;
  totalDailyRequests: number;
}

export interface EstimateResult {
  workload: WorkloadInput;
  paramsUsed: {
    targetUtilisation: number;
    minInstances: number;
    scaleUpDelayHours: number;
    daysPerMonth: number;
    hoursPerMonth: number;
    reservedDiscountRate: number;
    onPremAmortizeMonths: number;
  };
  trafficStats: TrafficStats;
  storageMonthlyInr: number;
  transferMonthlyInr: number;
  bestIaasOnDemandVm: VmSizeKey;
  bestIaasReservedVm: VmSizeKey;
  costComparison: CostBreakdownItem[];
  vmBreakdown: VmComparisonRow[];
  cheapestOption: CostBreakdownItem;
  recommendation: RecommendationResult;
  elasticity: ElasticitySimulation;
  elasticityByTarget: Record<ComputeTargetKey, ElasticitySimulation>;
  mixedPlan: MixedPlanResult;
  breakEven: BreakEvenAnalysis;
}

export interface SavedScenario {
  id: string;
  name: string;
  workload: WorkloadInput;
  estimate: EstimateResult;
  createdAt: string;
}
