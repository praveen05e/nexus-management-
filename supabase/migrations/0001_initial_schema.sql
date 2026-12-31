-- ============================================================================
-- NEXUS ID & TEAM MANAGEMENT SYSTEM - INITIAL DATABASE SCHEMA
-- ============================================================================
-- Note: Nexus user records are stored directly in each Leader's private
-- Google Spreadsheet. Supabase stores Admin/Leader accounts, plan versions,
-- Google OAuth connection metadata, idempotency keys, and audit logs.

create extension if not exists "pgcrypto";

-- Sequence for human-readable Leader IDs (e.g., LDR-0001)
create sequence if not exists leader_code_seq start with 1 increment by 1;

-- 1. Admin Users
create table if not exists admin_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  failed_login_attempts integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Leaders
create table if not exists leaders (
  id uuid primary key default gen_random_uuid(),
  leader_code text not null unique default ('LDR-' || lpad(nextval('leader_code_seq')::text, 4, '0')),
  leader_name text not null,
  username text not null unique,
  mobile text not null,
  pin_hash text not null,
  email text not null,
  status text not null default 'active' check (status in ('active', 'inactive')),
  failed_login_attempts integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_leaders_username on leaders(username);
create index if not exists idx_leaders_status on leaders(status) where deleted_at is null;

-- 3. Google Connections (1:1 per Leader)
create table if not exists google_connections (
  id uuid primary key default gen_random_uuid(),
  leader_id uuid not null unique references leaders(id) on delete cascade,
  google_account_email text,
  encrypted_refresh_token text,
  spreadsheet_id text,
  spreadsheet_url text,
  connection_status text not null default 'disconnected'
    check (connection_status in ('connected', 'disconnected', 'expired', 'revoked')),
  connected_at timestamptz,
  last_verified_at timestamptz,
  updated_at timestamptz not null default now()
);

-- 4. Plans
create table if not exists plans (
  id uuid primary key default gen_random_uuid(),
  plan_name text not null,
  plan_category text not null check (plan_category in ('SWP', 'BVS', 'BVS-FD')),
  duration_months integer not null check (duration_months > 0),
  status text not null default 'active' check (status in ('active', 'inactive', 'archived')),
  current_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_plans_unique_active_name
  on plans(plan_category, duration_months)
  where status != 'archived';

-- 5. Immutable Plan Versions
create table if not exists plan_versions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references plans(id) on delete restrict,
  version_number integer not null,
  fixed_percentage numeric(8,4) not null default 0,
  regular_percentage numeric(8,4) not null default 0,
  available_balance_percentage numeric(8,4) not null default 0,
  self_staking_percentage numeric(8,4) not null default 0,
  staking_tier_configuration jsonb not null default '[]'::jsonb,
  calculation_configuration jsonb not null default '{}'::jsonb,
  effective_from timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (plan_id, version_number)
);

-- 6. Submission Idempotency (prevents duplicate Google Sheet rows)
create table if not exists submission_idempotency (
  id uuid primary key default gen_random_uuid(),
  leader_id uuid not null references leaders(id) on delete cascade,
  idempotency_key text not null,
  status text not null default 'processing' check (status in ('processing', 'completed', 'failed')),
  response_payload jsonb,
  created_at timestamptz not null default now(),
  unique (leader_id, idempotency_key)
);

-- 7. Audit Logs (never store passwords, PINs, or OAuth tokens here)
create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id text not null,
  actor_role text not null check (actor_role in ('ADMIN', 'LEADER', 'SYSTEM')),
  action text not null,
  target_type text not null,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created_at on audit_logs(created_at desc);

-- ============================================================================
-- SEED DEFAULT PLANS (SWP, BVS 3Y, BVS 5Y, BVS-FD 3Y, BVS-FD 5Y)
-- ============================================================================
do $$
declare
  v_swp_id uuid;
  v_bvs3_id uuid;
  v_bvs5_id uuid;
  v_bvsfd3_id uuid;
  v_bvsfd5_id uuid;
begin
  -- 1. SWP Regular (18 Months)
  if not exists (select 1 from plans where plan_category = 'SWP' and duration_months = 18) then
    insert into plans (plan_name, plan_category, duration_months, status, current_version)
    values ('SWP Regular', 'SWP', 18, 'active', 1)
    returning id into v_swp_id;

    insert into plan_versions (
      plan_id, version_number,
      fixed_percentage, regular_percentage,
      available_balance_percentage, self_staking_percentage,
      staking_tier_configuration, calculation_configuration
    ) values (
      v_swp_id, 1,
      0, 0,
      150, 30,
      '[{"min": 1, "max": null, "fixedMaturityPct": 0, "regularMonthlyPct": 0}]'::jsonb,
      '{"creditsPerMonth": 3, "lastRewardAlwaysZero": true, "rounding": "ROUND_HALF_UP", "decimals": 2}'::jsonb
    );
  end if;

  -- 2. BVS - 3 Years (36 Months)
  if not exists (select 1 from plans where plan_category = 'BVS' and duration_months = 36) then
    insert into plans (plan_name, plan_category, duration_months, status, current_version)
    values ('BVS - 3 Years', 'BVS', 36, 'active', 1)
    returning id into v_bvs3_id;

    insert into plan_versions (
      plan_id, version_number,
      fixed_percentage, regular_percentage,
      available_balance_percentage, self_staking_percentage,
      staking_tier_configuration, calculation_configuration
    ) values (
      v_bvs3_id, 1,
      50, 50,
      0, 0,
      '[
        {"min": 5000, "max": 50000, "fixedMaturityPct": 200, "regularMonthlyPct": 2.4},
        {"min": 50001, "max": 100000, "fixedMaturityPct": 200, "regularMonthlyPct": 2.4},
        {"min": 200000, "max": 200000, "fixedMaturityPct": 210, "regularMonthlyPct": 2.6},
        {"min": 500000, "max": 500000, "fixedMaturityPct": 230, "regularMonthlyPct": 2.8}
      ]'::jsonb,
      '{"includesRegularPrincipalInLastReward": true, "rounding": "ROUND_HALF_UP", "decimals": 2}'::jsonb
    );
  end if;

  -- 3. BVS - 5 Years (60 Months)
  if not exists (select 1 from plans where plan_category = 'BVS' and duration_months = 60) then
    insert into plans (plan_name, plan_category, duration_months, status, current_version)
    values ('BVS - 5 Years', 'BVS', 60, 'active', 1)
    returning id into v_bvs5_id;

    insert into plan_versions (
      plan_id, version_number,
      fixed_percentage, regular_percentage,
      available_balance_percentage, self_staking_percentage,
      staking_tier_configuration, calculation_configuration
    ) values (
      v_bvs5_id, 1,
      50, 50,
      0, 0,
      '[
        {"min": 5000, "max": 50000, "fixedMaturityPct": 400, "regularMonthlyPct": 3},
        {"min": 50001, "max": 100000, "fixedMaturityPct": 400, "regularMonthlyPct": 3},
        {"min": 200000, "max": 200000, "fixedMaturityPct": 425, "regularMonthlyPct": 3.25},
        {"min": 500000, "max": 500000, "fixedMaturityPct": 450, "regularMonthlyPct": 3.5}
      ]'::jsonb,
      '{"includesRegularPrincipalInLastReward": true, "rounding": "ROUND_HALF_UP", "decimals": 2}'::jsonb
    );
  end if;

  -- 4. BVS-FD - 3 Years (36 Months)
  if not exists (select 1 from plans where plan_category = 'BVS-FD' and duration_months = 36) then
    insert into plans (plan_name, plan_category, duration_months, status, current_version)
    values ('BVS-FD - 3 Years', 'BVS-FD', 36, 'active', 1)
    returning id into v_bvsfd3_id;

    insert into plan_versions (
      plan_id, version_number,
      fixed_percentage, regular_percentage,
      available_balance_percentage, self_staking_percentage,
      staking_tier_configuration, calculation_configuration
    ) values (
      v_bvsfd3_id, 1,
      100, 0,
      0, 0,
      '[
        {"min": 5000, "max": 50000, "fixedMaturityPct": 250, "regularMonthlyPct": 0},
        {"min": 100000, "max": 100000, "fixedMaturityPct": 265, "regularMonthlyPct": 0},
        {"min": 200000, "max": 200000, "fixedMaturityPct": 280, "regularMonthlyPct": 0},
        {"min": 500000, "max": 500000, "fixedMaturityPct": 320, "regularMonthlyPct": 0}
      ]'::jsonb,
      '{"monthlyRewardDefaultZero": true, "rounding": "ROUND_HALF_UP", "decimals": 2}'::jsonb
    );
  end if;

  -- 5. BVS-FD - 5 Years (60 Months)
  if not exists (select 1 from plans where plan_category = 'BVS-FD' and duration_months = 60) then
    insert into plans (plan_name, plan_category, duration_months, status, current_version)
    values ('BVS-FD - 5 Years', 'BVS-FD', 60, 'active', 1)
    returning id into v_bvsfd5_id;

    insert into plan_versions (
      plan_id, version_number,
      fixed_percentage, regular_percentage,
      available_balance_percentage, self_staking_percentage,
      staking_tier_configuration, calculation_configuration
    ) values (
      v_bvsfd5_id, 1,
      100, 0,
      0, 0,
      '[
        {"min": 1000, "max": 50000, "fixedMaturityPct": 400, "regularMonthlyPct": 0},
        {"min": 100000, "max": 100000, "fixedMaturityPct": 425, "regularMonthlyPct": 0},
        {"min": 200000, "max": 200000, "fixedMaturityPct": 450, "regularMonthlyPct": 0},
        {"min": 500000, "max": 500000, "fixedMaturityPct": 500, "regularMonthlyPct": 0}
      ]'::jsonb,
      '{"monthlyRewardDefaultZero": true, "rounding": "ROUND_HALF_UP", "decimals": 2}'::jsonb
    );
  end if;
end $$;
