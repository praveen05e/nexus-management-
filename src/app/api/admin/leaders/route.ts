import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { hashSecret } from "@/lib/security/crypto";
import { recordAuditLog } from "@/lib/audit";

const createLeaderSchema = z.object({
  leaderName: z.string().trim().min(2, "Leader Name is required."),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(40, "Username must be at most 40 characters.")
    .regex(
      /^[a-zA-Z0-9_.-]+$/,
      "Username can only contain letters, numbers, underscores, dots, and hyphens."
    ),
  mobile: z.string().trim().min(7, "Valid mobile number is required.").max(20),
  pin: z.string().regex(/^\d{4}$/, "Login PIN must be exactly 4 digits."),
  email: z.string().trim().email("Valid email address is required."),
});

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("leaders")
    .select(
      `
      id,
      leader_code,
      leader_name,
      username,
      mobile,
      email,
      status,
      created_at,
      updated_at,
      google_connections (
        google_account_email,
        spreadsheet_id,
        spreadsheet_url,
        connection_status,
        connected_at,
        last_verified_at
      )
    `
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Failed to load leaders." },
      { status: 500 }
    );
  }

  const leaders = (data ?? []).map((row) => {
    const conn = Array.isArray(row.google_connections)
      ? row.google_connections[0] ?? null
      : row.google_connections ?? null;
    return {
      id: row.id,
      leader_code: row.leader_code,
      leader_name: row.leader_name,
      username: row.username,
      mobile: row.mobile,
      email: row.email,
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
      google_connection: conn,
    };
  });

  return NextResponse.json({ leaders });
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createLeaderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid leader details." },
        { status: 400 }
      );
    }

    const { leaderName, username, mobile, pin, email } = parsed.data;
    const supabase = getSupabaseAdmin();

    // Ensure username is unique across all leaders
    const { data: existing } = await supabase
      .from("leaders")
      .select("id")
      .eq("username", username)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: "This username is already taken. Please enter a unique username." },
        { status: 409 }
      );
    }

    const pinHash = await hashSecret(pin);

    const { data: leader, error: insertError } = await supabase
      .from("leaders")
      .insert({
        leader_name: leaderName,
        username,
        mobile,
        pin_hash: pinHash,
        email,
        status: "active",
      })
      .select(
        "id, leader_code, leader_name, username, mobile, email, status, created_at"
      )
      .single();

    if (insertError || !leader) {
      return NextResponse.json(
        { error: "Failed to create Leader account." },
        { status: 500 }
      );
    }

    await supabase.from("google_connections").insert({
      leader_id: leader.id,
      connection_status: "disconnected",
    });

    await recordAuditLog({
      actorId: admin.sub,
      actorRole: "ADMIN",
      action: "LEADER_CREATED",
      targetType: "leaders",
      targetId: leader.id,
      details: { username: leader.username, leader_code: leader.leader_code },
    });

    return NextResponse.json({ leader }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unable to create Leader." },
      { status: 500 }
    );
  }
}
