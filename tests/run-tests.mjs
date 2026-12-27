import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import Module from "node:module";

// Map "@/*" imports to compiled CommonJS files in .test-build/src/*
const buildRoot = path.resolve(import.meta.dirname, "..", ".test-build");
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  if (typeof request === "string" && request.startsWith("@/")) {
    return originalResolve.call(
      this,
      path.join(buildRoot, request.slice(2)),
      parent,
      isMain,
      options
    );
  }
  return originalResolve.call(this, request, parent, isMain, options);
};

const require = createRequire(import.meta.url);
const { RATE_CARD, SYSTEM_PARAMS } = require(path.join(buildRoot, "config/cloudParams.js"));
const {
  computeInstancesNeeded,
  estimateWorkload,
  simulateElasticity,
} = require(path.join(buildRoot, "lib/calculator.js"));
const { WORKLOAD_TEMPLATES } = require(path.join(buildRoot, "config/templates.js"));

// 1. Verify Page 1 system parameters are untouched
assert.equal(SYSTEM_PARAMS.targetUtilisation, 0.7);
assert.equal(SYSTEM_PARAMS.minInstances, 1);
assert.equal(SYSTEM_PARAMS.scaleUpDelayHours, 1);
assert.equal(SYSTEM_PARAMS.daysPerMonth, 30);
assert.equal(SYSTEM_PARAMS.hoursPerMonth, 720);
assert.equal(SYSTEM_PARAMS.reservedDiscountRate, 0.4);
assert.equal(SYSTEM_PARAMS.onPremAmortizeMonths, 36);

// 2. Verify instances-needed formula with exact boundary cases
assert.equal(computeInstancesNeeded(0, 100), 1, "Zero RPS must keep min 1 instance");
assert.equal(computeInstancesNeeded(70, 100), 1, "70 / (100 * 0.7) = 1.0 exactly");
assert.equal(computeInstancesNeeded(71, 100), 2, "71 / 70 = 1.014 -> ceil = 2");
assert.equal(computeInstancesNeeded(210, 100), 3, "210 / 70 = 3.0 exactly (no float bump)");
assert.equal(computeInstancesNeeded(280, 400), 1, "280 / (400 * 0.7) = 1.0 exactly");
assert.equal(computeInstancesNeeded(105, 150), 1, "105 / (150 * 0.7) = 1.0 exactly");
assert.equal(computeInstancesNeeded(106, 150), 2, "106 / 105 -> ceil = 2");

// 3. Flat traffic: 0 waste, ₹0 saved, 0 SLA breaches
const flatCurve = Array(24).fill(50);
const flatSim = simulateElasticity(flatCurve, "small");
assert.equal(flatSim.peakInstances, 1);
assert.equal(flatSim.overProvisioningWastePct, 0);
assert.equal(flatSim.moneySavedDailyInr, 0);
assert.equal(flatSim.slaBreachCount, 0);

// 4. Verify 1-hour scale-up delay SLA breach detection on step spike
const spikeCurve = Array(24).fill(50);
spikeCurve[10] = 350; // needs 5 small VMs -> breach at 10:00
spikeCurve[11] = 560; // needs 8 small VMs -> only 5 ready at 11:00 -> breach at 11:00
spikeCurve[12] = 280; // needs 4 small VMs -> scales down immediately, no breach
const spikeSim = simulateElasticity(spikeCurve, "small");
assert.equal(spikeSim.slaBreachCount, 2);
assert.equal(spikeSim.slaBreaches[0].hour, 10);
assert.equal(spikeSim.slaBreaches[0].runningInstances, 1);
assert.equal(spikeSim.slaBreaches[0].neededInstances, 5);
assert.equal(spikeSim.slaBreaches[0].deficitInstances, 4);
assert.equal(spikeSim.slaBreaches[1].hour, 11);
assert.equal(spikeSim.slaBreaches[1].runningInstances, 5);
assert.equal(spikeSim.slaBreaches[1].neededInstances, 8);
assert.equal(spikeSim.slaBreaches[1].deficitInstances, 3);
assert.equal(spikeSim.hourly[12].runningInstances, 4);

