import { NextResponse } from "next/server";
import { requireActiveLeader } from "@/lib/auth/session";
import {
  buildGoogleAuthUrl,
  createGoogleOAuthState,
} from "@/lib/google/oauth";
import { getAppUrl } from "@/lib/env";

export async function GET() {
  const leader = await requireActiveLeader();
  if (!leader) {
    return NextResponse.redirect(`${getAppUrl()}/login`);
  }

  try {
    const state = await createGoogleOAuthState(leader.sub);
    const url = buildGoogleAuthUrl(state);
    return NextResponse.redirect(url);
  } catch {
    return NextResponse.redirect(
      `${getAppUrl()}/leader/google-connection?error=oauth_config`
    );
  }
}
