import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { hashSecret } from "@/lib/security/crypto";
import { recordAuditLog } from "@/lib/audit";

const updateLeaderSchema = z.object({
  leaderName: z.string().trim().min(2).optional(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[a-zA-Z0-9_.-]+$/)
    .optional(),
  mobile: z.string().trim().min(7).max(20).optional(),
  email: z.string().trim().email().optional(),
  pin: z
    .string()
    .regex(/^\d{4}$/, "Login PIN must be exactly 4 digits.")
    .optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const parsed = updateLeaderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from("leaders")
    .select("id, username")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Leader not found." }, { status: 404 });
  }

  if (parsed.data.username && parsed.data.username !== existing.username) {
    const { data: conflict } = await supabase
      .from("leaders")
      .select("id")
      .eq("username", parsed.data.username)
      .neq("id", id)
      .maybeSingle();

    if (conflict) {
      return NextResponse.json(
        { error: "Username is already in use by another Leader." },
        { status: 409 }
      );
    }
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (parsed.data.leaderName !== undefined)
    updates.leader_name = parsed.data.leaderName;
  if (parsed.data.username !== undefined)
    updates.username = parsed.data.username;
  if (parsed.data.mobile !== undefined) updates.mobile = parsed.data.mobile;
  if (parsed.data.email !== undefined) updates.email = parsed.data.email;
  if (parsed.data.status !== undefined) updates.status = parsed.data.status;
  if (parsed.data.pin !== undefined) {
    updates.pin_hash = await hashSecret(parsed.data.pin);
  }

  const { data: updated, error } = await supabase
    .from("leaders")
    .update(updates)
    .eq("id", id)
    .select(
      "id, leader_code, leader_name, username, mobile, email, status, created_at, updated_at"
    )
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to update Leader." },
      { status: 500 }
    );
  }

  await recordAuditLog({
    actorId: admin.sub,
    actorRole: "ADMIN",
    action: parsed.data.status ? `LEADER_STATUS_${parsed.data.status.toUpperCase()}` : "LEADER_UPDATED",
    targetType: "leaders",
    targetId: id,
    details: { updatedFields: Object.keys(updates) },
  });

  return NextResponse.json({ leader: updated });
}

/**
 * Deletes the Leader's website account (soft-delete) while strictly preserving
 * their Google Drive spreadsheet and existing spreadsheet data.
 */
export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = getSupabaseAdmin();

  const { data: existing } = await supabase
    .from("leaders")
    .select("id, username")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Leader not found." }, { status: 404 });
  }

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("leaders")
    .update({
      status: "inactive",
      deleted_at: now,
      updated_at: now,
    })
    .eq("id", id);

  if (error) {
    return NextResponse.json(
      { error: "Failed to delete Leader account." },
      { status: 500 }
    );
  }

  await recordAuditLog({
    actorId: admin.sub,
    actorRole: "ADMIN",
    action: "LEADER_DELETED_PRESERVING_DRIVE",
    targetType: "leaders",
    targetId: id,
    details: { username: existing.username },
  });

  return NextResponse.json({
    success: true,
    message:
      "Leader website account removed. Their Google Drive spreadsheet and records remain untouched.",
  });
}
