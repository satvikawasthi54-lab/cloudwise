/**
 * SINGLE SOURCE OF TRUTH — System Parameters & ABES Cloud Rate Card
 * -----------------------------------------------------------------
 * Cloud Hackathon 2026 · Problem 2: CloudWise (Page 1 values)
 *
 * Change any value here during the viva and every calculation,
 * chart, API response, and "How we decide" page updates automatically.
 */

export const SYSTEM_PARAMS = {
  /** Target CPU/throughput utilisation per instance (70% = 0.70) */
  targetUtilisation: 0.7,
  /** Minimum running instances at every hour of the day */
  minInstances: 1,
  /** Scale-up delay in hours: a new instance serves traffic only from the next hour */
  scaleUpDelayHours: 1,
  /** Billing period length for monthly comparisons */
  daysPerMonth: 30,
  hoursPerDay: 24,
  hoursPerMonth: 720, // 30 * 24
  /** Reserved IaaS discount off the hourly on-demand rate */
  reservedDiscountRate: 0.4, // 40% off => pay 60% for all 720 hours
  /** On-premise hardware amortization period */
  onPremAmortizeMonths: 36,
} as const;

export type VmSizeKey = "small" | "medium" | "large";

export interface VmSpec {
  key: VmSizeKey;
  label: string;
  vcpu: number;
  ramGb: number;
  hourlyRateInr: number;
  capacityRps: number;
}

export const RATE_CARD = {
  iaasVms: {
    small: {
      key: "small",
      label: "IaaS VM Small (2 vCPU, 4 GB)",
      vcpu: 2,
      ramGb: 4,
      hourlyRateInr: 4,
      capacityRps: 100,
    },
    medium: {
      key: "medium",
      label: "IaaS VM Medium (4 vCPU, 8 GB)",
      vcpu: 4,
      ramGb: 8,
      hourlyRateInr: 8,
      capacityRps: 200,
    },
    large: {
      key: "large",
      label: "IaaS VM Large (8 vCPU, 16 GB)",
      vcpu: 8,
      ramGb: 16,
      hourlyRateInr: 16,
      capacityRps: 400,
    },
  } satisfies Record<VmSizeKey, VmSpec>,

  paas: {
    label: "PaaS app instance",
    hourlyRateInr: 6,
    capacityRps: 150,
  },

  saas: {
    label: "SaaS subscription",
    monthlyPerUserInr: 150,
    capacityRps: "Unlimited" as const,
  },

  onPremise: {
    label: "On-premise server (= VM Large)",
    oneTimeCostInr: 240_000, // ₹2,40,000 amortized over 36 months
    monthlyUpkeepInr: 3_000, // ₹3,000/month power & upkeep per server
    capacityRps: 400,
  },

  storagePerGbMonthInr: 2,
  dataTransferOutPerGbInr: 5,
} as const;

export const VM_SIZES: VmSizeKey[] = ["small", "medium", "large"];

export const PROBLEM_META = {
  problemNumber: 2,
  projectName: "CloudWise",
  course: "Fundamental Cloud Computing (25VA302)",
  institution: "ABES Engineering College, Ghaziabad",
  providerName: "ABES Cloud (fictional rate card)",
} as const;
