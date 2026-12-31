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

const updatePlanSchema = z.object({
  planName: z.string().trim().min(2).optional(),
  durationMonths: z.number().int().positive().optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
  createNewVersion: z.boolean().optional(),
  fixedPercentage: z.number().min(0).max(100).optional(),
  regularPercentage: z.number().min(0).max(100).optional(),
  availableBalancePercentage: z.number().min(0).optional(),
  selfStakingPercentage: z.number().min(0).optional(),
  stakingTierConfiguration: z.array(tierSchema).min(1).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const parsed = updatePlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid plan update." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: plan, error: fetchError } = await supabase
    .from("plans")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError || !plan) {
    return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  }

  const { data: currentVersion } = await supabase
    .from("plan_versions")
    .select("*")
    .eq("plan_id", id)
    .eq("version_number", plan.current_version)
    .single();

  const d = parsed.data;
  const hasFormulaChange =
    d.createNewVersion ||
    d.fixedPercentage !== undefined ||
    d.regularPercentage !== undefined ||
    d.availableBalancePercentage !== undefined ||
    d.selfStakingPercentage !== undefined ||
    d.stakingTierConfiguration !== undefined;

  let nextVersionNumber = plan.current_version;

  if (hasFormulaChange && currentVersion) {
    nextVersionNumber = plan.current_version + 1;
    const { error: versionInsertErr } = await supabase
      .from("plan_versions")
      .insert({
        plan_id: id,
        version_number: nextVersionNumber,
        fixed_percentage:
          d.fixedPercentage ?? currentVersion.fixed_percentage,
        regular_percentage:
          d.regularPercentage ?? currentVersion.regular_percentage,
        available_balance_percentage:
          d.availableBalancePercentage ??
          currentVersion.available_balance_percentage,
        self_staking_percentage:
          d.selfStakingPercentage ?? currentVersion.self_staking_percentage,
        staking_tier_configuration:
          d.stakingTierConfiguration ??
          currentVersion.staking_tier_configuration,
        calculation_configuration: currentVersion.calculation_configuration,
      });

    if (versionInsertErr) {
      return NextResponse.json(
        { error: "Failed to create immutable plan version." },
        { status: 500 }
      );
    }
  }

  const { data: updatedPlan, error: updateErr } = await supabase
    .from("plans")
    .update({
      plan_name: d.planName ?? plan.plan_name,
      duration_months: d.durationMonths ?? plan.duration_months,
      status: d.status ?? plan.status,
      current_version: nextVersionNumber,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (updateErr) {
    return NextResponse.json(
      { error: "Failed to update plan." },
      { status: 500 }
    );
  }

  await recordAuditLog({
    actorId: admin.sub,
    actorRole: "ADMIN",
    action: hasFormulaChange ? "PLAN_NEW_VERSION_CREATED" : "PLAN_UPDATED",
    targetType: "plans",
    targetId: id,
    details: {
      previousVersion: plan.current_version,
      currentVersion: nextVersionNumber,
      status: updatedPlan.status,
    },
  });

  return NextResponse.json({ plan: updatedPlan });
}

/**
 * Archives a plan instead of physically deleting it so historical versions remain intact.
 */
export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = getSupabaseAdmin();

  const { error } = await supabase
    .from("plans")
    .update({ status: "archived", updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    return NextResponse.json(
      { error: "Failed to archive plan." },
      { status: 500 }
    );
  }

  await recordAuditLog({
    actorId: admin.sub,
    actorRole: "ADMIN",
    action: "PLAN_ARCHIVED",
    targetType: "plans",
    targetId: id,
  });

  return NextResponse.json({ success: true });
}
