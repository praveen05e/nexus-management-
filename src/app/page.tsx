import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { UnifiedLoginForm } from "@/components/auth/unified-login-form";

async function SessionRedirect() {
  const session = await getSession();
  if (session?.role === "ADMIN") {
    redirect("/admin");
  }
  if (session?.role === "LEADER") {
    redirect("/leader");
  }
  return null;
}

export default function HomePage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-zinc-50 p-4">
      <Suspense fallback={null}>
        <SessionRedirect />
      </Suspense>
      <UnifiedLoginForm />
    </main>
  );
}
