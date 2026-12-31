import { describe, expect, it } from "vitest";
import {
  CalculationError,
  calculateBVS,
  calculateBVSFD,
  calculateIDClosingDate,
  calculatePlanEndDate,
  calculatePlanRewards,
  calculateSWP,
} from "./index";
import type { PlanVersion } from "@/types/database";

const swpVersion: PlanVersion = {
  id: "v-swp-1",
  plan_id: "p-swp",
  version_number: 1,
  fixed_percentage: 0,
  regular_percentage: 0,
  available_balance_percentage: 150,
  self_staking_percentage: 30,
  staking_tier_configuration: [
    { min: 1, max: null, fixedMaturityPct: 0, regularMonthlyPct: 0 },
  ],
  calculation_configuration: { lastRewardAlwaysZero: true },
  effective_from: "2026-01-01T00:00:00Z",
  created_at: "2026-01-01T00:00:00Z",
};

const bvs3Version: PlanVersion = {
  id: "v-bvs3-1",
  plan_id: "p-bvs3",
  version_number: 1,
  fixed_percentage: 50,
  regular_percentage: 50,
  available_balance_percentage: 0,
  self_staking_percentage: 0,
  staking_tier_configuration: [
    { min: 5000, max: 50000, fixedMaturityPct: 200, regularMonthlyPct: 2.4 },
    { min: 50001, max: 100000, fixedMaturityPct: 200, regularMonthlyPct: 2.4 },
    { min: 200000, max: 200000, fixedMaturityPct: 210, regularMonthlyPct: 2.6 },
    { min: 500000, max: 500000, fixedMaturityPct: 230, regularMonthlyPct: 2.8 },
  ],
  calculation_configuration: { includesRegularPrincipalInLastReward: true },
  effective_from: "2026-01-01T00:00:00Z",
  created_at: "2026-01-01T00:00:00Z",
};

const bvs5Version: PlanVersion = {
  id: "v-bvs5-1",
  plan_id: "p-bvs5",
  version_number: 1,
  fixed_percentage: 50,
  regular_percentage: 50,
  available_balance_percentage: 0,
  self_staking_percentage: 0,
  staking_tier_configuration: [
    { min: 5000, max: 50000, fixedMaturityPct: 400, regularMonthlyPct: 3 },
    { min: 50001, max: 100000, fixedMaturityPct: 400, regularMonthlyPct: 3 },
    { min: 200000, max: 200000, fixedMaturityPct: 425, regularMonthlyPct: 3.25 },
    { min: 500000, max: 500000, fixedMaturityPct: 450, regularMonthlyPct: 3.5 },
  ],
  calculation_configuration: { includesRegularPrincipalInLastReward: true },
  effective_from: "2026-01-01T00:00:00Z",
  created_at: "2026-01-01T00:00:00Z",
};

const bvsfd3Version: PlanVersion = {
  id: "v-bvsfd3-1",
  plan_id: "p-bvsfd3",
  version_number: 1,
  fixed_percentage: 100,
  regular_percentage: 0,
  available_balance_percentage: 0,
  self_staking_percentage: 0,
  staking_tier_configuration: [
    { min: 5000, max: 50000, fixedMaturityPct: 250, regularMonthlyPct: 0 },
    { min: 100000, max: 100000, fixedMaturityPct: 265, regularMonthlyPct: 0 },
    { min: 200000, max: 200000, fixedMaturityPct: 280, regularMonthlyPct: 0 },
    { min: 500000, max: 500000, fixedMaturityPct: 320, regularMonthlyPct: 0 },
  ],
  calculation_configuration: { monthlyRewardDefaultZero: true },
  effective_from: "2026-01-01T00:00:00Z",
  created_at: "2026-01-01T00:00:00Z",
};

const bvsfd5Version: PlanVersion = {
  id: "v-bvsfd5-1",
  plan_id: "p-bvsfd5",
  version_number: 1,
  fixed_percentage: 100,
  regular_percentage: 0,
  available_balance_percentage: 0,
  self_staking_percentage: 0,
  staking_tier_configuration: [
    { min: 1000, max: 50000, fixedMaturityPct: 400, regularMonthlyPct: 0 },
    { min: 100000, max: 100000, fixedMaturityPct: 425, regularMonthlyPct: 0 },
    { min: 200000, max: 200000, fixedMaturityPct: 450, regularMonthlyPct: 0 },
    { min: 500000, max: 500000, fixedMaturityPct: 500, regularMonthlyPct: 0 },
  ],
  calculation_configuration: { monthlyRewardDefaultZero: true },
  effective_from: "2026-01-01T00:00:00Z",
  created_at: "2026-01-01T00:00:00Z",
};

