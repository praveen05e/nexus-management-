"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Link2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface GoogleConn {
  google_account_email: string | null;
  spreadsheet_id: string | null;
  spreadsheet_url: string | null;
  connection_status: "connected" | "disconnected" | "expired" | "revoked";
  connected_at: string | null;
  last_verified_at: string | null;
}

function GoogleConnectionContent() {
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status");
  const errorParam = searchParams.get("error");

  const [conn, setConn] = useState<GoogleConn | null>(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState("");
  const [verifyError, setVerifyError] = useState("");

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/leader/profile", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setConn(data.profile?.google_connection ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/leader/profile", { cache: "no-store" })
      .then(async (res) => {
        if (res.ok && active) {
          const data = await res.json();
          setConn(data.profile?.google_connection ?? null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleVerify() {
    setVerifying(true);
    setVerifyMsg("");
    setVerifyError("");
    try {
      const res = await fetch("/api/leader/google/verify", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.connected) {
        setVerifyError(
          data.error ||
            "Your Google connection has expired. Please reconnect your account."
        );
      } else {
        setVerifyMsg("Google connection and spreadsheet access verified.");
      }
      await loadProfile();
    } finally {
      setVerifying(false);
    }
  }

  const isConnected = conn?.connection_status === "connected";

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-zinc-950">Google Connection</h1>
        <p className="text-sm text-zinc-500">
          Authorize your personal Google account to create and manage your
          Nexus spreadsheet
        </p>
      </div>

      {statusParam === "connected" && (
        <div className="rounded-xl border border-zinc-300 bg-zinc-100 px-4 py-3 text-sm text-zinc-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Google account connected and your personal Nexus spreadsheet is
            ready!
          </span>
        </div>
      )}

      {errorParam && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Google authorization could not be completed ({errorParam}). Please try
          again.
        </div>
      )}

      {verifyMsg && (
        <div className="rounded-xl border border-zinc-300 bg-zinc-100 px-4 py-3 text-sm text-zinc-900">
          {verifyMsg}
        </div>
      )}

      {verifyError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {verifyError}
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5 text-zinc-900" />
            Connection Details
          </CardTitle>
          <Badge variant={isConnected ? "success" : "warning"}>
            {conn?.connection_status ?? "disconnected"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-zinc-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking connection status...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                  <span className="text-zinc-500">Google Account</span>
                  <p className="text-zinc-950 font-medium mt-1">
                    {conn?.google_account_email || "Not connected"}
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                  <span className="text-zinc-500">Last Verified</span>
                  <p className="text-zinc-950 font-medium mt-1">
                    {conn?.last_verified_at
                      ? new Date(conn.last_verified_at).toLocaleString()
                      : "Never"}
                  </p>
                </div>
              </div>

              {!isConnected && (
                <div className="rounded-xl border border-zinc-300 bg-zinc-100 p-4 text-xs text-zinc-800 flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    Connect your Google Account to create your personal Nexus
                    management spreadsheet. Reconnecting will automatically
                    restore your existing spreadsheet without creating
                    duplicates.
                  </span>
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-2">
                <a href="/api/leader/google/connect">
                  <Button>
                    <Link2 className="h-4 w-4" />
                    {isConnected
                      ? "Reconnect Google Account"
                      : "Connect Google Account"}
                  </Button>
                </a>

                {isConnected && (
                  <Button
                    variant="secondary"
                    onClick={handleVerify}
                    disabled={verifying}
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${verifying ? "animate-spin" : ""}`}
                    />
                    Verify Connection
                  </Button>
                )}

                {conn?.spreadsheet_url && (
                  <a
                    href={conn.spreadsheet_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button variant="outline">
                      VIEW MY EXCEL SHEET
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                  </a>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function LeaderGoogleConnectionPage() {
  return (
    <Suspense
      fallback={
        <div className="p-10 text-sm text-zinc-500">Loading...</div>
      }
    >
      <GoogleConnectionContent />
    </Suspense>
  );
}
