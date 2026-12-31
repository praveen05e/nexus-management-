import Decimal from "decimal.js";
import type {
  PlanCategory,
  PlanVersion,
  StakingTier,
} from "@/types/database";

Decimal.set({ rounding: Decimal.ROUND_HALF_UP, precision: 28 });

export class CalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CalculationError";
  }
}

export interface RewardCalculationResult {
  planCategory: PlanCategory;
  planVersion: number;
  coinStaking: number;
  durationMonths: number;
  fixedAllocation: number;
  regularAllocation: number;
  availableBalanceCredit: number;
  selfStakingBalance: number;
  fixedMaturityPct: number;
  regularMonthlyPct: number;
  monthlyReward: number;
  lastReward: number;
  idClosingDate: string;
  stakingEndDate: string;
}

function round2(value: Decimal): number {
  return value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

function validateCoinAmount(amount: number): Decimal {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    throw new CalculationError("Please enter a valid staking amount.");
  }
  return new Decimal(amount);
}

export function findMatchingTier(
  amount: number,
  tiers: StakingTier[]
): StakingTier {
  if (!Array.isArray(tiers) || tiers.length === 0) {
    throw new CalculationError(
      "No staking volume tiers are configured for this plan."
    );
  }

  const matched = tiers.find(
    (tier) =>
      amount >= tier.min && (tier.max === null || amount <= tier.max)
  );

  if (!matched) {
    throw new CalculationError(
      `Staking amount (${amount.toLocaleString()}) is outside the configured tier ranges for this plan.`
    );
  }

  return matched;
}

/**
 * Adds calendar months to a YYYY-MM-DD date string safely in UTC,
 * clamping to the last day of the target month when needed.
 */
export function addMonthsToDateString(
  entryDate: string,
  months: number
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(entryDate);
  if (!match) {
    throw new CalculationError("Entry Date must be in YYYY-MM-DD format.");
  }
  if (!Number.isInteger(months) || months <= 0) {
    throw new CalculationError("Duration months must be a positive integer.");
  }

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1; // 0-indexed
  const day = Number(match[3]);

  const targetMonthTotal = year * 12 + monthIndex + months;
  const targetYear = Math.floor(targetMonthTotal / 12);
  const targetMonthIndex = targetMonthTotal % 12;

  const daysInTargetMonth = new Date(
    Date.UTC(targetYear, targetMonthIndex + 1, 0)
  ).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);

  const mm = String(targetMonthIndex + 1).padStart(2, "0");
  const dd = String(clampedDay).padStart(2, "0");
  return `${targetYear}-${mm}-${dd}`;
}

export function calculateIDClosingDate(
  entryDate: string,
  durationMonths: number
): string {
  return addMonthsToDateString(entryDate, durationMonths);
}

export function calculatePlanEndDate(
  entryDate: string,
  durationMonths: number
): string {
  return addMonthsToDateString(entryDate, durationMonths);
}

export function calculateSWP(
  coinStaking: number,
  durationMonths: number,
  version: Pick<
    PlanVersion,
    | "version_number"
    | "available_balance_percentage"
    | "self_staking_percentage"
  >,
  entryDate: string
): RewardCalculationResult {
  const amount = validateCoinAmount(coinStaking);
  const availablePct = new Decimal(version.available_balance_percentage).div(
    100
  );
  const selfPct = new Decimal(version.self_staking_percentage).div(100);

  const availableCredit = amount.mul(availablePct);
  const selfStaking = amount.mul(selfPct);
  const monthlyReward = availableCredit.div(durationMonths);

  const closingDate = calculateIDClosingDate(entryDate, durationMonths);
  const endDate = calculatePlanEndDate(entryDate, durationMonths);

  return {
    planCategory: "SWP",
    planVersion: version.version_number,
    coinStaking: round2(amount),
    durationMonths,
    fixedAllocation: 0,
    regularAllocation: 0,
    availableBalanceCredit: round2(availableCredit),
    selfStakingBalance: round2(selfStaking),
    fixedMaturityPct: 0,
    regularMonthlyPct: 0,
    monthlyReward: round2(monthlyReward),
    lastReward: 0,
    idClosingDate: closingDate,
    stakingEndDate: endDate,
  };
}

