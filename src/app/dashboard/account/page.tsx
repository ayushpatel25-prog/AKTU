"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, KeyRound, User } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-providers";
import { formatDate, MATERIAL_TYPE_LABELS } from "@/lib/utils";

export default function StudentAccountPage() {
  const { toast } = useApp();
  const [loading, setLoading] = useState(true);
  const [branches, setBranches] = useState<{ id: string; code: string; name: string }[]>([]);
  const [semesters, setSemesters] = useState<{ id: string; name: string }[]>([]);
  const [bookmarks, setBookmarks] = useState<
    {
      id: string;
      title: string;
      materialType: string;
      bookmarkedAt: string;
      subject: { code: string; name: string };
    }[]
  >([]);

  const [profile, setProfile] = useState({
    name: "",
    email: "",
    collegeName: "",
    rollNumber: "",
    branchId: "",
    semesterId: "",
  });

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/academic/hierarchy").then((r) => r.json()),
      fetch("/api/student/bookmarks").then((r) => r.json()),
    ])
      .then(([meJson, hJson, bJson]) => {
        if (meJson?.success) {
          const u = meJson.data.user;
          setProfile({
            name: u.name || "",
            email: u.email || "",
            collegeName: u.collegeName || "",
            rollNumber: u.rollNumber || "",
            branchId: u.branchId || "",
            semesterId: u.semesterId || "",
          });
        }
        if (hJson?.success) {
          setBranches(hJson.data.branches || []);
          setSemesters(hJson.data.semesters || []);
        }
        if (bJson?.success) {
          setBookmarks(bJson.data.bookmarks || []);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profile.name,
          collegeName: profile.collegeName,
          rollNumber: profile.rollNumber,
          branchId: profile.branchId,
          semesterId: profile.semesterId,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Update failed", description: json?.error?.message, variant: "error" });
        return;
      }
      toast({ title: "Profile updated", variant: "success" });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPwd(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CHANGE_PASSWORD", ...passwords }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Password update failed", description: json?.error?.message, variant: "error" });
        return;
      }
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast({ title: "Password updated successfully", variant: "success" });
    } finally {
      setSavingPwd(false);
    }
  }

  if (loading) {
    return <Skeleton className="h-96 w-full rounded-2xl" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Account</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Manage your AKTU academic profile, password, and saved bookmarks.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-4 w-4 text-blue-600" />
              Profile Details
            </CardTitle>
            <CardDescription>Keep your branch and semester up to date</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <Label>Email (Verified)</Label>
                <Input value={profile.email} disabled className="opacity-70" />
              </div>
              <div>
                <Label>Full Name</Label>
                <Input
                  required
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>College Name</Label>
                  <Input
                    required
                    value={profile.collegeName}
                    onChange={(e) => setProfile({ ...profile, collegeName: e.target.value })}
                  />
                </div>
                <div>
                  <Label>AKTU Roll Number</Label>
                  <Input
                    value={profile.rollNumber}
                    onChange={(e) => setProfile({ ...profile, rollNumber: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>Branch</Label>
                  <Select
                    value={profile.branchId}
                    onChange={(e) => setProfile({ ...profile, branchId: e.target.value })}
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} — {b.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Semester</Label>
                  <Select
                    value={profile.semesterId}
                    onChange={(e) => setProfile({ ...profile, semesterId: e.target.value })}
                  >
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? "Saving..." : "Save Profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-indigo-600" />
              Change Password
            </CardTitle>
            <CardDescription>Use a strong password with uppercase, lowercase &amp; numbers</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <Label>Current Password</Label>
                <Input
                  type="password"
                  required
                  value={passwords.currentPassword}
                  onChange={(e) =>
                    setPasswords({ ...passwords, currentPassword: e.target.value })
                  }
                />
              </div>
              <div>
                <Label>New Password</Label>
                <Input
                  type="password"
                  required
                  value={passwords.newPassword}
                  onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                />
              </div>
              <div>
                <Label>Confirm New Password</Label>
                <Input
                  type="password"
                  required
                  value={passwords.confirmPassword}
                  onChange={(e) =>
                    setPasswords({ ...passwords, confirmPassword: e.target.value })
                  }
                />
              </div>
              <Button type="submit" variant="outline" disabled={savingPwd}>
                {savingPwd ? "Updating..." : "Update Password"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Bookmarks */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bookmark className="h-4 w-4 text-amber-500" />
            Bookmarked Study Materials ({bookmarks.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {bookmarks.length === 0 ? (
            <p className="text-sm text-slate-500">
              No bookmarked materials yet. Click the bookmark icon on any note or PYQ to save it here.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {bookmarks.map((b) => (
                <Link
                  key={b.id}
                  href="/dashboard/notes"
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <Badge variant="blue">
                    {MATERIAL_TYPE_LABELS[b.materialType] || b.materialType}
                  </Badge>
                  <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                    {b.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {b.subject.code} — {b.subject.name}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-2">
                    Saved {formatDate(b.bookmarkedAt)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
