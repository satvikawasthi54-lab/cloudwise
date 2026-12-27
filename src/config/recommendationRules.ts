import type { DeploymentModel, ServiceModel } from "@/lib/types";

export interface DecisionRuleDoc {
  id: string;
  category: "service" | "deployment";
  priority: number;
  title: string;
  condition: string;
  outcome: ServiceModel | DeploymentModel;
  rationale: string;
}

/**
 * Thresholds shared between the live recommendation engine (calculator.ts)
 * and the transparent /how-we-decide documentation page.
 */
export const DECISION_THRESHOLDS = {
  /** PaaS is preferred over IaaS when within this multiplier (1.15 = within 15%) */
  paasCostToleranceMultiplier: 1.15,
  /** Peak-to-average ratio at or above which bursty on-campus workloads recommend Hybrid over Private */
  hybridBurstRatioThreshold: 2.2,
  /** Monthly data-out threshold (GB) where on-campus workloads benefit from Hybrid cloud egress */
  hybridDataOutThresholdGb: 500,
} as const;

export const SERVICE_MODEL_RULES: DecisionRuleDoc[] = [
  {
    id: "SM-1",
    category: "service",
    priority: 1,
    title: "OS-level control required",
    condition: "osControlNeeded === true",
    outcome: "IaaS",
    rationale:
      "Custom kernels, system packages, background daemons, or low-level networking require full virtual-machine OS access, which only IaaS provides.",
  },
  {
    id: "SM-2",
    category: "service",
    priority: 2,
    title: "On-campus data with high peak or cheaper on-prem",
    condition:
      "dataOnCampus === true AND (peakRps >= 200 OR on-premise monthly cost <= PaaS monthly cost)",
    outcome: "IaaS",
    rationale:
      "Keeping heavy workloads on campus maps cleanly to dedicated VM-class servers (= VM Large), giving direct capacity and privacy control.",
  },
  {
    id: "SM-3",
    category: "service",
    priority: 3,
    title: "SaaS is the cheapest eligible option",
    condition:
      "osControlNeeded === false AND dataOnCampus === false AND SaaS total <= min(best IaaS total, PaaS total)",
    outcome: "SaaS",
    rationale:
      "With no custom OS or residency requirements and unlimited request capacity, per-user SaaS delivers the lowest monthly bill and zero infrastructure ops.",
  },
  {
    id: "SM-4",
    category: "service",
    priority: 4,
    title: "Managed PaaS within 15% of best IaaS",
    condition:
      "osControlNeeded === false AND PaaS total <= best IaaS total * 1.15",
    outcome: "PaaS",
    rationale:
      "When PaaS costs no more than 15% above IaaS, managed runtime patching, deployment, and one-instance auto-scaling save a small startup significant engineering time.",
  },
  {
    id: "SM-5",
    category: "service",
    priority: 5,
    title: "IaaS offers material cost advantage",
    condition:
      "Default fallback when osControlNeeded === false AND best IaaS total * 1.15 < PaaS total",
    outcome: "IaaS",
    rationale:
      "At this traffic curve, IaaS (especially reserved or mixed base + on-demand pricing) beats PaaS by more than 15%, justifying VM management.",
  },
];

export const DEPLOYMENT_MODEL_RULES: DecisionRuleDoc[] = [
  {
    id: "DM-1",
    category: "deployment",
    priority: 1,
    title: "On-campus data with bursty or egress-heavy traffic",
    condition:
      "dataOnCampus === true AND (peak-to-average ratio >= 2.2 OR dataOutGb >= 500)",
    outcome: "Hybrid",
    rationale:
      "Sensitive records remain on private campus servers while peak traffic bursts and high outbound delivery offload to the elastic public cloud.",
  },
  {
    id: "DM-2",
    category: "deployment",
    priority: 2,
    title: "On-campus data with steady traffic",
    condition:
      "dataOnCampus === true AND peak-to-average ratio < 2.2 AND dataOutGb < 500",
    outcome: "Private",
    rationale:
      "Predictable traffic with strict campus data residency fits a dedicated private cloud inside the college perimeter without public bursting.",
  },
  {
    id: "DM-3",
    category: "deployment",
    priority: 3,
    title: "Shared consortium / multi-college workload",
    condition: "dataOnCampus === false AND sharedCommunity === true",
    outcome: "Community",
    rationale:
      "Infrastructure shared by multiple colleges or partner organizations spreads fixed costs while aligning governance, security, and academic calendars.",
  },
  {
    id: "DM-4",
    category: "deployment",
    priority: 4,
    title: "Elastic pay-as-you-go public cloud",
    condition: "Default fallback when dataOnCampus === false AND sharedCommunity === false",
    outcome: "Public",
    rationale:
      "Without campus residency constraints, the public cloud maximizes elasticity, pay-as-you-go economics, and zero upfront capital expenditure.",
  },
];