export function calculateBVS(
  coinStaking: number,
  durationMonths: number,
  version: Pick<
    PlanVersion,
    | "version_number"
    | "fixed_percentage"
    | "regular_percentage"
    | "staking_tier_configuration"
  >,
  entryDate: string
): RewardCalculationResult {
  const amount = validateCoinAmount(coinStaking);
  const tier = findMatchingTier(
    amount.toNumber(),
    version.staking_tier_configuration
  );

  const fixedRatio = new Decimal(version.fixed_percentage).div(100);
  const regularRatio = new Decimal(version.regular_percentage).div(100);

  const fixedAllocation = amount.mul(fixedRatio);
  const regularAllocation = amount.mul(regularRatio);

  const monthlyReward = regularAllocation.mul(
    new Decimal(tier.regularMonthlyPct).div(100)
  );
  const fixedMaturity = fixedAllocation.mul(
    new Decimal(tier.fixedMaturityPct).div(100)
  );
  const lastReward = fixedMaturity.plus(regularAllocation);

  const closingDate = calculateIDClosingDate(entryDate, durationMonths);
  const endDate = calculatePlanEndDate(entryDate, durationMonths);

  return {
    planCategory: "BVS",
    planVersion: version.version_number,
    coinStaking: round2(amount),
    durationMonths,
    fixedAllocation: round2(fixedAllocation),
    regularAllocation: round2(regularAllocation),
    availableBalanceCredit: 0,
    selfStakingBalance: 0,
    fixedMaturityPct: tier.fixedMaturityPct,
    regularMonthlyPct: tier.regularMonthlyPct,
    monthlyReward: round2(monthlyReward),
    lastReward: round2(lastReward),
    idClosingDate: closingDate,
    stakingEndDate: endDate,
  };
}

export function calculateBVSFD(
  coinStaking: number,
  durationMonths: number,
  version: Pick<
    PlanVersion,
    "version_number" | "fixed_percentage" | "staking_tier_configuration"
  >,
  entryDate: string
): RewardCalculationResult {
  const amount = validateCoinAmount(coinStaking);
  const tier = findMatchingTier(
    amount.toNumber(),
    version.staking_tier_configuration
  );

  const fixedRatio = new Decimal(version.fixed_percentage).div(100);
  const fixedAllocation = amount.mul(fixedRatio);

  const monthlyReward =
    tier.regularMonthlyPct > 0
      ? fixedAllocation.mul(new Decimal(tier.regularMonthlyPct).div(100))
      : new Decimal(0);

  const lastReward = fixedAllocation.mul(
    new Decimal(tier.fixedMaturityPct).div(100)
  );

  const closingDate = calculateIDClosingDate(entryDate, durationMonths);
  const endDate = calculatePlanEndDate(entryDate, durationMonths);

  return {
    planCategory: "BVS-FD",
    planVersion: version.version_number,
    coinStaking: round2(amount),
    durationMonths,
    fixedAllocation: round2(fixedAllocation),
    regularAllocation: 0,
    availableBalanceCredit: 0,
    selfStakingBalance: 0,
    fixedMaturityPct: tier.fixedMaturityPct,
    regularMonthlyPct: tier.regularMonthlyPct,
    monthlyReward: round2(monthlyReward),
    lastReward: round2(lastReward),
    idClosingDate: closingDate,
    stakingEndDate: endDate,
  };
}

export function calculateMonthlyReward(
  planCategory: PlanCategory,
  coinStaking: number,
  durationMonths: number,
  version: PlanVersion,
  entryDate: string
): number {
  return calculatePlanRewards({
    planCategory,
    coinStaking,
    durationMonths,
    version,
    entryDate,
  }).monthlyReward;
}

export function calculateLastReward(
  planCategory: PlanCategory,
  coinStaking: number,
  durationMonths: number,
  version: PlanVersion,
  entryDate: string
): number {
  return calculatePlanRewards({
    planCategory,
    coinStaking,
    durationMonths,
    version,
    entryDate,
  }).lastReward;
}

export function calculatePlanRewards(params: {
  planCategory: PlanCategory;
  coinStaking: number;
  durationMonths: number;
  version: PlanVersion;
  entryDate: string;
}): RewardCalculationResult {
  const { planCategory, coinStaking, durationMonths, version, entryDate } =
    params;

  switch (planCategory) {
    case "SWP":
      return calculateSWP(coinStaking, durationMonths, version, entryDate);
    case "BVS":
      return calculateBVS(coinStaking, durationMonths, version, entryDate);
    case "BVS-FD":
      return calculateBVSFD(coinStaking, durationMonths, version, entryDate);
    default:
      throw new CalculationError(`Unsupported plan category: ${planCategory}`);
  }
}
