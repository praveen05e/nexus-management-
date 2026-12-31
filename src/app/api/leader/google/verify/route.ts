import { NextResponse } from "next/server";
import { requireActiveLeader } from "@/lib/auth/session";
import {
  getAuthorizedGoogleClientForLeader,
  GoogleConnectionError,
} from "@/lib/google/oauth";
import { verifySpreadsheetAccess } from "@/lib/google/sheets";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function POST() {
  const leader = await requireActiveLeader();
  if (!leader) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const { client, connection } = await getAuthorizedGoogleClientForLeader(
      leader.sub
    );

    if (!connection.spreadsheet_id) {
      return NextResponse.json(
        {
          connected: false,
          error:
            "Your assigned spreadsheet could not be accessed. Please reconnect Google.",
        },
        { status: 400 }
      );
    }

    const access = await verifySpreadsheetAccess(
      client,
      connection.spreadsheet_id
    );
    if (!access.accessible) {
      return NextResponse.json(
        {
          connected: false,
          error:
            "Your assigned spreadsheet could not be accessed. Please reconnect Google.",
        },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    await supabase
      .from("google_connections")
      .update({
        last_verified_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("leader_id", leader.sub);

    return NextResponse.json({
      connected: true,
      spreadsheetUrl: access.spreadsheetUrl ?? connection.spreadsheet_url,
    });
  } catch (err) {
    if (err instanceof GoogleConnectionError) {
      return NextResponse.json(
        { connected: false, error: err.message },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        connected: false,
        error: "Unable to verify Google connection right now.",
      },
      { status: 500 }
    );
  }
}
