import { getSupabaseAdmin } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";

interface AuditInput {
  actorId: string;
  actorRole: UserRole | "SYSTEM";
  action: string;
  targetType: string;
  targetId?: string | null;
  details?: Record<string, unknown>;
}

const SENSITIVE_KEYS = new Set([
  "password",
  "pin",
  "pin_hash",
  "password_hash",
  "nexusPassword",
  "emailPassword",
  "refresh_token",
  "access_token",
  "encrypted_refresh_token",
]);

function sanitizeDetails(
  details: Record<string, unknown> = {}
): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(details)) {
    if (SENSITIVE_KEYS.has(key)) {
      clean[key] = "[REDACTED]";
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

export async function recordAuditLog(input: AuditInput): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    await supabase.from("audit_logs").insert({
      actor_id: input.actorId,
      actor_role: input.actorRole,
      action: input.action,
      target_type: input.targetType,
      target_id: input.targetId ?? null,
      details: sanitizeDetails(input.details),
    });
  } catch (err) {
    // Audit logging should never crash the primary user flow, and must never log secrets
    console.error(
      "Audit log write error:",
      err instanceof Error ? err.message : "Unknown error"
    );
  }
}
