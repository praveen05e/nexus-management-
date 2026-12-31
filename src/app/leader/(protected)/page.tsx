"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  FileSpreadsheet,
  UserPlus,
  Link2,
  AlertTriangle,
  ExternalLink,
  Users,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface LeaderProfile {
  id: string;
  leader_code: string;
  leader_name: string;
  username: string;
  mobile: string;
  email: string;
  status: string;
  total_users: number | null;
  google_connection: {
    google_account_email: string | null;
    spreadsheet_id: string | null;
    spreadsheet_url: string | null;
    connection_status: "connected" | "disconnected" | "expired" | "revoked";
  } | null;
}

export default function LeaderDashboardPage() {
  const [profile, setProfile] = useState<LeaderProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/leader/profile", { cache: "no-store" })
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          setProfile(data.profile);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-zinc-500 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading Dashboard...
      </div>
    );
  }

  const conn = profile?.google_connection;
  const isConnected =
    conn?.connection_status === "connected" && Boolean(conn?.spreadsheet_url);
  const needsReconnect =
    conn?.connection_status === "expired" ||
    conn?.connection_status === "revoked";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            Welcome, {profile?.leader_name}
          </h1>
          <p className="text-sm text-zinc-500">
            {profile?.leader_code} &bull; @{profile?.username}
          </p>
        </div>
        <Badge variant={isConnected ? "success" : "warning"}>
          {isConnected ? "Google Connected" : "Google Disconnected"}
        </Badge>
      </div>

      {/* Google Connection Prompt when Disconnected / Expired */}
      {!isConnected && (
        <Card className="border-zinc-300 bg-zinc-50">
          <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-zinc-900 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-zinc-950">
                  {needsReconnect
                    ? "Google Connection Expired"
                    : "Connect Your Google Account"}
                </p>
                <p className="text-xs text-zinc-600">
                  {needsReconnect
                    ? "Your Google authorization expired or was revoked. Reconnect to restore spreadsheet access."
                    : "Connect your Google Account to create your personal Nexus management spreadsheet."}
                </p>
              </div>
            </div>
            <a href="/api/leader/google/connect" className="shrink-0">
              <Button>
                <Link2 className="h-4 w-4" />
                {needsReconnect
                  ? "Reconnect Google Account"
                  : "Connect Google Account"}
              </Button>
            </a>
          </CardContent>
        </Card>
      )}

      {/* 3 Quick Action Cards: Total Users, Add User, View Excel */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link href="/leader/team" className="block group">
          <Card className="h-full hover:border-zinc-400 transition-colors">
            <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                  Total Users
                </span>
                <Users className="h-5 w-5 text-zinc-900" />
              </div>
              <div className="flex items-end justify-between">
                <span className="text-3xl font-bold text-zinc-950">
                  {profile?.total_users !== null &&
                  profile?.total_users !== undefined
                    ? profile.total_users
                    : "—"}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 group-hover:text-zinc-950">
                  View Team
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Card className="h-full">
          <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                Add User
              </span>
              <UserPlus className="h-5 w-5 text-zinc-900" />
            </div>
            <div>
              {isConnected ? (
                <Link href="/leader/add-user" className="block">
                  <Button className="w-full">
                    <UserPlus className="h-4 w-4" />
                    Add New Nexus User
                  </Button>
                </Link>
              ) : (
                <Button className="w-full" disabled>
                  <UserPlus className="h-4 w-4" />
                  Connect Google First
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="h-full">
          <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                View Excel
              </span>
              <FileSpreadsheet className="h-5 w-5 text-zinc-900" />
            </div>
            <div>
              {isConnected && conn?.spreadsheet_url ? (
                <a
                  href={conn.spreadsheet_url}
                  target="_blank"
                  rel="noreferrer"
                  className="block"
                >
                  <Button variant="outline" className="w-full">
                    <FileSpreadsheet className="h-4 w-4" />
                    VIEW MY EXCEL SHEET
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </a>
              ) : (
                <Button variant="outline" className="w-full" disabled>
                  <FileSpreadsheet className="h-4 w-4" />
                  Sheet Not Created
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
