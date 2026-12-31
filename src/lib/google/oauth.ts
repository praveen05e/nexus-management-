import { google } from "googleapis";
import { SignJWT, jwtVerify } from "jose";
import { getAppUrl, getRequiredEnv } from "@/lib/env";
import { decryptToken, encryptToken } from "@/lib/security/crypto";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const GOOGLE_OAUTH_SCOPES = [
  "https://www.googleapis.com/auth/drive.file",
  "https://www.googleapis.com/auth/userinfo.email",
];

export class GoogleConnectionError extends Error {
  code: "DISCONNECTED" | "EXPIRED" | "REVOKED" | "SHEET_UNREACHABLE" | "API_ERROR";

  constructor(
    code:
      | "DISCONNECTED"
      | "EXPIRED"
      | "REVOKED"
      | "SHEET_UNREACHABLE"
      | "API_ERROR",
    message: string
  ) {
    super(message);
    this.name = "GoogleConnectionError";
    this.code = code;
  }
}

export function createOAuth2Client() {
  const clientId = getRequiredEnv("GOOGLE_CLIENT_ID");
  const clientSecret = getRequiredEnv("GOOGLE_CLIENT_SECRET");
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI?.trim() ||
    `${getAppUrl()}/api/leader/google/callback`;

  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

function getStateSecret(): Uint8Array {
  return new TextEncoder().encode(getRequiredEnv("SESSION_SECRET"));
}

export async function createGoogleOAuthState(leaderId: string): Promise<string> {
  return new SignJWT({ leaderId, purpose: "google_oauth" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(getStateSecret());
}

export async function verifyGoogleOAuthState(
  stateToken: string
): Promise<{ leaderId: string } | null> {
  try {
    const { payload } = await jwtVerify(stateToken, getStateSecret());
    if (
      payload.purpose !== "google_oauth" ||
      typeof payload.leaderId !== "string"
    ) {
      return null;
    }
    return { leaderId: payload.leaderId };
  } catch {
    return null;
  }
}

export function buildGoogleAuthUrl(state: string): string {
  const client = createOAuth2Client();
  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: GOOGLE_OAUTH_SCOPES,
    state,
    include_granted_scopes: true,
  });
}

/**
 * Returns an authenticated OAuth2Client for the given Leader.
 * Automatically refreshes access token and updates DB status if revoked/expired.
 */
export async function getAuthorizedGoogleClientForLeader(leaderId: string) {
  const supabase = getSupabaseAdmin();
  const { data: conn, error } = await supabase
    .from("google_connections")
    .select("*")
    .eq("leader_id", leaderId)
    .maybeSingle();

  if (
    error ||
    !conn ||
    conn.connection_status !== "connected" ||
    !conn.encrypted_refresh_token
  ) {
    throw new GoogleConnectionError(
      "DISCONNECTED",
      "Please connect your Google account before adding a Nexus user."
    );
  }

  let refreshToken: string;
  try {
    refreshToken = decryptToken(conn.encrypted_refresh_token);
  } catch {
    await supabase
      .from("google_connections")
      .update({
        connection_status: "expired",
        updated_at: new Date().toISOString(),
      })
      .eq("leader_id", leaderId);

    throw new GoogleConnectionError(
      "EXPIRED",
      "Your Google connection has expired. Please reconnect your account."
    );
  }

  const client = createOAuth2Client();
  client.setCredentials({ refresh_token: refreshToken });

  try {
    const accessTokenResponse = await client.getAccessToken();
    if (!accessTokenResponse?.token) {
      throw new Error("Empty access token");
    }

    // If Google rotated the refresh token, persist the new encrypted one
    if (
      client.credentials.refresh_token &&
      client.credentials.refresh_token !== refreshToken
    ) {
      await supabase
        .from("google_connections")
        .update({
          encrypted_refresh_token: encryptToken(
            client.credentials.refresh_token
          ),
          last_verified_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("leader_id", leaderId);
    }

    return { client, connection: conn };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    const isRevoked =
      msg.includes("invalid_grant") || msg.includes("revoked");
    await supabase
      .from("google_connections")
      .update({
        connection_status: isRevoked ? "revoked" : "expired",
        updated_at: new Date().toISOString(),
      })
      .eq("leader_id", leaderId);

    throw new GoogleConnectionError(
      isRevoked ? "REVOKED" : "EXPIRED",
      "Your Google connection has expired. Please reconnect your account."
    );
  }
}