describe("Reward Calculation Engine", () => {
  it("calculates SWP 5,000 coins accurately (confirmed spec example)", () => {
    const res = calculateSWP(5000, 18, swpVersion, "2026-03-15");
    expect(res.availableBalanceCredit).toBe(7500);
    expect(res.selfStakingBalance).toBe(1500);
    expect(res.monthlyReward).toBe(416.67);
    expect(res.lastReward).toBe(0);
    expect(res.idClosingDate).toBe("2027-09-15");
    expect(res.stakingEndDate).toBe("2027-09-15");
  });

  it("calculates BVS 5 Years 75,000 coins accurately (confirmed spec example)", () => {
    const res = calculateBVS(75000, 60, bvs5Version, "2026-01-10");
    expect(res.fixedAllocation).toBe(37500);
    expect(res.regularAllocation).toBe(37500);
    expect(res.monthlyReward).toBe(1125);
    expect(res.lastReward).toBe(187500);
    expect(res.idClosingDate).toBe("2031-01-10");
    expect(res.stakingEndDate).toBe("2031-01-10");
  });

  it("calculates BVS 3 Years tiers accurately", () => {
    const res = calculateBVS(200000, 36, bvs3Version, "2026-06-01");
    expect(res.fixedAllocation).toBe(100000);
    expect(res.regularAllocation).toBe(100000);
    expect(res.monthlyReward).toBe(2600);
    expect(res.lastReward).toBe(310000); // 100000*210% + 100000
  });

  it("calculates BVS-FD 3 Years and 5 Years accurately", () => {
    const fd3 = calculateBVSFD(50000, 36, bvsfd3Version, "2026-01-01");
    expect(fd3.fixedAllocation).toBe(50000);
    expect(fd3.regularAllocation).toBe(0);
    expect(fd3.monthlyReward).toBe(0);
    expect(fd3.lastReward).toBe(125000); // 50000 * 250%

    const fd5 = calculateBVSFD(100000, 60, bvsfd5Version, "2026-01-01");
    expect(fd5.monthlyReward).toBe(0);
    expect(fd5.lastReward).toBe(425000); // 100000 * 425%
  });

  it("rejects unconfigured tier gaps instead of inventing interpolation", () => {
    expect(() =>
      calculateBVSFD(75000, 36, bvsfd3Version, "2026-01-01")
    ).toThrow(CalculationError);
  });

  it("rejects invalid or non-positive staking amounts", () => {
    expect(() => calculateSWP(0, 18, swpVersion, "2026-01-01")).toThrow(
      CalculationError
    );
    expect(() => calculateSWP(-100, 18, swpVersion, "2026-01-01")).toThrow(
      CalculationError
    );
  });

  it("preserves historical plan version calculations when a new version is created", () => {
    const v1Result = calculatePlanRewards({
      planCategory: "BVS",
      coinStaking: 75000,
      durationMonths: 60,
      version: bvs5Version,
      entryDate: "2026-01-10",
    });

    const bvs5Version2: PlanVersion = {
      ...bvs5Version,
      version_number: 2,
      staking_tier_configuration: [
        { min: 5000, max: 100000, fixedMaturityPct: 450, regularMonthlyPct: 3.5 },
      ],
    };

    const v2Result = calculatePlanRewards({
      planCategory: "BVS",
      coinStaking: 75000,
      durationMonths: 60,
      version: bvs5Version2,
      entryDate: "2026-01-10",
    });

    expect(v1Result.monthlyReward).toBe(1125);
    expect(v1Result.lastReward).toBe(187500);
    expect(v2Result.monthlyReward).toBe(1312.5);
    expect(v2Result.lastReward).toBe(206250);
  });

  it("handles month-end date clamping cleanly", () => {
    expect(calculateIDClosingDate("2026-01-31", 18)).toBe("2027-07-31");
    expect(calculatePlanEndDate("2024-02-29", 12)).toBe("2025-02-28");
  });
});
