"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { BrandLogo, ThemeToggle } from "@/components/brand/logo";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label } from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-providers";

export default function AdminLoginPage() {
  const router = useRouter();
  const { toast } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, rememberMe: false, portal: "ADMIN" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Admin authentication failed");
        return;
      }
      toast({ title: "Admin session verified", description: "Redirecting to Admin Console.", variant: "success" });
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-slate-900 px-4 py-12">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <div className="rounded-2xl bg-white/95 px-4 py-2">
            <BrandLogo href="/" subtitle="Restricted Admin Console" />
          </div>
        </div>

        <Card className="border-slate-800">
          <CardHeader>
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-wider mb-1">
              <ShieldCheck className="h-4 w-4" />
              Administrator Authorization
            </div>
            <CardTitle className="text-xl">Admin Sign In</CardTitle>
            <CardDescription>
              Authorized administrators only. Public registration is disabled.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30 p-3 text-xs font-medium text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <div>
                <Label htmlFor="admin-email">Admin Email</Label>
                <Input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@aktustudyhub.in"
                />
              </div>

              <div>
                <Label htmlFor="admin-password">Admin Password</Label>
                <Input
                  id="admin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                />
              </div>

              <Button type="submit" variant="secondary" className="w-full" disabled={loading}>
                <ShieldCheck className="h-4 w-4" />
                {loading ? "Verifying..." : "Sign In to Admin Dashboard"}
              </Button>
            </form>

            <div className="mt-5 border-t border-slate-200 dark:border-slate-800 pt-4 text-center">
              <Link href="/login" className="text-xs text-slate-500 hover:underline">
                Not an admin? Go to Student Login
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
