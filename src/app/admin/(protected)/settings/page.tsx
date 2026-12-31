import React from "react";
import { ShieldCheck, Lock, Database, FileSpreadsheet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AdminSettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-950">System Settings</h1>
        <p className="text-sm text-zinc-500">
          Security, Google OAuth, and data isolation architecture overview
        </p>
      </div>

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
