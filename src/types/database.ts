export type UserRole = "ADMIN" | "LEADER";

export type LeaderStatus = "active" | "inactive";

export type GoogleConnectionStatus =
  | "connected"
  | "disconnected"
  | "expired"
  | "revoked";

export type PlanCategory = "SWP" | "BVS" | "BVS-FD";

export type PlanStatus = "active" | "inactive" | "archived";

export interface StakingTier {
  min: number;
  max: number | null;
  fixedMaturityPct: number;
  regularMonthlyPct: number;
}

export interface CalculationConfiguration {
  creditsPerMonth?: number;
  lastRewardAlwaysZero?: boolean;
  includesRegularPrincipalInLastReward?: boolean;
  monthlyRewardDefaultZero?: boolean;
  rounding?: "ROUND_HALF_UP";
  decimals?: number;
}

export interface AdminUser {
  id: string;
  username: string;
  password_hash: string;
  failed_login_attempts: number;
  locked_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface Leader {
  id: string;
  leader_code: string;
  leader_name: string;
  username: string;
  mobile: string;
  pin_hash: string;
  email: string;
  status: LeaderStatus;
  failed_login_attempts: number;
  locked_until: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface GoogleConnection {
  id: string;
  leader_id: string;
  google_account_email: string | null;
  encrypted_refresh_token: string | null;
  spreadsheet_id: string | null;
  spreadsheet_url: string | null;
  connection_status: GoogleConnectionStatus;
  connected_at: string | null;
  last_verified_at: string | null;
  updated_at: string;
}

export interface Plan {
  id: string;
  plan_name: string;
  plan_category: PlanCategory;
  duration_months: number;
  status: PlanStatus;
  current_version: number;
  created_at: string;
  updated_at: string;
}

export interface PlanVersion {
  id: string;
  plan_id: string;
  version_number: number;
  fixed_percentage: number;
  regular_percentage: number;
  available_balance_percentage: number;
  self_staking_percentage: number;
  staking_tier_configuration: StakingTier[];
  calculation_configuration: CalculationConfiguration;
  effective_from: string;
  created_at: string;
}

export interface PlanWithCurrentVersion extends Plan {
  current_version_data: PlanVersion | null;
}

export interface SessionPayload {
  sub: string;
  role: UserRole;
  username: string;
  displayName: string;
}
