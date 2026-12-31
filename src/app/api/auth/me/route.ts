import { NextResponse } from "next/server";
import {
  getSession,
  requireActiveLeader,
  requireAdmin,
} from "@/lib/auth/session";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  if (session.role === "ADMIN") {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ user: null }, { status: 401 });
    }
    return NextResponse.json({ user: admin });
  }

  const leader = await requireActiveLeader();
  if (!leader) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user: leader });
}
