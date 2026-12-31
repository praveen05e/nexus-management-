"use client";

import React, { useState } from "react";
import {
  ShieldCheck,
  Lock,
  Database,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PasswordInput } from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";

export default function AdminSettingsPage() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handlePasswordUpdate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentSecret: currentPassword,
          newSecret: newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update password.");
        return;
      }
      setSuccess(data.message || "Admin password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      setError("Network error while updating password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-950">System Settings</h1>
        <p className="text-sm text-zinc-500">
          Update Admin password and review security architecture
        </p>
      </div>

      {/* Update Admin Password */}
      <Card className="max-w-lg">
        <CardHeader className="flex flex-row items-center gap-2">
          <KeyRound className="h-5 w-5 text-zinc-900" />
          <CardTitle>Change Admin Password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordUpdate} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-lg border border-zinc-300 bg-zinc-100 px-3 py-2 text-xs text-zinc-900 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-700">
                Current Password
              </label>
              <PasswordInput
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                autoComplete="current-password"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-700">
                New Password (min 6 characters)
              </label>
              <PasswordInput
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                autoComplete="new-password"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-700">
                Confirm New Password
              </label>
              <PasswordInput
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                autoComplete="new-password"
              />
            </div>

            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update Password"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center gap-2">
            <Lock className="h-5 w-5 text-zinc-900" />
            <CardTitle>Authentication &amp; PIN Hashing</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-zinc-500 space-y-2">
            <p>
              Admin passwords and Leader 4-digit PINs are hashed with{" "}
              <code className="text-zinc-800">bcryptjs</code> (12 rounds) and
              are never stored in plain text.
            </p>
            <p>
              Sessions use signed HTTP-only JWT cookies with automatic lockout
              after 5 consecutive failed attempts.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-zinc-900" />
            <CardTitle>Google Drive Isolation</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-zinc-500 space-y-2">
            <p>
              Each Leader authorizes their own Google account via OAuth 2.0 (
              <code className="text-zinc-800">drive.file</code> scope).
            </p>
            <p>
              Refresh tokens are encrypted at rest with AES-256-GCM. Deleting a
              Leader&apos;s website account never deletes their Google Drive
              files.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2">
            <Database className="h-5 w-5 text-zinc-900" />
            <CardTitle>Immutable Plan Versioning</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-zinc-500 space-y-2">
            <p>
              Updating a plan&apos;s reward percentage creates a new immutable
              version in PostgreSQL. Existing Nexus registrations retain their
              original calculation and version.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-zinc-900" />
            <CardTitle>Credential Handling</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-zinc-500 space-y-2">
            <p>
              Nexus user passwords and email passwords are transmitted directly
              to the Leader&apos;s private Google Sheet and are never logged or
              stored in Supabase.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
