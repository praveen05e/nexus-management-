import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { hashSecret, verifySecret } from "@/lib/security/crypto";
import { setSessionCookie } from "@/lib/auth/session";
import {
  checkIpRateLimit,
  computeLockoutUpdate,
  isAccountLocked,
} from "@/lib/auth/rate-limit";
import { recordAuditLog } from "@/lib/audit";

const adminLoginSchema = z.object({
  username: z.string().trim().min(1, "Username is required."),
  password: z.string().min(1, "Password is required."),
});

async function ensureInitialAdminIfEmpty(): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { count } = await supabase
    .from("admin_users")
    .select("id", { count: "exact", head: true });

  if ((count ?? 0) > 0) return;

  const initUser = process.env.INITIAL_ADMIN_USERNAME?.trim();
  const initPass = process.env.INITIAL_ADMIN_PASSWORD;
  if (!initUser || !initPass) return;

  const passwordHash = await hashSecret(initPass);
  await supabase.from("admin_users").insert({
    username: initUser,
    password_hash: passwordHash,
  });
}

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const rate = checkIpRateLimit(`admin-login:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many login attempts. Please try again in ${rate.retryAfterSeconds} seconds.`,
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = adminLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid login input." },
        { status: 400 }
      );
    }

    await ensureInitialAdminIfEmpty();

    const { username, password } = parsed.data;
    const supabase = getSupabaseAdmin();

    const { data: admin, error } = await supabase
      .from("admin_users")
      .select("id, username, password_hash, failed_login_attempts, locked_until")
      .eq("username", username)
      .maybeSingle();

    if (error || !admin) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    if (isAccountLocked(admin.locked_until)) {
      return NextResponse.json(
        {
          error:
            "Account temporarily locked due to repeated failed attempts. Try again later.",
        },
        { status: 423 }
      );
    }

    const valid = await verifySecret(password, admin.password_hash);
    if (!valid) {
      const lockUpdate = computeLockoutUpdate(admin.failed_login_attempts);
      await supabase
        .from("admin_users")
        .update({
          ...lockUpdate,
          updated_at: new Date().toISOString(),
        })
        .eq("id", admin.id);

      await recordAuditLog({
        actorId: admin.id,
        actorRole: "ADMIN",
        action: "ADMIN_LOGIN_FAILED",
        targetType: "admin_users",
        targetId: admin.id,
      });

      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    await supabase
      .from("admin_users")
      .update({
        failed_login_attempts: 0,
        locked_until: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", admin.id);

    await setSessionCookie({
      sub: admin.id,
      role: "ADMIN",
      username: admin.username,
      displayName: "Administrator",
    });

    await recordAuditLog({
      actorId: admin.id,
      actorRole: "ADMIN",
      action: "ADMIN_LOGIN_SUCCESS",
      targetType: "admin_users",
      targetId: admin.id,
    });

    return NextResponse.json({
      success: true,
      user: {
        id: admin.id,
        role: "ADMIN",
        username: admin.username,
        displayName: "Administrator",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process login request." },
      { status: 500 }
    );
  }
}
