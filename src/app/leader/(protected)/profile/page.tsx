"use client";

import React, { useEffect, useState } from "react";
import { UserCircle, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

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

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/leader/profile", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setProfile(data.profile);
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
        Loading profile...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-zinc-950">Leader Profile</h1>
        <p className="text-sm text-zinc-500">
          Your account details managed by the Administrator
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
    </div>
  );
}
