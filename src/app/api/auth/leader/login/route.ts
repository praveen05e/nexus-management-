import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { verifySecret } from "@/lib/security/crypto";
import { setSessionCookie } from "@/lib/auth/session";
import {
  checkIpRateLimit,
  computeLockoutUpdate,
  isAccountLocked,
} from "@/lib/auth/rate-limit";
import { recordAuditLog } from "@/lib/audit";

const leaderLoginSchema = z.object({
  username: z.string().trim().min(1, "Username is required."),
  pin: z
    .string()
    .regex(/^\d{4}$/, "Login PIN must be exactly 4 digits."),
});

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const rate = checkIpRateLimit(`leader-login:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many login attempts. Please try again in ${rate.retryAfterSeconds} seconds.`,
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = leaderLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid login input." },
        { status: 400 }
      );
    }

    const { username, pin } = parsed.data;
    const supabase = getSupabaseAdmin();

    const { data: leader, error } = await supabase
      .from("leaders")
      .select(
        "id, leader_code, leader_name, username, pin_hash, status, failed_login_attempts, locked_until, deleted_at"
      )
      .eq("username", username)
      .is("deleted_at", null)
      .maybeSingle();

    if (error || !leader) {
      return NextResponse.json(
        { error: "Invalid username or PIN." },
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

    const validPin = await verifySecret(pin, leader.pin_hash);
    if (!validPin) {
      const lockUpdate = computeLockoutUpdate(leader.failed_login_attempts);
      await supabase
        .from("leaders")
        .update({
          ...lockUpdate,
          updated_at: new Date().toISOString(),
        })
        .eq("id", leader.id);

      await recordAuditLog({
        actorId: leader.id,
        actorRole: "LEADER",
        action: "LEADER_LOGIN_FAILED",
        targetType: "leaders",
        targetId: leader.id,
      });

      return NextResponse.json(
        { error: "Invalid username or PIN." },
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
      user: {
        id: leader.id,
        leaderCode: leader.leader_code,
        role: "LEADER",
        username: leader.username,
        displayName: leader.leader_name,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process login request." },
      { status: 500 }
    );
  }
}
