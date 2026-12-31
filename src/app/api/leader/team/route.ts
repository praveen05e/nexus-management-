import { NextResponse } from "next/server";
import { requireActiveLeader } from "@/lib/auth/session";
import { GoogleConnectionError } from "@/lib/google/oauth";
import { readLeaderTeamRecords } from "@/lib/google/sheets";

export async function GET() {
  const leader = await requireActiveLeader();
  if (!leader) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const records = await readLeaderTeamRecords(leader.sub);
    return NextResponse.json({ records });
  } catch (err) {
    if (err instanceof GoogleConnectionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Unable to load team records from your Google Spreadsheet." },
      { status: 500 }
    );
  }
}
