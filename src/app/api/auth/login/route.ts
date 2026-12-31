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

const unifiedLoginSchema = z.object({
  username: z.string().trim().min(1, "Username is required."),
  secret: z.string().min(1, "Password or 4-digit PIN is required."),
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
    const rate = checkIpRateLimit(`login:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many login attempts. Please try again in ${rate.retryAfterSeconds} seconds.`,
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = unifiedLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials." },
        { status: 400 }
      );
    }

    await ensureInitialAdminIfEmpty();

    const { username, secret } = parsed.data;
    const supabase = getSupabaseAdmin();

    // 1. Check Admin accounts
    const { data: admin } = await supabase
      .from("admin_users")
      .select("id, username, password_hash, failed_login_attempts, locked_until")
      .eq("username", username)
      .maybeSingle();

    if (admin) {
      if (isAccountLocked(admin.locked_until)) {
        return NextResponse.json(
          {
            error:
              "Account temporarily locked due to repeated failed attempts. Try again later.",
          },
          { status: 423 }
        );
      }

      const valid = await verifySecret(secret, admin.password_hash);
      if (!valid) {
        const lockUpdate = computeLockoutUpdate(admin.failed_login_attempts);
        await supabase
          .from("admin_users")
          .update({
            ...lockUpdate,
            updated_at: new Date().toISOString(),
          })
          .eq("id", admin.id);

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
        role: "ADMIN",
        redirectTo: "/admin",
      });
    }

    // 2. Check Leader accounts
    const { data: leader } = await supabase
      .from("leaders")
      .select(
        "id, leader_code, leader_name, username, pin_hash, status, failed_login_attempts, locked_until, deleted_at"
      )
      .eq("username", username)
      .is("deleted_at", null)
      .maybeSingle();

    if (!leader) {
      return NextResponse.json(
        { error: "Invalid username or password/PIN." },
        { status: 401 }
      );
    }

    if (leader.status !== "active") {
      return NextResponse.json(
        {
          error:
            "Your Leader account is currently inactive. Please contact the Administrator.",
        },
        { status: 403 }
      );
    }

    if (isAccountLocked(leader.locked_until)) {
      return NextResponse.json(
        {
          error:
            "Account temporarily locked due to repeated failed attempts. Try again later.",
        },
        { status: 423 }
      );
    }

    const validPin = await verifySecret(secret, leader.pin_hash);
    if (!validPin) {
      const lockUpdate = computeLockoutUpdate(leader.failed_login_attempts);
      await supabase
        .from("leaders")
        .update({
          ...lockUpdate,
          updated_at: new Date().toISOString(),
        })
        .eq("id", leader.id);

      return NextResponse.json(
        { error: "Invalid username or 4-digit PIN." },
        { status: 401 }
      );
    }

    await supabase
      .from("leaders")
      .update({
        failed_login_attempts: 0,
        locked_until: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", leader.id);

    await setSessionCookie({
      sub: leader.id,
      role: "LEADER",
      username: leader.username,
      displayName: leader.leader_name,
    });

    await recordAuditLog({
      actorId: leader.id,
      actorRole: "LEADER",
      action: "LEADER_LOGIN_SUCCESS",
      targetType: "leaders",
      targetId: leader.id,
    });

    return NextResponse.json({
      success: true,
      role: "LEADER",
      redirectTo: "/leader",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process login request." },
      { status: 500 }
    );
  }
}
