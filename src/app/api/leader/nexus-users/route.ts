import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveLeader } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import {
  CalculationError,
  calculatePlanRewards,
} from "@/lib/calculations";
import { appendNexusUserToLeaderSheet } from "@/lib/google/sheets";
import { GoogleConnectionError } from "@/lib/google/oauth";
import { recordAuditLog } from "@/lib/audit";
import type { PlanCategory, PlanVersion } from "@/types/database";

const submitNexusUserSchema = z.object({
  idempotencyKey: z.string().min(8, "Missing submission idempotency key."),
  name: z.string().trim().min(2, "Name is required."),
  nexusUsername: z.string().trim().min(2, "Nexus Username is required."),
  nexusPassword: z.string().min(1, "Nexus Password is required."),
  email: z.string().trim().email("Valid email address is required."),
  emailPassword: z.string().min(1, "Email Password is required."),
  entryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Entry Date must be YYYY-MM-DD."),
  coinStaking: z.number().positive("Please enter a valid staking amount."),
  planId: z.string().uuid("Invalid plan selection."),
  sponsorName: z.string().trim().min(2, "Sponsor Name is required."),
});

function formatDurationLabel(months: number): string {
  if (months === 18) return "18 Months";
  if (months % 12 === 0) {
    const years = months / 12;
    return `${years} ${years === 1 ? "Year" : "Years"}`;
  }
  return `${months} Months`;
}

export async function POST(request: NextRequest) {
  const leader = await requireActiveLeader();
  if (!leader) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = submitNexusUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid form data." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const supabase = getSupabaseAdmin();

  // 1. Check idempotency to prevent duplicate Google Sheet rows
  const { data: existingIdem } = await supabase
    .from("submission_idempotency")
    .select("*")
    .eq("leader_id", leader.sub)
    .eq("idempotency_key", data.idempotencyKey)
    .maybeSingle();

  if (existingIdem?.status === "completed") {
    return NextResponse.json(
      { error: "This registration has already been submitted." },
      { status: 409 }
    );
  }
  if (existingIdem?.status === "processing") {
    return NextResponse.json(
      { error: "Submission is already in progress. Please wait." },
      { status: 409 }
    );
  }

  await supabase.from("submission_idempotency").upsert(
    {
      leader_id: leader.sub,
      idempotency_key: data.idempotencyKey,
      status: "processing",
    },
    { onConflict: "leader_id,idempotency_key" }
  );

  try {
    // 2. Load active plan & current immutable version
    const { data: plan, error: planErr } = await supabase
      .from("plans")
      .select("*")
      .eq("id", data.planId)
      .eq("status", "active")
      .maybeSingle();

    if (planErr || !plan) {
      throw new CalculationError("The selected plan is currently unavailable.");
    }

    const { data: version, error: versionErr } = await supabase
      .from("plan_versions")
      .select("*")
      .eq("plan_id", plan.id)
      .eq("version_number", plan.current_version)
      .single();

    if (versionErr || !version) {
      throw new CalculationError("The selected plan configuration is missing.");
    }

    // 3. Calculate rewards & dates on the backend (never trust client calculations)
    const calc = calculatePlanRewards({
      planCategory: plan.plan_category as PlanCategory,
      coinStaking: data.coinStaking,
      durationMonths: plan.duration_months,
      version: version as PlanVersion,
      entryDate: data.entryDate,
    });

    const appliedPercentages =
      calc.planCategory === "SWP"
        ? `Avail ${version.available_balance_percentage}% / Self ${version.self_staking_percentage}%`
        : calc.planCategory === "BVS"
          ? `Fixed ${calc.fixedMaturityPct}% / Reg ${calc.regularMonthlyPct}%`
          : `Fixed ${calc.fixedMaturityPct}%`;

    // 4. Write directly to the Leader's Google Spreadsheet
    const sheetResult = await appendNexusUserToLeaderSheet(leader.sub, {
      name: data.name,
      nexusUsername: data.nexusUsername,
      nexusPassword: data.nexusPassword,
      email: data.email,
      emailPassword: data.emailPassword,
      entryDate: data.entryDate,
      coinStaking: calc.coinStaking,
      planName: plan.plan_name,
      durationLabel: formatDurationLabel(plan.duration_months),
      monthlyReward: calc.monthlyReward,
      lastReward: calc.lastReward,
      sponsorName: data.sponsorName,
      idClosingDate: calc.idClosingDate,
      stakingEndDate: calc.stakingEndDate,
      planVersion: calc.planVersion,
      appliedPercentages,
    });

    // 5. Mark idempotency completed (never store passwords in response_payload or audit_logs)
    const safeSummary = {
      sNo: sheetResult.sNo,
      planName: plan.plan_name,
      planVersion: calc.planVersion,
      coinStaking: calc.coinStaking,
      monthlyReward: calc.monthlyReward,
      lastReward: calc.lastReward,
      idClosingDate: calc.idClosingDate,
      stakingEndDate: calc.stakingEndDate,
    };

    await supabase
      .from("submission_idempotency")
      .update({
        status: "completed",
        response_payload: safeSummary,
      })
      .eq("leader_id", leader.sub)
      .eq("idempotency_key", data.idempotencyKey);

    await recordAuditLog({
      actorId: leader.sub,
      actorRole: "LEADER",
      action: "NEXUS_USER_REGISTERED_TO_SHEET",
      targetType: "google_sheets",
      targetId: String(sheetResult.sNo),
      details: safeSummary,
    });

    return NextResponse.json({
      success: true,
      message: "New Nexus user registered successfully.",
      summary: safeSummary,
    });
  } catch (err) {
    await supabase
      .from("submission_idempotency")
      .update({ status: "failed" })
      .eq("leader_id", leader.sub)
      .eq("idempotency_key", data.idempotencyKey);

    if (err instanceof CalculationError || err instanceof GoogleConnectionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }

    return NextResponse.json(
      {
        error:
          "Failed to write record to Google Sheets. Please try again safely.",
      },
      { status: 500 }
    );
  }
}
