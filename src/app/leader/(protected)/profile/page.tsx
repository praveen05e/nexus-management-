"use client";

import React, { useEffect, useState } from "react";
import { UserCircle, Loader2, KeyRound, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PasswordInput } from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";

interface ProfileData {
  leader_code: string;
  leader_name: string;
  username: string;
  mobile: string;
  email: string;
  status: string;
  created_at: string;
}

export default function LeaderProfilePage() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinLoading, setPinLoading] = useState(false);
  const [pinError, setPinError] = useState("");
  const [pinSuccess, setPinSuccess] = useState("");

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

  async function handlePinUpdate(e: React.FormEvent) {
    e.preventDefault();
    setPinError("");
    setPinSuccess("");

    if (newPin !== confirmPin) {
      setPinError("New PIN and confirmation do not match.");
      return;
    }

    setPinLoading(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentSecret: currentPin,
          newSecret: newPin,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPinError(data.error || "Failed to update PIN.");
        return;
      }
      setPinSuccess(data.message || "4-digit PIN updated successfully.");
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
    } catch {
      setPinError("Network error while updating PIN.");
    } finally {
      setPinLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-zinc-500 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading profile...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-zinc-950">
          Profile &amp; Settings
        </h1>
        <p className="text-sm text-zinc-500">
          Your account details and 4-digit login PIN settings
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <UserCircle className="h-5 w-5 text-zinc-900" />
          <CardTitle>{profile?.leader_name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between py-2 border-b border-zinc-200">
            <span className="text-zinc-500">Leader ID</span>
            <span className="font-mono text-zinc-900">
              {profile?.leader_code}
            </span>
          </div>
          <div className="flex justify-between py-2 border-b border-zinc-200">
            <span className="text-zinc-500">Username</span>
            <span className="text-zinc-950">@{profile?.username}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-zinc-200">
            <span className="text-zinc-500">Mobile</span>
            <span className="text-zinc-950">{profile?.mobile}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-zinc-200">
            <span className="text-zinc-500">Email</span>
            <span className="text-zinc-950">{profile?.email}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-zinc-200">
            <span className="text-zinc-500">Account Status</span>
            <Badge variant="success">{profile?.status}</Badge>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-zinc-500">Created Date</span>
            <span className="text-zinc-700">
              {profile?.created_at
                ? new Date(profile.created_at).toLocaleDateString()
                : "—"}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <KeyRound className="h-5 w-5 text-zinc-900" />
          <CardTitle>Change 4-Digit Login PIN</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePinUpdate} className="space-y-4">
            {pinError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {pinError}
              </div>
            )}
            {pinSuccess && (
              <div className="rounded-lg border border-zinc-300 bg-zinc-100 px-3 py-2 text-xs text-zinc-900 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{pinSuccess}</span>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-700">
                Current 4-Digit PIN
              </label>
              <PasswordInput
                required
                inputMode="numeric"
                maxLength={4}
                pattern="\d{4}"
                value={currentPin}
                onChange={(e) =>
                  setCurrentPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="••••"
                className="font-mono tracking-widest"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-700">
                New 4-Digit PIN
              </label>
              <PasswordInput
                required
                inputMode="numeric"
                maxLength={4}
                pattern="\d{4}"
                value={newPin}
                onChange={(e) =>
                  setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="••••"
                className="font-mono tracking-widest"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-700">
                Confirm New 4-Digit PIN
              </label>
              <PasswordInput
                required
                inputMode="numeric"
                maxLength={4}
                pattern="\d{4}"
                value={confirmPin}
                onChange={(e) =>
                  setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="••••"
                className="font-mono tracking-widest"
              />
            </div>

            <Button type="submit" disabled={pinLoading}>
              {pinLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Updating PIN...
                </>
              ) : (
                "Update Login PIN"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
