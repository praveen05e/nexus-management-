import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { readLeaderPlanCounts } from "@/lib/google/sheets";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  const { data: leaders, error } = await supabase
    .from("leaders")
    .select(
      `
      id,
      status,
      google_connections (
        connection_status,
        spreadsheet_id
      )
    `
    )
    .is("deleted_at", null);

  if (error) {
    return NextResponse.json(
      { error: "Failed to load dashboard statistics." },
      { status: 500 }
    );
  }

  const totalLeaders = leaders?.length ?? 0;
  const activeLeaders =
    leaders?.filter((l) => l.status === "active").length ?? 0;
  const inactiveLeaders = totalLeaders - activeLeaders;

  const connectedLeaderIds: string[] = [];
  let disconnectedSheets = 0;

  for (const leader of leaders ?? []) {
    const conn = Array.isArray(leader.google_connections)
      ? leader.google_connections[0]
      : leader.google_connections;
    if (conn?.connection_status === "connected" && conn?.spreadsheet_id) {
      connectedLeaderIds.push(leader.id);
    } else {
      disconnectedSheets += 1;
    }
  }

  let swpCount = 0;
  let bvsCount = 0;
  let bvsFdCount = 0;
  let syncedSheets = 0;
  let failedSheets = 0;

  const results = await Promise.allSettled(
    connectedLeaderIds.map((id) => readLeaderPlanCounts(id))
  );

  for (const result of results) {
    if (result.status === "fulfilled") {
      swpCount += result.value.swp;
      bvsCount += result.value.bvs;
      bvsFdCount += result.value.bvsFd;
      syncedSheets += 1;
    } else {
      failedSheets += 1;
    }
  }

  return NextResponse.json({
    leaders: {
      total: totalLeaders,
      active: activeLeaders,
      inactive: inactiveLeaders,
    },
    plans: {
      swp: swpCount,
      bvs: bvsCount,
      bvsFd: bvsFdCount,
      totalUsers: swpCount + bvsCount + bvsFdCount,
    },
    sync: {
      syncedSheets,
      disconnectedSheets,
      failedSheets,
      syncedAt: new Date().toISOString(),
    },
  });
}
