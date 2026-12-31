import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getSession,
  requireActiveLeader,
  requireAdmin,
} from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { hashSecret, verifySecret } from "@/lib/security/crypto";
import { recordAuditLog } from "@/lib/audit";

const changeSchema = z.object({
  currentSecret: z.string().min(1, "Current password/PIN is required."),
  newSecret: z.string().min(4, "New password/PIN is too short."),
});

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = changeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input." },
      { status: 400 }
    );
  }

  const { currentSecret, newSecret } = parsed.data;
  const supabase = getSupabaseAdmin();

  if (session.role === "ADMIN") {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    if (newSecret.length < 6) {
      return NextResponse.json(
        { error: "New Admin password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const { data: row } = await supabase
      .from("admin_users")
      .select("id, password_hash")
      .eq("id", admin.sub)
      .single();

    if (!row || !(await verifySecret(currentSecret, row.password_hash))) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    const nextHash = await hashSecret(newSecret);
    await supabase
      .from("admin_users")
      .update({
        password_hash: nextHash,
        updated_at: new Date().toISOString(),
      })
      .eq("id", admin.sub);

    await recordAuditLog({
      actorId: admin.sub,
      actorRole: "ADMIN",
      action: "ADMIN_PASSWORD_CHANGED",
      targetType: "admin_users",
      targetId: admin.sub,
    });

    return NextResponse.json({
      success: true,
      message: "Admin password updated successfully.",
    });
  }

  // LEADER: 4-digit PIN
  const leader = await requireActiveLeader();
  if (!leader) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!/^\d{4}$/.test(newSecret)) {
    return NextResponse.json(
      { error: "New Leader PIN must be exactly 4 digits." },
      { status: 400 }
    );
  }

  const { data: row } = await supabase
    .from("leaders")
    .select("id, pin_hash")
    .eq("id", leader.sub)
    .single();

  if (!row || !(await verifySecret(currentSecret, row.pin_hash))) {
    return NextResponse.json(
      { error: "Current PIN is incorrect." },
      { status: 400 }
    );
  }

  const nextHash = await hashSecret(newSecret);
  await supabase
    .from("leaders")
    .update({
      pin_hash: nextHash,
      updated_at: new Date().toISOString(),
    })
    .eq("id", leader.sub);

  await recordAuditLog({
    actorId: leader.sub,
    actorRole: "LEADER",
    action: "LEADER_PIN_CHANGED",
    targetType: "leaders",
    targetId: leader.sub,
  });

  return NextResponse.json({
    success: true,
    message: "4-digit Login PIN updated successfully.",
  });
}
