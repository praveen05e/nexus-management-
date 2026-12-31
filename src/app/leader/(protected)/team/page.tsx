"use client";

import React, { useEffect, useState, useCallback } from "react";
import { RefreshCw, Loader2, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { SheetTeamRecord } from "@/lib/google/constants";

export default function LeaderTeamPage() {
  const [records, setRecords] = useState<SheetTeamRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchTeam = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/leader/team", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load team records.");
        return;
      }
      setRecords(data.records ?? []);
    } catch {
      setError("Network error while reading your Google Spreadsheet.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/leader/team", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Unable to load team records.");
        } else {
          setRecords(data.records ?? []);
        }
      })
      .catch(() => {
        if (active) {
          setError("Network error while reading your Google Spreadsheet.");
        }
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
          <h1 className="text-2xl font-bold text-zinc-950">My Team</h1>
          <p className="text-sm text-zinc-500">
            Live view of Nexus users stored in your personal Google Spreadsheet
          </p>
        </div>

        <Button
          onClick={fetchTeam}
          disabled={loading}
          variant="secondary"
          size="md"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh Sheet
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-zinc-300 bg-zinc-100 px-4 py-3 text-sm text-zinc-800">
          {error}
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <Users className="h-5 w-5 text-zinc-900" />
          <CardTitle>Team Records ({records.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="p-10 flex items-center justify-center gap-2 text-zinc-500 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" />
              Reading from Google Sheets...
            </div>
          ) : records.length === 0 ? (
            <div className="p-10 text-center text-sm text-zinc-500">
              No Nexus users registered in your spreadsheet yet.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 uppercase text-zinc-500">
                <tr>
                  <th className="px-4 py-3">S.No</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Nexus Username</th>
                  <th className="px-4 py-3">Entry Date</th>
                  <th className="px-4 py-3">Coin Staking</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Monthly Reward</th>
                  <th className="px-4 py-3">Last Reward</th>
                  <th className="px-4 py-3">Sponsor</th>
                  <th className="px-4 py-3">End Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {records.map((rec) => (
                  <tr
                    key={`${rec.sNo}-${rec.nexusUsername}`}
                    className="hover:bg-zinc-50"
                  >
                    <td className="px-4 py-3 font-mono text-zinc-500">
                      {rec.sNo}
                    </td>
                    <td className="px-4 py-3 font-medium text-zinc-950">
                      {rec.name}
                    </td>
                    <td className="px-4 py-3 text-zinc-900">
                      {rec.nexusUsername}
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-700">
                      {rec.entryDate}
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-950">
                      {rec.coinStaking.toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="info">{rec.plan}</Badge>
                    </td>
                    <td className="px-4 py-3 text-zinc-700">{rec.duration}</td>
                    <td className="px-4 py-3 font-mono text-zinc-900">
                      {rec.monthlyReward.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-900">
                      {rec.lastReward.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-zinc-700">
                      {rec.sponsorName}
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-700">
                      {rec.stakingEndDate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
