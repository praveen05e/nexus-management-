"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  FileSpreadsheet,
  ExternalLink,
  Link2,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SPREADSHEET_HEADERS } from "@/lib/google/constants";

export default function LeaderSheetPage() {
  const [spreadsheetUrl, setSpreadsheetUrl] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/leader/profile", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const conn = data.profile?.google_connection;
          setConnected(conn?.connection_status === "connected");
          setSpreadsheetUrl(conn?.spreadsheet_url ?? null);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-zinc-500 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading spreadsheet details...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-950">My Google Sheet</h1>
        <p className="text-sm text-zinc-500">
          Direct access to your personal Nexus Management Google Spreadsheet
        </p>
      </div>

      <Card>
        <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-2xl bg-zinc-100 border border-zinc-300 flex items-center justify-center text-zinc-900 shrink-0">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-semibold text-zinc-950">
                Assigned Google Spreadsheet
              </h2>
              <p className="text-xs text-zinc-500 mt-1">
                {connected && spreadsheetUrl
                  ? "This spreadsheet is stored in your personal Google Drive and mapped exclusively to your Leader account."
                  : "No active Google Spreadsheet is connected yet."}
              </p>
            </div>
          </div>

          {connected && spreadsheetUrl ? (
            <a href={spreadsheetUrl} target="_blank" rel="noreferrer">
              <Button>
                <FileSpreadsheet className="h-4 w-4" />
                VIEW MY EXCEL SHEET
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </a>
          ) : (
            <Link href="/leader/google-connection">
              <Button>
                <Link2 className="h-4 w-4" />
                Connect Google Account
              </Button>
            </Link>
          )}
        </CardContent>
      </Card>

      {!connected && (
        <div className="rounded-xl border border-zinc-300 bg-zinc-100 p-4 text-xs text-zinc-800 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Connect your Google Account to automatically create your spreadsheet
            with all required columns.
          </span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">
            Automated Spreadsheet Columns (A–O)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {SPREADSHEET_HEADERS.slice(0, 15).map((header, idx) => (
              <span
                key={header}
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-700 font-mono"
              >
                {String.fromCharCode(65 + idx)}: {header}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
