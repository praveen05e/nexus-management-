import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { requireActiveLeader } from "@/lib/auth/session";
import {
  createOAuth2Client,
  verifyGoogleOAuthState,
} from "@/lib/google/oauth";
import {
  createLeaderSpreadsheet,
  verifySpreadsheetAccess,
} from "@/lib/google/sheets";
import { encryptToken } from "@/lib/security/crypto";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getAppUrl } from "@/lib/env";
import { recordAuditLog } from "@/lib/audit";

export async function GET(request: NextRequest) {
  const appUrl = getAppUrl();
  const leader = await requireActiveLeader();
  if (!leader) {
    return NextResponse.redirect(`${appUrl}/login`);
  }

  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get("code");
  const stateParam = searchParams.get("state");
  const oauthError = searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(
      `${appUrl}/leader/google-connection?error=access_denied`
    );
  }

  if (!code || !stateParam) {
    return NextResponse.redirect(
      `${appUrl}/leader/google-connection?error=missing_code`
    );
  }

  const verifiedState = await verifyGoogleOAuthState(stateParam);
  if (!verifiedState || verifiedState.leaderId !== leader.sub) {
    return NextResponse.redirect(
      `${appUrl}/leader/google-connection?error=invalid_state`
    );
  }

  try {
    const oauthClient = createOAuth2Client();
    const { tokens } = await oauthClient.getToken(code);
    oauthClient.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: "v2", auth: oauthClient });
    const userInfo = await oauth2.userinfo.get();
    const googleEmail = userInfo.data.email ?? null;

    const supabase = getSupabaseAdmin();
    const { data: existingConn } = await supabase
      .from("google_connections")
      .select("*")
      .eq("leader_id", leader.sub)
      .maybeSingle();

    const encryptedRefresh = tokens.refresh_token
      ? encryptToken(tokens.refresh_token)
      : existingConn?.encrypted_refresh_token ?? null;

    if (!encryptedRefresh) {
      return NextResponse.redirect(
        `${appUrl}/leader/google-connection?error=missing_refresh_token`
      );
    }

    // Reuse existing spreadsheet if already mapped and accessible; otherwise create one
    let spreadsheetId = existingConn?.spreadsheet_id ?? null;
    let spreadsheetUrl = existingConn?.spreadsheet_url ?? null;

    if (spreadsheetId) {
      const check = await verifySpreadsheetAccess(oauthClient, spreadsheetId);
      if (check.accessible) {
        spreadsheetUrl = check.spreadsheetUrl ?? spreadsheetUrl;
      } else {
        // Only create a new one if the old one is completely gone/inaccessible from a different account
        const created = await createLeaderSpreadsheet(
          oauthClient,
          leader.displayName
        );
        spreadsheetId = created.spreadsheetId;
        spreadsheetUrl = created.spreadsheetUrl;
      }
    } else {
      const created = await createLeaderSpreadsheet(
        oauthClient,
        leader.displayName
      );
      spreadsheetId = created.spreadsheetId;
      spreadsheetUrl = created.spreadsheetUrl;
    }

    const now = new Date().toISOString();
    await supabase.from("google_connections").upsert(
      {
        leader_id: leader.sub,
        google_account_email: googleEmail,
        encrypted_refresh_token: encryptedRefresh,
        spreadsheet_id: spreadsheetId,
        spreadsheet_url: spreadsheetUrl,
        connection_status: "connected",
        connected_at: existingConn?.connected_at ?? now,
        last_verified_at: now,
        updated_at: now,
      },
      { onConflict: "leader_id" }
    );

    await recordAuditLog({
      actorId: leader.sub,
      actorRole: "LEADER",
      action: existingConn?.spreadsheet_id
        ? "GOOGLE_RECONNECTED"
        : "GOOGLE_CONNECTED_SHEET_CREATED",
      targetType: "google_connections",
      targetId: leader.sub,
      details: { googleEmail, spreadsheetId },
    });

    return NextResponse.redirect(
      `${appUrl}/leader/google-connection?status=connected`
    );
  } catch {
    return NextResponse.redirect(
      `${appUrl}/leader/google-connection?error=connection_failed`
    );
  }
}
