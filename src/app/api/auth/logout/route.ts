import { NextResponse } from "next/server";
import { clearSessionCookie, getSession } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit";

export async function POST() {
  const session = await getSession();
  if (session) {
    await recordAuditLog({
      actorId: session.sub,
      actorRole: session.role,
      action: "LOGOUT",
      targetType: session.role === "ADMIN" ? "admin_users" : "leaders",
      targetId: session.sub,
    });
  }

  await clearSessionCookie();
  return NextResponse.json({ success: true });
}
