import { NextResponse } from "next/server";
import { requireActiveLeader } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET() {
  const leader = await requireActiveLeader();
  if (!leader) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  const { data: plans, error } = await supabase
    .from("plans")
    .select(
      `
      *,
      plan_versions (*)
    `
    )
    .eq("status", "active")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Failed to load available plans." },
      { status: 500 }
    );
  }

  const formatted = (plans ?? []).map((plan) => {
    const versions = plan.plan_versions ?? [];
    const currentVersionData =
      versions.find(
        (v: { version_number: number }) =>
          v.version_number === plan.current_version
      ) ?? null;
    return {
      id: plan.id,
      plan_name: plan.plan_name,
      plan_category: plan.plan_category,
      duration_months: plan.duration_months,
      status: plan.status,
      current_version: plan.current_version,
      current_version_data: currentVersionData,
    };
  });

  return NextResponse.json({ plans: formatted });
}
