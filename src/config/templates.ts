import type { WorkloadInput } from "@/lib/types";

export interface WorkloadTemplate {
  id: string;
  label: string;
  tagline: string;
  badge: string;
  workload: WorkloadInput;
}

export const WORKLOAD_TEMPLATES: WorkloadTemplate[] = [
  {
    id: "college-erp",
    label: "College ERP",
    tagline: "Morning attendance & midday portal peaks across shared campuses",
    badge: "Academic",
    workload: {
      name: "College ERP Portal",
      users: 1200,
      trafficCurve: [
        15, 10, 8, 8, 12, 25, 65, 180, 340, 420, 390, 310, 260, 350, 380, 320,
        210, 140, 110, 95, 80, 60, 40, 22,
      ],
      storageGb: 350,
      dataOutGb: 420,
      osControlNeeded: false,
      dataOnCampus: false,
      sharedCommunity: true,
      templateId: "college-erp",
    },
  },
  {
    id: "food-delivery",
    label: "Food Delivery",
    tagline: "Sharp lunch (12–14h) & dinner (19–22h) surges — ideal for SLA breach study",
    badge: "Bursty",
    workload: {
      name: "Campus Food Delivery App",
      users: 800,
      trafficCurve: [
        45, 25, 15, 10, 12, 20, 35, 70, 120, 110, 140, 280, 520, 460, 190, 120,
        150, 260, 490, 680, 740, 510, 240, 95,
      ],
      storageGb: 250,
      dataOutGb: 650,
      osControlNeeded: false,
      dataOnCampus: false,
      sharedCommunity: false,
      templateId: "food-delivery",
    },
  },
  {
    id: "ecommerce-flash",
    label: "Flash Sale E-Commerce",
    tagline: "Quiet nights with a massive evening sale spike (high over-provisioning waste)",
    badge: "Extreme Peak",
    workload: {
      name: "Flash Sale Storefront",
      users: 2500,
      trafficCurve: [
        30, 20, 15, 12, 15, 20, 35, 55, 85, 110, 130, 160, 180, 140, 120, 150,
        240, 420, 880, 1250, 1180, 640, 210, 70,
      ],
      storageGb: 600,
      dataOutGb: 1200,
      osControlNeeded: false,
      dataOnCampus: false,
      sharedCommunity: false,
      templateId: "ecommerce-flash",
    },
  },
  {
    id: "steady-saas",
    label: "Startup SaaS MVP",
    tagline: "Compact team & steady load — triggers SaaS or Reserved/Break-even analysis",
    badge: "Steady",
    workload: {
      name: "ABES Incubation SaaS MVP",
      users: 45,
      trafficCurve: [
        20, 18, 16, 15, 18, 22, 30, 42, 65, 80, 85, 82, 75, 78, 84, 80, 68, 52,
        40, 34, 30, 26, 24, 22,
      ],
      storageGb: 120,
      dataOutGb: 180,
      osControlNeeded: false,
      dataOnCampus: false,
      sharedCommunity: false,
      templateId: "steady-saas",
    },
  },
  {
    id: "campus-research",
    label: "Campus Research Lab",
    tagline: "On-campus data residency + OS control for custom ML/HPC packages",
    badge: "On-Campus",
    workload: {
      name: "On-Campus Research Cluster",
      users: 120,
      trafficCurve: [
        140, 135, 130, 125, 130, 145, 165, 210, 260, 290, 310, 300, 270, 285,
        305, 295, 265, 230, 195, 175, 160, 155, 150, 145,
      ],
      storageGb: 1500,
      dataOutGb: 300,
      osControlNeeded: true,
      dataOnCampus: true,
      sharedCommunity: false,
      templateId: "campus-research",
    },
  },
];

export const DEFAULT_WORKLOAD: WorkloadInput = WORKLOAD_TEMPLATES[1].workload;
