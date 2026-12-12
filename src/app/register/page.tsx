"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { BrandLogo, ThemeToggle } from "@/components/brand/logo";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-providers";

interface BranchOption {
  id: string;
  name: string;
  code: string;
}

interface SemesterOption {
  id: string;
  name: string;
  number: number;
}

export default function StudentRegisterPage() {
  const router = useRouter();
  const { toast } = useApp();
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [semesters, setSemesters] = useState<SemesterOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    collegeName: "",
    rollNumber: "",
    branchId: "",
    semesterId: "",
  });

  useEffect(() => {
    fetch("/api/academic/hierarchy")
      .then((r) => r.json())
      .then((json) => {
        if (json?.success) {
          setBranches(json.data.branches || []);
          setSemesters(json.data.semesters || []);
          setForm((prev) => ({
            ...prev,
            branchId: json.data.branches?.[0]?.id || "",
            semesterId: json.data.semesters?.[0]?.id || "",
          }));
        }
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Registration failed");
        return;
      }
      toast({
        title: "Account created!",
        description: "Welcome to AKTU Study Hub. You have 4 free AI summaries ready.",
        variant: "success",
      });
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-slate-50 dark:bg-slate-950 px-4 py-10">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="mx-auto w-full max-w-lg space-y-6">
        <div className="flex justify-center">
          <BrandLogo subtitle="Student Registration" />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Create Your Student Account</CardTitle>
            <CardDescription>
              Join AKTU Study Hub to access B.Tech notes, PYQs, and Gemini AI exam summaries.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30 p-3 text-xs font-medium text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="name">Full Name *</Label>
                  <Input
                    id="name"
                    required
                    placeholder="Aarav Sharma"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="email">Email Address *</Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    placeholder="aarav@example.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="collegeName">College Name *</Label>
                  <Input
                    id="collegeName"
                    required
                    placeholder="IET Lucknow / KIET / JSS"
                    value={form.collegeName}
                    onChange={(e) => setForm({ ...form, collegeName: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="rollNumber">University Roll No. (Optional)</Label>
                  <Input
                    id="rollNumber"
                    placeholder="2200520100045"
                    value={form.rollNumber}
                    onChange={(e) => setForm({ ...form, rollNumber: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="branchId">Engineering Branch *</Label>
                  <Select
                    id="branchId"
                    required
                    value={form.branchId}
                    onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                  >
                    <option value="">Select branch</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} — {b.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="semesterId">Current Semester *</Label>
                  <Select
                    id="semesterId"
                    required
                    value={form.semesterId}
                    onChange={(e) => setForm({ ...form, semesterId: e.target.value })}
                  >
                    <option value="">Select semester</option>
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="password">Password *</Label>
                  <Input
                    id="password"
                    type="password"
                    required
                    placeholder="Min 8 chars, 1 upper, 1 number"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="confirmPassword">Confirm Password *</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    required
                    placeholder="Re-enter password"
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                <UserPlus className="h-4 w-4" />
                {loading ? "Creating Account..." : "Create Student Account"}
              </Button>
            </form>

            <p className="mt-5 border-t border-slate-200 dark:border-slate-800 pt-4 text-center text-xs text-slate-600 dark:text-slate-400">
              Already registered?{" "}
              <Link href="/login" className="font-semibold text-blue-700 dark:text-blue-400 hover:underline">
                Sign in here
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
