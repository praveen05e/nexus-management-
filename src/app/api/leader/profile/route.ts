import { NextResponse } from "next/server";
import { requireActiveLeader } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { readLeaderPlanCounts } from "@/lib/google/sheets";

export async function GET() {
  const leader = await requireActiveLeader();
  if (!leader) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("leaders")
    .select(
      `
      id,
      leader_code,
      leader_name,
      username,
      mobile,
      email,
      status,
      created_at,
      google_connections (
        google_account_email,
        spreadsheet_id,
        spreadsheet_url,
        connection_status,
        connected_at,
        last_verified_at
      )
    `
    )
    .eq("id", leader.sub)
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Failed to load Leader profile." },
      { status: 500 }
    );
  }

  const conn = Array.isArray(data.google_connections)
    ? data.google_connections[0] ?? null
    : data.google_connections ?? null;

  let totalUsers: number | null = null;
  if (conn?.connection_status === "connected" && conn?.spreadsheet_id) {
    try {
      const counts = await readLeaderPlanCounts(leader.sub);
      totalUsers = counts.total;
    } catch {
      totalUsers = null;
    }
  }

  return NextResponse.json({
    profile: {
      id: data.id,
      leader_code: data.leader_code,
      leader_name: data.leader_name,
      username: data.username,
      mobile: data.mobile,
      email: data.email,
      status: data.status,
      created_at: data.created_at,
      google_connection: conn,
      total_users: totalUsers,
    },
  });
}
