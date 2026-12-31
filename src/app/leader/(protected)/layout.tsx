import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireActiveLeader } from "@/lib/auth/session";
import { DashboardShell } from "@/components/layout/dashboard-shell";

async function LeaderGuard({ children }: { children: React.ReactNode }) {
  const leader = await requireActiveLeader();
  if (!leader) {
    redirect("/login");
  }

  return (
    <DashboardShell
      role="LEADER"
      displayName={leader.displayName}
      username={leader.username}
    >
      {children}
    </DashboardShell>
  );
}

export default function LeaderProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-50 flex items-center justify-center text-sm text-zinc-500">
          Verifying Leader session...
        </div>
      }
    >
      <LeaderGuard>{children}</LeaderGuard>
    </Suspense>
  );
}
