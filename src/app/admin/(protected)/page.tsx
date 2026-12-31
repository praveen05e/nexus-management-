"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Users,
  UserCheck,
  UserX,
  RefreshCw,
  Layers,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface AdminStats {
  leaders: {
    total: number;
    active: number;
    inactive: number;
  };
  plans: {
    swp: number;
    bvs: number;
    bvsFd: number;
    totalUsers: number;
  };
  sync: {
    syncedSheets: number;
    disconnectedSheets: number;
    failedSheets: number;
    syncedAt: string;
  };
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/stats", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load statistics.");
        return;
      }
      setStats(data);
    } catch {
      setError("Network error while fetching live statistics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/stats", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Failed to load statistics.");
        } else {
          setStats(data);
        }
      })
      .catch(() => {
        if (active) setError("Network error while fetching live statistics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-950">Admin Dashboard</h1>
          <p className="text-sm text-zinc-500">
            Leader overview and live plan-wise user counts from connected Google
            Sheets
          </p>
        </div>

        <Button
          onClick={loadStats}
          disabled={loading}
          variant="secondary"
          size="md"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
          />
          {loading ? "Syncing Live Counts..." : "Refresh Live Counts"}
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Leader Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                Total Leaders
              </p>
              <p className="text-3xl font-bold text-zinc-950 mt-1">
                {stats ? stats.leaders.total : "—"}
              </p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-zinc-100 border border-zinc-300 flex items-center justify-center text-zinc-900">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                Active Leaders
              </p>
              <p className="text-3xl font-bold text-zinc-900 mt-1">
                {stats ? stats.leaders.active : "—"}
              </p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-zinc-100 border border-zinc-300 flex items-center justify-center text-zinc-900">
              <UserCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                Inactive Leaders
              </p>
              <p className="text-3xl font-bold text-zinc-700 mt-1">
                {stats ? stats.leaders.inactive : "—"}
              </p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-zinc-100 border border-zinc-300 flex items-center justify-center text-zinc-700">
              <UserX className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Plan-wise User Counts */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-zinc-900" />
            <CardTitle>Plan-wise Nexus User Counts</CardTitle>
          </div>
          {stats?.sync && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="success">
                <CheckCircle2 className="h-3 w-3" />
                {stats.sync.syncedSheets} Connected Sheets Synced
              </Badge>
              {stats.sync.disconnectedSheets > 0 && (
                <Badge variant="warning">
                  {stats.sync.disconnectedSheets} Disconnected (Not Counted)
                </Badge>
              )}
              {stats.sync.failedSheets > 0 && (
                <Badge variant="danger">
                  {stats.sync.failedSheets} Unreachable
                </Badge>
              )}
              <span className="text-zinc-400">
                Synced: {new Date(stats.sync.syncedAt).toLocaleTimeString()}
              </span>
            </div>
          )}
        </CardHeader>

        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
            <p className="text-xs font-medium text-zinc-500">SWP Users</p>
            <p className="text-2xl font-bold text-zinc-950 mt-1">
              {stats ? stats.plans.swp : "—"}
            </p>
            <p className="text-[11px] text-zinc-400 mt-1">
              Smart Wealth Plan (18 Months)
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
            <p className="text-xs font-medium text-zinc-500">BVS Users</p>
            <p className="text-2xl font-bold text-zinc-950 mt-1">
              {stats ? stats.plans.bvs : "—"}
            </p>
            <p className="text-[11px] text-zinc-400 mt-1">
              Best Value Staking (3Y / 5Y)
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
            <p className="text-xs font-medium text-zinc-500">BVS-FD Users</p>
            <p className="text-2xl font-bold text-zinc-950 mt-1">
              {stats ? stats.plans.bvsFd : "—"}
            </p>
            <p className="text-[11px] text-zinc-400 mt-1">
              Fixed Deposit (3Y / 5Y)
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Quick Navigation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link href="/admin/leaders" className="block group">
          <Card className="hover:border-zinc-300 transition-colors">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-zinc-950 group-hover:text-zinc-900 transition-colors">
                  Leader Management
                </h3>
                <p className="text-xs text-zinc-500 mt-1">
                  Create Leaders, assign manual usernames, reset 4-digit PINs,
                  and inspect Google Sheet status.
                </p>
              </div>
              <ArrowRight className="h-5 w-5 text-zinc-400 group-hover:text-zinc-900 transition-colors" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/plans" className="block group">
          <Card className="hover:border-zinc-300 transition-colors">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-zinc-950 group-hover:text-zinc-900 transition-colors">
                  Plan Management &amp; Versioning
                </h3>
                <p className="text-xs text-zinc-500 mt-1">
                  Configure SWP, BVS, and BVS-FD percentages and immutable
                  plan versions.
                </p>
              </div>
              <ArrowRight className="h-5 w-5 text-zinc-400 group-hover:text-zinc-900 transition-colors" />
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
