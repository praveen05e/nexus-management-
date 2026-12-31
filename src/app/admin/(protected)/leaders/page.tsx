"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  UserPlus,
  Pencil,
  Trash2,
  Power,
  ExternalLink,
  Loader2,
  X,
  AlertTriangle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";

interface LeaderItem {
  id: string;
  leader_code: string;
  leader_name: string;
  username: string;
  mobile: string;
  email: string;
  status: "active" | "inactive";
  created_at: string;
  google_connection: {
    google_account_email: string | null;
    spreadsheet_id: string | null;
    spreadsheet_url: string | null;
    connection_status: string;
  } | null;
}

export default function AdminLeadersPage() {
  const [leaders, setLeaders] = useState<LeaderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Create Modal
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    leaderName: "",
    username: "",
    mobile: "",
    pin: "",
    email: "",
  });
  const [submitting, setSubmitting] = useState(false);

  // Edit Modal
  const [editing, setEditing] = useState<LeaderItem | null>(null);
  const [editForm, setEditForm] = useState({
    leaderName: "",
    username: "",
    mobile: "",
    email: "",
    pin: "",
  });

  // Delete Confirmation Modal
  const [deleting, setDeleting] = useState<LeaderItem | null>(null);

  const fetchLeaders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/leaders", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load leaders.");
        return;
      }
      setLeaders(data.leaders ?? []);
    } catch {
      setError("Network error loading leaders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/leaders", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Failed to load leaders.");
        } else {
          setLeaders(data.leaders ?? []);
        }
      })
      .catch(() => {
        if (active) setError("Network error loading leaders.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/leaders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create Leader.");
        return;
      }
      setNotice(`Leader "${data.leader.leader_name}" created successfully.`);
      setCreateForm({
        leaderName: "",
        username: "",
        mobile: "",
        pin: "",
        email: "",
      });
      setShowCreate(false);
      await fetchLeaders();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const payload: Record<string, string> = {
        leaderName: editForm.leaderName,
        username: editForm.username,
        mobile: editForm.mobile,
        email: editForm.email,
      };
      if (editForm.pin.trim() !== "") {
        payload.pin = editForm.pin.trim();
      }
      const res = await fetch(`/api/admin/leaders/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update Leader.");
        return;
      }
      setNotice(`Leader "${data.leader.leader_name}" updated.`);
      setEditing(null);
      await fetchLeaders();
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleStatus(leader: LeaderItem) {
    setError("");
    setNotice("");
    const nextStatus = leader.status === "active" ? "inactive" : "active";
    const res = await fetch(`/api/admin/leaders/${leader.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to update status.");
      return;
    }
    setNotice(
      `Leader "${leader.leader_name}" is now ${nextStatus.toUpperCase()}.`
    );
    await fetchLeaders();
  }

  async function confirmDelete() {
    if (!deleting) return;
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/leaders/${deleting.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to delete Leader.");
        return;
      }
      setNotice(data.message);
      setDeleting(null);
      await fetchLeaders();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-950">Leader Management</h1>
          <p className="text-sm text-zinc-500">
            Create and manage Leader accounts, login PINs, and Google Sheet
            connections
          </p>
        </div>

        <Button onClick={() => setShowCreate(true)}>
          <UserPlus className="h-4 w-4" />
          Add Leader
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

      <Card>
        <CardHeader>
          <CardTitle>Registered Leaders ({leaders.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="p-10 flex items-center justify-center gap-2 text-zinc-500 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading Leaders...
            </div>
          ) : leaders.length === 0 ? (
            <div className="p-10 text-center text-sm text-zinc-500">
              No Leaders created yet. Click &ldquo;Add Leader&rdquo; to create
              the first Leader account.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="px-4 py-3">Leader ID</th>
                  <th className="px-4 py-3">Leader Name</th>
                  <th className="px-4 py-3">Username</th>
                  <th className="px-4 py-3">Mobile</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Google Status</th>
                  <th className="px-4 py-3">Spreadsheet</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {leaders.map((leader) => {
                  const gStatus =
                    leader.google_connection?.connection_status ??
                    "disconnected";
                  const isConnected = gStatus === "connected";

                  return (
                    <tr
                      key={leader.id}
                      className="hover:bg-zinc-50 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-zinc-900">
                        {leader.leader_code}
                      </td>
                      <td className="px-4 py-3 font-medium text-zinc-950">
                        {leader.leader_name}
                      </td>
                      <td className="px-4 py-3 text-zinc-700">
                        @{leader.username}
                      </td>
                      <td className="px-4 py-3 text-zinc-700">
                        {leader.mobile}
                      </td>
                      <td className="px-4 py-3 text-zinc-700">
                        {leader.email}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            leader.status === "active" ? "success" : "warning"
                          }
                        >
                          {leader.status === "active" ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={isConnected ? "info" : "neutral"}>
                          {isConnected ? "Connected" : "Disconnected"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        {leader.google_connection?.spreadsheet_url ? (
                          <a
                            href={leader.google_connection.spreadsheet_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-zinc-900 hover:underline"
                          >
                            View Sheet
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-zinc-400">
                            Not created
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-500">
                        {new Date(leader.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Edit Leader"
                            onClick={() => {
                              setEditing(leader);
                              setEditForm({
                                leaderName: leader.leader_name,
                                username: leader.username,
                                mobile: leader.mobile,
                                email: leader.email,
                                pin: "",
                              });
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            title={
                              leader.status === "active"
                                ? "Deactivate Leader"
                                : "Activate Leader"
                            }
                            onClick={() => toggleStatus(leader)}
                          >
                            <Power
                              className={`h-3.5 w-3.5 ${
                                leader.status === "active"
                                  ? "text-zinc-700"
                                  : "text-zinc-900"
                              }`}
                            />
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            title="Delete Leader"
                            onClick={() => setDeleting(leader)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Create Leader Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-md">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Add New Leader</CardTitle>
              <button
                onClick={() => setShowCreate(false)}
                className="text-zinc-500 hover:text-zinc-950"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Leader Name
                  </label>
                  <Input
                    required
                    value={createForm.leaderName}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        leaderName: e.target.value,
                      })
                    }
                    placeholder="e.g. Rahul Sharma"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Username (Manual &amp; Unique)
                  </label>
                  <Input
                    required
                    value={createForm.username}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, username: e.target.value })
                    }
                    placeholder="e.g. rahul_nexus"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Mobile Number
                  </label>
                  <Input
                    required
                    value={createForm.mobile}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, mobile: e.target.value })
                    }
                    placeholder="e.g. +91 9876543210"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Four-Digit Login PIN
                  </label>
                  <PasswordInput
                    required
                    inputMode="numeric"
                    maxLength={4}
                    pattern="\d{4}"
                    value={createForm.pin}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        pin: e.target.value.replace(/\D/g, "").slice(0, 4),
                      })
                    }
                    placeholder="4 digits (e.g. 4829)"
                    className="font-mono tracking-widest"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Email Address
                  </label>
                  <Input
                    required
                    type="email"
                    value={createForm.email}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, email: e.target.value })
                    }
                    placeholder="leader@example.com"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setShowCreate(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Creating..." : "Create Leader"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Edit Leader Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-md">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Edit Leader ({editing.leader_code})</CardTitle>
              <button
                onClick={() => setEditing(null)}
                className="text-zinc-500 hover:text-zinc-950"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleEdit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Leader Name
                  </label>
                  <Input
                    required
                    value={editForm.leaderName}
                    onChange={(e) =>
                      setEditForm({ ...editForm, leaderName: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Username
                  </label>
                  <Input
                    required
                    value={editForm.username}
                    onChange={(e) =>
                      setEditForm({ ...editForm, username: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Mobile Number
                  </label>
                  <Input
                    required
                    value={editForm.mobile}
                    onChange={(e) =>
                      setEditForm({ ...editForm, mobile: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Email Address
                  </label>
                  <Input
                    required
                    type="email"
                    value={editForm.email}
                    onChange={(e) =>
                      setEditForm({ ...editForm, email: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Reset 4-Digit PIN (leave blank to keep current)
                  </label>
                  <PasswordInput
                    inputMode="numeric"
                    maxLength={4}
                    pattern="\d{4}"
                    value={editForm.pin}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        pin: e.target.value.replace(/\D/g, "").slice(0, 4),
                      })
                    }
                    placeholder="Optional new 4-digit PIN"
                    className="font-mono tracking-widest"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setEditing(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-md border-red-200">
            <CardHeader className="flex flex-row items-center gap-2 text-red-700">
              <AlertTriangle className="h-5 w-5" />
              <CardTitle>Confirm Leader Account Deletion</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-zinc-700">
              <p>
                Are you sure you want to delete{" "}
                <strong className="text-zinc-950">{deleting.leader_name}</strong> (@
                {deleting.username})?
              </p>
              <div className="rounded-xl border border-zinc-300 bg-zinc-100 p-3 text-xs text-emerald-200">
                Their website access will be removed immediately, but{" "}
                <strong>
                  their Google Drive spreadsheet and all existing Nexus records
                  will be preserved
                </strong>
                .
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  onClick={() => setDeleting(null)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  onClick={confirmDelete}
                  disabled={submitting}
                >
                  {submitting ? "Deleting..." : "Delete Website Account"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
