"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Layers,
  Settings,
  LogOut,
  UserPlus,
  FileSpreadsheet,
  Link2,
  UserCircle,
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/database";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_NAV: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Leader Management", href: "/admin/leaders", icon: Users },
  { label: "Plan Management", href: "/admin/plans", icon: Layers },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

const LEADER_NAV: NavItem[] = [
  { label: "Dashboard", href: "/leader", icon: LayoutDashboard },
  { label: "Add Nexus User", href: "/leader/add-user", icon: UserPlus },
  { label: "My Team", href: "/leader/team", icon: Users },
  { label: "My Google Sheet", href: "/leader/sheet", icon: FileSpreadsheet },
  {
    label: "Google Connection",
    href: "/leader/google-connection",
    icon: Link2,
  },
  { label: "Profile", href: "/leader/profile", icon: UserCircle },
];

interface DashboardShellProps {
  role: UserRole;
  displayName: string;
  username: string;
  children: React.ReactNode;
}

export function DashboardShell({
  role,
  displayName,
  username,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems = role === "ADMIN" ? ADMIN_NAV : LEADER_NAV;

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-zinc-200 p-4">
      <div>
        <div className="flex items-center gap-3 px-2 py-3 mb-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-950 text-white font-bold">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-zinc-950">
              NEXUS
            </p>
            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              {role === "ADMIN" ? "Admin Console" : "Leader Portal"}
            </p>
          </div>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin" || item.href === "/leader"
                ? pathname === item.href
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-zinc-950 text-white"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-zinc-200 pt-4 space-y-3">
        <div className="px-3 py-2 rounded-lg bg-zinc-50 border border-zinc-200">
          <p className="text-xs font-semibold text-zinc-950 truncate">
            {displayName}
          </p>
          <p className="text-[11px] text-zinc-500 truncate">@{username}</p>
        </div>

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" />
          <span>{loggingOut ? "Signing out..." : "Logout"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-zinc-50 text-zinc-950">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-3 sticky top-0 z-30">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-white font-bold">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold text-zinc-950">NEXUS</span>
          </div>
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg text-zinc-600 hover:bg-zinc-100"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
