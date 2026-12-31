import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/audit";

const tierSchema = z.object({
  min: z.number().nonnegative(),
  max: z.number().positive().nullable(),
  fixedMaturityPct: z.number().nonnegative(),
  regularMonthlyPct: z.number().nonnegative(),
});

const createPlanSchema = z.object({
  planName: z.string().trim().min(2, "Plan name is required."),
  planCategory: z.enum(["SWP", "BVS", "BVS-FD"]),
  durationMonths: z.number().int().positive(),
  fixedPercentage: z.number().min(0).max(100).default(0),
  regularPercentage: z.number().min(0).max(100).default(0),
  availableBalancePercentage: z.number().min(0).default(0),
  selfStakingPercentage: z.number().min(0).default(0),
  stakingTierConfiguration: z.array(tierSchema).min(1),
});

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  const { data: plans, error } = await supabase
    .from("plans")
    .select(
      `
      *,
      plan_versions (
        *
      )
    `
    )
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Failed to load plans." },
      { status: 500 }
    );
  }

  const formatted = (plans ?? []).map((plan) => {
    const versions = [...(plan.plan_versions ?? [])].sort(
      (a, b) => b.version_number - a.version_number
    );
    const currentVersionData =
      versions.find((v) => v.version_number === plan.current_version) ??
      versions[0] ??
      null;

    return {
      ...plan,
      current_version_data: currentVersionData,
      versions,
    };
  });

  return NextResponse.json({ plans: formatted });
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createPlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid plan payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const supabase = getSupabaseAdmin();

    const { data: plan, error: planError } = await supabase
      .from("plans")
      .insert({
        plan_name: d.planName,
        plan_category: d.planCategory,
        duration_months: d.durationMonths,
        status: "active",
        current_version: 1,
      })
      .select("*")
      .single();

    if (planError || !plan) {
      return NextResponse.json(
        {
          error:
            "Failed to create plan. A non-archived plan with this category and duration may already exist.",
        },
        { status: 400 }
      );
    }

    const { data: version, error: versionError } = await supabase
      .from("plan_versions")
      .insert({
        plan_id: plan.id,
        version_number: 1,
        fixed_percentage: d.fixedPercentage,
        regular_percentage: d.regularPercentage,
        available_balance_percentage: d.availableBalancePercentage,
        self_staking_percentage: d.selfStakingPercentage,
        staking_tier_configuration: d.stakingTierConfiguration,
        calculation_configuration: {
          rounding: "ROUND_HALF_UP",
          decimals: 2,
          lastRewardAlwaysZero: d.planCategory === "SWP",
          includesRegularPrincipalInLastReward: d.planCategory === "BVS",
          monthlyRewardDefaultZero: d.planCategory === "BVS-FD",
        },
      })
      .select("*")
      .single();

    if (versionError) {
      return NextResponse.json(
        { error: "Plan created, but failed to create initial version." },
        { status: 500 }
      );
    }

    await recordAuditLog({
      actorId: admin.sub,
      actorRole: "ADMIN",
      action: "PLAN_CREATED",
      targetType: "plans",
      targetId: plan.id,
      details: { plan_name: plan.plan_name, version: 1 },
    });

    return NextResponse.json(
      { plan: { ...plan, current_version_data: version, versions: [version] } },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to create plan." },
      { status: 500 }
    );
  }
}