// 5. Verify exact storage, transfer, SaaS, On-Demand, Reserved, and Mixed plan math
const food = WORKLOAD_TEMPLATES.find((t) => t.id === "food-delivery").workload;
const res = estimateWorkload(food);
assert.equal(res.storageMonthlyInr, food.storageGb * RATE_CARD.storagePerGbMonthInr);
assert.equal(res.transferMonthlyInr, food.dataOutGb * RATE_CARD.dataTransferOutPerGbInr);
const saas = res.costComparison.find((c) => c.key === "saas");
assert.equal(saas.computeCostInr, food.users * 150);
assert.equal(
  saas.totalMonthlyInr,
  saas.computeCostInr + saas.storageCostInr + saas.transferCostInr
);

// Mixed plan must be <= BOTH pure On-Demand and pure Reserved for every VM size
for (const c of res.mixedPlan.allVmCandidates) {
  const vmRow = res.vmBreakdown.find((r) => r.vmSize === c.vmSize);
  assert.ok(c.totalMonthlyComputeInr <= vmRow.onDemandComputeInr + 1);
  assert.ok(c.totalMonthlyComputeInr <= vmRow.reservedComputeInr + 1);
}

// 6. Verify recommendation rules
const research = WORKLOAD_TEMPLATES.find((t) => t.id === "campus-research").workload;
const researchEst = estimateWorkload(research);
assert.equal(researchEst.recommendation.serviceModel, "IaaS");
assert.ok(
  researchEst.recommendation.deploymentModel === "Private" ||
    researchEst.recommendation.deploymentModel === "Hybrid"
);

const erp = WORKLOAD_TEMPLATES.find((t) => t.id === "college-erp").workload;
const erpEst = estimateWorkload(erp);
assert.equal(erpEst.recommendation.deploymentModel, "Community");

// 7. Verify break-even math consistency when break-even exists
if (res.breakEven.breakEvenMonthVsCheapestCloud !== null) {
  const m = res.breakEven.breakEvenMonthVsCheapestCloud;
  const onPremAtM =
    res.breakEven.onPremUpfrontCapexInr + m * res.breakEven.onPremMonthlyRecurringInr;
  const cloudAtM = m * res.breakEven.cheapestCloudMonthlyInr;
  assert.ok(onPremAtM <= cloudAtM + 1, "At break-even month, on-prem <= cloud");
  if (m > 1) {
    const onPremPrev =
      res.breakEven.onPremUpfrontCapexInr +
      (m - 1) * res.breakEven.onPremMonthlyRecurringInr;
    const cloudPrev = (m - 1) * res.breakEven.cheapestCloudMonthlyInr;
    assert.ok(onPremPrev > cloudPrev - 1, "At month m-1, on-prem > cloud");
  }
}

console.log("ALL CLOUDWISE ENGINE TESTS PASSED ✓");
for (const tpl of WORKLOAD_TEMPLATES) {
  const e = estimateWorkload(tpl.workload);
  console.log(
    `  - ${tpl.label}: ${e.recommendation.deploymentModel} ${e.recommendation.serviceModel} | cheapest=${e.cheapestOption.shortLabel} (₹${e.cheapestOption.totalMonthlyInr}/mo) | waste=${e.elasticity.overProvisioningWastePct}% | breaches=${e.elasticity.slaBreachCount}h | mixed=${e.mixedPlan.reservedBaseInstances}R+${e.mixedPlan.maxOnDemandPeakInstances}OD ${e.mixedPlan.vmSize.toUpperCase()} | break-even=${e.breakEven.breakEvenMonthVsCheapestCloud ?? "Never"}`
  );
}
