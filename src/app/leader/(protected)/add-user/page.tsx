"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Link2,
  Loader2,
  UserPlus,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Badge } from "@/components/ui/badge";
import {
  calculatePlanRewards,
  CalculationError,
} from "@/lib/calculations";
import type { PlanCategory, PlanVersion } from "@/types/database";

interface ActivePlan {
  id: string;
  plan_name: string;
  plan_category: PlanCategory;
  duration_months: number;
  current_version: number;
  current_version_data: PlanVersion;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function AddNexusUserPage() {
  const [googleConnected, setGoogleConnected] = useState<boolean | null>(null);
  const [plans, setPlans] = useState<ActivePlan[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState<PlanCategory | "">(
    ""
  );
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    typeof crypto !== "undefined" ? crypto.randomUUID() : String(Date.now())
  );

  const [form, setForm] = useState({
    name: "",
    nexusUsername: "",
    nexusPassword: "",
    email: "",
    emailPassword: "",
    entryDate: getTodayDateString(),
    coinStaking: "",
    sponsorName: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    async function init() {
      try {
        const [pRes, plRes] = await Promise.all([
          fetch("/api/leader/profile", { cache: "no-store" }),
          fetch("/api/leader/plans", { cache: "no-store" }),
        ]);

        if (pRes.ok) {
          const pData = await pRes.json();
          const conn = pData.profile?.google_connection;
          setGoogleConnected(
            conn?.connection_status === "connected" &&
              Boolean(conn?.spreadsheet_id)
          );
        } else {
          setGoogleConnected(false);
        }

        if (plRes.ok) {
          const plData = await plRes.json();
          const loadedPlans: ActivePlan[] = plData.plans ?? [];
          setPlans(loadedPlans);
          if (loadedPlans.length > 0) {
            setSelectedCategory(loadedPlans[0].plan_category);
            setSelectedPlanId(loadedPlans[0].id);
          }
        }
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  const categoriesAvailable = useMemo(() => {
    const seen = new Set<PlanCategory>();
    for (const p of plans) seen.add(p.plan_category);
    return Array.from(seen);
  }, [plans]);

  const plansForCategory = useMemo(
    () => plans.filter((p) => p.plan_category === selectedCategory),
    [plans, selectedCategory]
  );

  const activePlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) ?? null,
    [plans, selectedPlanId]
  );

  function handleCategoryChange(category: PlanCategory) {
    setSelectedCategory(category);
    const matching = plans.filter((p) => p.plan_category === category);
    setSelectedPlanId(matching[0]?.id ?? "");
  }

  const preview = useMemo(() => {
    if (!activePlan || !activePlan.current_version_data) {
      return { result: null, error: null };
    }
    const numericAmount = Number(form.coinStaking);
    if (!form.coinStaking || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return { result: null, error: null };
    }

    try {
      const res = calculatePlanRewards({
        planCategory: activePlan.plan_category,
        coinStaking: numericAmount,
        durationMonths: activePlan.duration_months,
        version: activePlan.current_version_data,
        entryDate: form.entryDate,
      });
      return { result: res, error: null };
    } catch (err) {
      if (err instanceof CalculationError) {
        return { result: null, error: err.message };
      }
      return { result: null, error: "Invalid calculation input." };
    }
  }, [activePlan, form.coinStaking, form.entryDate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activePlan || !googleConnected) return;

    setError("");
    setSuccessMsg("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/leader/nexus-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          name: form.name,
          nexusUsername: form.nexusUsername,
          nexusPassword: form.nexusPassword,
          email: form.email,
          emailPassword: form.emailPassword,
          entryDate: form.entryDate,
          coinStaking: Number(form.coinStaking),
          planId: activePlan.id,
          sponsorName: form.sponsorName,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to register Nexus user.");
        return;
      }

      setSuccessMsg(
        `${data.message} (Row S.No #${data.summary?.sNo} written to your Google Sheet)`
      );
      setForm({
        name: "",
        nexusUsername: "",
        nexusPassword: "",
        email: "",
        emailPassword: "",
        entryDate: getTodayDateString(),
        coinStaking: "",
        sponsorName: "",
      });
      // Generate fresh idempotency key for the next user
      setIdempotencyKey(crypto.randomUUID());
    } catch {
      setError("Network error while submitting to Google Sheets.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-zinc-500 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading registration form...
      </div>
    );
  }

  if (!googleConnected) {
    return (
      <Card className="border-zinc-300 bg-zinc-50 max-w-2xl mx-auto">
        <CardContent className="p-8 text-center space-y-4">
          <AlertTriangle className="h-10 w-10 text-zinc-700 mx-auto" />
          <h1 className="text-xl font-bold text-zinc-950">
            Google Connection Required
          </h1>
          <p className="text-sm text-zinc-700">
            Please connect your Google account before adding a Nexus user.
            Records are written directly to your personal Google Spreadsheet.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <a href="/api/leader/google/connect">
              <Button>
                <Link2 className="h-4 w-4" />
                Connect Google Account
              </Button>
            </a>
            <Link href="/leader">
              <Button variant="secondary">Back to Dashboard</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-950">Add New Nexus User</h1>
        <p className="text-sm text-zinc-500">
          Validated on the server and appended directly to your Google
          Spreadsheet
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl border border-zinc-300 bg-zinc-100 px-4 py-3 text-sm text-zinc-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-zinc-900" />
              Nexus User Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Name *
                  </label>
                  <Input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Full name"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Sponsor Name *
                  </label>
                  <Input
                    required
                    value={form.sponsorName}
                    onChange={(e) =>
                      setForm({ ...form, sponsorName: e.target.value })
                    }
                    placeholder="Sponsor full name"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Nexus Username *
                  </label>
                  <Input
                    required
                    value={form.nexusUsername}
                    onChange={(e) =>
                      setForm({ ...form, nexusUsername: e.target.value })
                    }
                    placeholder="Nexus ID username"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Nexus Password *
                  </label>
                  <PasswordInput
                    required
                    value={form.nexusPassword}
                    onChange={(e) =>
                      setForm({ ...form, nexusPassword: e.target.value })
                    }
                    placeholder="Nexus account password"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Email *
                  </label>
                  <Input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    placeholder="user@example.com"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Email Password *
                  </label>
                  <PasswordInput
                    required
                    value={form.emailPassword}
                    onChange={(e) =>
                      setForm({ ...form, emailPassword: e.target.value })
                    }
                    placeholder="Email password"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Entry Date *
                  </label>
                  <Input
                    required
                    type="date"
                    value={form.entryDate}
                    onChange={(e) =>
                      setForm({ ...form, entryDate: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Coin Staking Amount *
                  </label>
                  <Input
                    required
                    type="number"
                    min="1"
                    step="0.01"
                    value={form.coinStaking}
                    onChange={(e) =>
                      setForm({ ...form, coinStaking: e.target.value })
                    }
                    placeholder="e.g. 75000"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Plan *
                  </label>
                  <Select
                    value={selectedCategory}
                    onChange={(e) =>
                      handleCategoryChange(e.target.value as PlanCategory)
                    }
                  >
                    {categoriesAvailable.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === "SWP" ? "SWP Regular" : cat}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Duration *
                  </label>
                  {selectedCategory === "SWP" ? (
                    <Input readOnly value="18 Months" />
                  ) : (
                    <Select
                      value={selectedPlanId}
                      onChange={(e) => setSelectedPlanId(e.target.value)}
                    >
                      {plansForCategory.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.duration_months % 12 === 0
                            ? `${p.duration_months / 12} Years`
                            : `${p.duration_months} Months`}
                        </option>
                      ))}
                    </Select>
                  )}
                </div>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={
                    submitting || Boolean(preview.error) || !preview.result
                  }
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Submitting to Google Sheets...
                    </>
                  ) : (
                    "Submit & Save to Google Sheet"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Read-only Calculation Preview */}
        <Card className="h-fit">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Calculator className="h-5 w-5 text-zinc-900" />
              <CardTitle>Calculation Preview</CardTitle>
            </div>
            {activePlan && (
              <Badge variant="info">v{activePlan.current_version}</Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {preview.error && (
              <div className="rounded-xl border border-zinc-300 bg-zinc-100 p-3 text-zinc-800">
                {preview.error}
              </div>
            )}

            {!preview.result && !preview.error && (
              <p className="text-zinc-500">
                Enter a staking amount and select a plan to preview the
                server-verified rewards.
              </p>
            )}

            {preview.result && (
              <div className="space-y-2.5">
                {preview.result.planCategory === "BVS" && (
                  <>
                    <div className="flex justify-between py-1 border-b border-zinc-200">
                      <span className="text-zinc-500">
                        Fixed Allocation (50%)
                      </span>
                      <span className="font-mono text-zinc-800">
                        {preview.result.fixedAllocation.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-zinc-200">
                      <span className="text-zinc-500">
                        Regular Allocation (50%)
                      </span>
                      <span className="font-mono text-zinc-800">
                        {preview.result.regularAllocation.toLocaleString()}
                      </span>
                    </div>
                  </>
                )}

                {preview.result.planCategory === "SWP" && (
                  <div className="flex justify-between py-1 border-b border-zinc-200">
                    <span className="text-zinc-500">
                      Available Balance Credit
                    </span>
                    <span className="font-mono text-zinc-800">
                      {preview.result.availableBalanceCredit.toLocaleString()}
                    </span>
                  </div>
                )}

                <div className="flex justify-between py-1 border-b border-zinc-200">
                  <span className="text-zinc-500">Monthly Reward</span>
                  <span className="font-mono font-bold text-zinc-900">
                    {preview.result.monthlyReward.toLocaleString()} coins
                  </span>
                </div>

                <div className="flex justify-between py-1 border-b border-zinc-200">
                  <span className="text-zinc-500">Last Reward</span>
                  <span className="font-mono font-bold text-zinc-900">
                    {preview.result.lastReward.toLocaleString()} coins
                  </span>
                </div>

                <div className="flex justify-between py-1 border-b border-zinc-200">
                  <span className="text-zinc-500">Duration</span>
                  <span className="text-zinc-800">
                    {preview.result.durationMonths} Months
                  </span>
                </div>

                <div className="flex justify-between py-1 border-b border-zinc-200">
                  <span className="text-zinc-500">ID Closing Date</span>
                  <span className="font-mono text-zinc-800">
                    {preview.result.idClosingDate}
                  </span>
                </div>

                <div className="flex justify-between py-1">
                  <span className="text-zinc-500">Staking End Date</span>
                  <span className="font-mono text-zinc-800">
                    {preview.result.stakingEndDate}
                  </span>
                </div>

                <p className="text-[11px] text-zinc-400 pt-2">
                  Calculated fields are read-only and recomputed authoritatively
                  on the backend.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
