"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Plus,
  Pencil,
  Archive,
  History,
  Power,
  Loader2,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import type { PlanCategory, PlanVersion, StakingTier } from "@/types/database";

interface PlanItem {
  id: string;
  plan_name: string;
  plan_category: PlanCategory;
  duration_months: number;
  status: "active" | "inactive" | "archived";
  current_version: number;
  current_version_data: PlanVersion | null;
  versions: PlanVersion[];
}

export default function AdminPlansPage() {
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [historyPlan, setHistoryPlan] = useState<PlanItem | null>(null);
  const [editingPlan, setEditingPlan] = useState<PlanItem | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [editForm, setEditForm] = useState({
    planName: "",
    fixedPercentage: 0,
    regularPercentage: 0,
    availableBalancePercentage: 0,
    selfStakingPercentage: 0,
    tiers: [] as StakingTier[],
  });

  const [createForm, setCreateForm] = useState({
    planName: "",
    planCategory: "BVS" as PlanCategory,
    durationMonths: 36,
    fixedPercentage: 50,
    regularPercentage: 50,
    availableBalancePercentage: 150,
    selfStakingPercentage: 30,
    minAmount: 5000,
    maxAmount: "" as string,
    fixedMaturityPct: 200,
    regularMonthlyPct: 2.4,
  });

  const fetchPlans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/plans", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load plans.");
        return;
      }
      setPlans(data.plans ?? []);
    } catch {
      setError("Network error loading plans.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/plans", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Failed to load plans.");
        } else {
          setPlans(data.plans ?? []);
        }
      })
      .catch(() => {
        if (active) setError("Network error loading plans.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function openEdit(plan: PlanItem) {
    const v = plan.current_version_data;
    setEditingPlan(plan);
    setEditForm({
      planName: plan.plan_name,
      fixedPercentage: Number(v?.fixed_percentage ?? 0),
      regularPercentage: Number(v?.regular_percentage ?? 0),
      availableBalancePercentage: Number(v?.available_balance_percentage ?? 0),
      selfStakingPercentage: Number(v?.self_staking_percentage ?? 0),
      tiers: JSON.parse(JSON.stringify(v?.staking_tier_configuration ?? [])),
    });
  }

  async function handleSaveNewVersion(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPlan) return;
    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const res = await fetch(`/api/admin/plans/${editingPlan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planName: editForm.planName,
          createNewVersion: true,
          fixedPercentage: Number(editForm.fixedPercentage),
          regularPercentage: Number(editForm.regularPercentage),
          availableBalancePercentage: Number(
            editForm.availableBalancePercentage
          ),
          selfStakingPercentage: Number(editForm.selfStakingPercentage),
          stakingTierConfiguration: editForm.tiers,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update plan.");
        return;
      }
      setNotice(
        `Created Version ${data.plan.current_version} for "${data.plan.plan_name}". Existing registrations remain on their original version.`
      );
      setEditingPlan(null);
      await fetchPlans();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreatePlan(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    const isSwp = createForm.planCategory === "SWP";
    const tiers: StakingTier[] = isSwp
      ? [{ min: 1, max: null, fixedMaturityPct: 0, regularMonthlyPct: 0 }]
      : [
          {
            min: Number(createForm.minAmount),
            max:
              createForm.maxAmount.trim() === ""
                ? null
                : Number(createForm.maxAmount),
            fixedMaturityPct: Number(createForm.fixedMaturityPct),
            regularMonthlyPct: Number(createForm.regularMonthlyPct),
          },
        ];

    try {
      const res = await fetch("/api/admin/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planName: createForm.planName,
          planCategory: createForm.planCategory,
          durationMonths: Number(createForm.durationMonths),
          fixedPercentage: isSwp ? 0 : Number(createForm.fixedPercentage),
          regularPercentage: isSwp ? 0 : Number(createForm.regularPercentage),
          availableBalancePercentage: isSwp
            ? Number(createForm.availableBalancePercentage)
            : 0,
          selfStakingPercentage: isSwp
            ? Number(createForm.selfStakingPercentage)
            : 0,
          stakingTierConfiguration: tiers,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create plan.");
        return;
      }
      setNotice(`Plan "${data.plan.plan_name}" created (v1).`);
      setShowCreate(false);
      await fetchPlans();
    } finally {
      setSubmitting(false);
    }
  }

  async function togglePlanStatus(plan: PlanItem) {
    const nextStatus = plan.status === "active" ? "inactive" : "active";
    const res = await fetch(`/api/admin/plans/${plan.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setNotice(`Plan "${plan.plan_name}" marked ${nextStatus}.`);
      await fetchPlans();
    }
  }

  async function archivePlan(plan: PlanItem) {
    const res = await fetch(`/api/admin/plans/${plan.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setNotice(
        `Plan "${plan.plan_name}" archived. Historical versions are preserved.`
      );
      await fetchPlans();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-950">Plan Management</h1>
          <p className="text-sm text-zinc-500">
            Configure SWP, BVS, and BVS-FD staking plans. Updates create
            immutable versions for future registrations only.
          </p>
        </div>

        <Button onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4" />
          Create Plan
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-zinc-300 bg-zinc-100 px-4 py-3 text-sm text-zinc-900">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="p-10 flex items-center justify-center gap-2 text-zinc-500 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading plans...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {plans.map((plan) => {
            const v = plan.current_version_data;
            return (
              <Card key={plan.id}>
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle>{plan.plan_name}</CardTitle>
                      <Badge variant="info">v{plan.current_version}</Badge>
                      <Badge
                        variant={
                          plan.status === "active"
                            ? "success"
                            : plan.status === "inactive"
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {plan.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      Category: {plan.plan_category} &bull; Duration:{" "}
                      {plan.duration_months} Months
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      title="Version History"
                      onClick={() => setHistoryPlan(plan)}
                    >
                      <History className="h-4 w-4" />
                    </Button>
                    {plan.status !== "archived" && (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Edit & Create New Version"
                          onClick={() => openEdit(plan)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Toggle Active/Inactive"
                          onClick={() => togglePlanStatus(plan)}
                        >
                          <Power className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Archive Plan"
                          onClick={() => archivePlan(plan)}
                        >
                          <Archive className="h-4 w-4 text-red-600" />
                        </Button>
                      </>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 text-xs">
                  {plan.plan_category === "SWP" ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3">
                        <span className="text-zinc-500">
                          Available Balance Credit
                        </span>
                        <p className="text-base font-semibold text-zinc-950 mt-0.5">
                          {v?.available_balance_percentage}%
                        </p>
                      </div>
                      <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3">
                        <span className="text-zinc-500">
                          Self-Staking Balance
                        </span>
                        <p className="text-base font-semibold text-zinc-950 mt-0.5">
                          {v?.self_staking_percentage}%
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-3">
                        <Badge variant="neutral">
                          Fixed Allocation: {v?.fixed_percentage}%
                        </Badge>
                        <Badge variant="neutral">
                          Regular Allocation: {v?.regular_percentage}%
                        </Badge>
                      </div>

                      <div className="overflow-x-auto rounded-xl border border-zinc-200">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-zinc-100 text-zinc-500">
                            <tr>
                              <th className="px-3 py-2">Volume Range</th>
                              <th className="px-3 py-2">Fixed Maturity %</th>
                              <th className="px-3 py-2">Regular Monthly %</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-200">
                            {(v?.staking_tier_configuration ?? []).map(
                              (tier, idx) => (
                                <tr key={idx}>
                                  <td className="px-3 py-2 font-mono text-zinc-800">
                                    {tier.min.toLocaleString()} –{" "}
                                    {tier.max !== null
                                      ? tier.max.toLocaleString()
                                      : "∞"}
                                  </td>
                                  <td className="px-3 py-2 text-zinc-900 font-semibold">
                                    {tier.fixedMaturityPct}%
                                  </td>
                                  <td className="px-3 py-2 text-zinc-900 font-semibold">
                                    {tier.regularMonthlyPct}%
                                  </td>
                                </tr>
                              )
                            )}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit & New Version Modal */}
      {editingPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto">
          <Card className="w-full max-w-2xl my-8">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>
                  Update {editingPlan.plan_name} (Creates v
                  {editingPlan.current_version + 1})
                </CardTitle>
                <p className="text-xs text-zinc-700 mt-1">
                  Changes apply only to future Nexus user registrations.
                </p>
              </div>
              <button
                onClick={() => setEditingPlan(null)}
                className="text-zinc-500 hover:text-zinc-950"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveNewVersion} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Plan Name
                  </label>
                  <Input
                    required
                    value={editForm.planName}
                    onChange={(e) =>
                      setEditForm({ ...editForm, planName: e.target.value })
                    }
                  />
                </div>

                {editingPlan.plan_category === "SWP" ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-700">
                        Available Balance %
                      </label>
                      <Input
                        type="number"
                        step="0.01"
                        value={editForm.availableBalancePercentage}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            availableBalancePercentage: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-700">
                        Self-Staking %
                      </label>
                      <Input
                        type="number"
                        step="0.01"
                        value={editForm.selfStakingPercentage}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            selfStakingPercentage: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-zinc-700">
                          Fixed Allocation %
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          value={editForm.fixedPercentage}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              fixedPercentage: Number(e.target.value),
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-zinc-700">
                          Regular Allocation %
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          value={editForm.regularPercentage}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              regularPercentage: Number(e.target.value),
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-zinc-700">
                          Volume Tiers
                        </label>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            setEditForm({
                              ...editForm,
                              tiers: [
                                ...editForm.tiers,
                                {
                                  min: 0,
                                  max: null,
                                  fixedMaturityPct: 0,
                                  regularMonthlyPct: 0,
                                },
                              ],
                            })
                          }
                        >
                          + Add Tier
                        </Button>
                      </div>

                      {editForm.tiers.map((tier, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center rounded-lg border border-zinc-200 p-2 sm:border-0 sm:p-0"
                        >
                          <Input
                            type="number"
                            placeholder="Min"
                            value={tier.min}
                            onChange={(e) => {
                              const next = [...editForm.tiers];
                              next[idx].min = Number(e.target.value);
                              setEditForm({ ...editForm, tiers: next });
                            }}
                          />
                          <Input
                            type="number"
                            placeholder="Max (empty=∞)"
                            value={tier.max ?? ""}
                            onChange={(e) => {
                              const next = [...editForm.tiers];
                              next[idx].max =
                                e.target.value === ""
                                  ? null
                                  : Number(e.target.value);
                              setEditForm({ ...editForm, tiers: next });
                            }}
                          />
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Fixed %"
                            value={tier.fixedMaturityPct}
                            onChange={(e) => {
                              const next = [...editForm.tiers];
                              next[idx].fixedMaturityPct = Number(
                                e.target.value
                              );
                              setEditForm({ ...editForm, tiers: next });
                            }}
                          />
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Reg %"
                            value={tier.regularMonthlyPct}
                            onChange={(e) => {
                              const next = [...editForm.tiers];
                              next[idx].regularMonthlyPct = Number(
                                e.target.value
                              );
                              setEditForm({ ...editForm, tiers: next });
                            }}
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              const next = editForm.tiers.filter(
                                (_, i) => i !== idx
                              );
                              setEditForm({ ...editForm, tiers: next });
                            }}
                          >
                            Remove
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setEditingPlan(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting
                      ? "Saving..."
                      : `Publish Version ${editingPlan.current_version + 1}`}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Create Plan Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-lg">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Create New Plan</CardTitle>
              <button
                onClick={() => setShowCreate(false)}
                className="text-zinc-500 hover:text-zinc-950"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreatePlan} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Plan Name
                  </label>
                  <Input
                    required
                    value={createForm.planName}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, planName: e.target.value })
                    }
                    placeholder="e.g. BVS - 3 Years"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-zinc-700">
                      Category
                    </label>
                    <Select
                      value={createForm.planCategory}
                      onChange={(e) => {
                        const cat = e.target.value as PlanCategory;
                        setCreateForm({
                          ...createForm,
                          planCategory: cat,
                          durationMonths: cat === "SWP" ? 18 : 36,
                          fixedPercentage:
                            cat === "BVS-FD" ? 100 : cat === "BVS" ? 50 : 0,
                          regularPercentage: cat === "BVS" ? 50 : 0,
                        });
                      }}
                    >
                      <option value="SWP">SWP</option>
                      <option value="BVS">BVS</option>
                      <option value="BVS-FD">BVS-FD</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-zinc-700">
                      Duration (Months)
                    </label>
                    <Input
                      type="number"
                      required
                      min={1}
                      value={createForm.durationMonths}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          durationMonths: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                </div>

                {createForm.planCategory === "SWP" ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-700">
                        Available Balance %
                      </label>
                      <Input
                        type="number"
                        step="0.01"
                        required
                        value={createForm.availableBalancePercentage}
                        onChange={(e) =>
                          setCreateForm({
                            ...createForm,
                            availableBalancePercentage: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-700">
                        Self-Staking %
                      </label>
                      <Input
                        type="number"
                        step="0.01"
                        required
                        value={createForm.selfStakingPercentage}
                        onChange={(e) =>
                          setCreateForm({
                            ...createForm,
                            selfStakingPercentage: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-zinc-700">
                          Monthly Reward %
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          required
                          value={createForm.regularMonthlyPct}
                          onChange={(e) =>
                            setCreateForm({
                              ...createForm,
                              regularMonthlyPct: Number(e.target.value),
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-zinc-700">
                          Fixed Maturity %
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          required
                          value={createForm.fixedMaturityPct}
                          onChange={(e) =>
                            setCreateForm({
                              ...createForm,
                              fixedMaturityPct: Number(e.target.value),
                            })
                          }
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-zinc-700">
                          Min Staking Coins
                        </label>
                        <Input
                          type="number"
                          required
                          value={createForm.minAmount}
                          onChange={(e) =>
                            setCreateForm({
                              ...createForm,
                              minAmount: Number(e.target.value),
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-zinc-700">
                          Max Coins (blank = unlimited)
                        </label>
                        <Input
                          type="number"
                          placeholder="Unlimited"
                          value={createForm.maxAmount}
                          onChange={(e) =>
                            setCreateForm({
                              ...createForm,
                              maxAmount: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setShowCreate(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Creating..." : "Create Plan"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Version History Modal */}
      {historyPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-xl max-h-[80vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>
                Version History &mdash; {historyPlan.plan_name}
              </CardTitle>
              <button
                onClick={() => setHistoryPlan(null)}
                className="text-zinc-500 hover:text-zinc-950"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent className="space-y-3">
              {historyPlan.versions.map((ver) => (
                <div
                  key={ver.id}
                  className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <Badge
                      variant={
                        ver.version_number === historyPlan.current_version
                          ? "success"
                          : "neutral"
                      }
                    >
                      Version {ver.version_number}
                      {ver.version_number === historyPlan.current_version &&
                        " (Current)"}
                    </Badge>
                    <span className="text-zinc-400">
                      {new Date(ver.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-zinc-700">
                    Fixed: {ver.fixed_percentage}% | Regular:{" "}
                    {ver.regular_percentage}% | Available:{" "}
                    {ver.available_balance_percentage}% | Self-Staking:{" "}
                    {ver.self_staking_percentage}%
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
