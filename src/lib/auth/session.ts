import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getRequiredEnv } from "@/lib/env";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import type { SessionPayload, UserRole } from "@/types/database";

export const SESSION_COOKIE_NAME = "nexus_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

function getJwtSecret(): Uint8Array {
  const secret = getRequiredEnv("SESSION_SECRET");
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(
  payload: SessionPayload
): Promise<string> {
  return new SignJWT({
    role: payload.role,
    username: payload.username,
    displayName: payload.displayName,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.sub !== "string" ||
      (payload.role !== "ADMIN" && payload.role !== "LEADER") ||
      typeof payload.username !== "string" ||
      typeof payload.displayName !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      role: payload.role as UserRole,
      username: payload.username,
      displayName: payload.displayName,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await createSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/**
 * Verifies an active ADMIN session against Supabase.
 */
export async function requireAdmin(): Promise<SessionPayload | null> {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return null;
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("admin_users")
    .select("id, username")
    .eq("id", session.sub)
    .maybeSingle();

  if (error || !data) {
    return null;
  }
  return session;
}

/**
 * Verifies an active, non-deleted LEADER session against Supabase.
 * Immediately blocks deactivated or deleted Leaders.
 */
export async function requireActiveLeader(): Promise<SessionPayload | null> {
  const session = await getSession();
  if (!session || session.role !== "LEADER") {
    return null;
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("leaders")
    .select("id, username, leader_name, status, deleted_at")
    .eq("id", session.sub)
    .maybeSingle();

  if (error || !data || data.deleted_at !== null || data.status !== "active") {
    return null;
  }

  return {
    ...session,
    displayName: data.leader_name,
  };
}
