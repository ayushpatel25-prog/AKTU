"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  Clock,
  IndianRupee,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Skeleton,
} from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

interface AdminOverviewData {
  stats: {
    totalStudents: number;
    activeStudents: number;
    approvedStudents: number;
    pendingAccessRequests: number;
    rejectedRequests: number;
    pendingPremiumRequests: number;
    totalVerifiedRevenue: number;
    premiumAiUsers: number;
    totalAiRequests: number;
  };
  recentActivity: {
    id: string;
    action: string;
    entityType: string;
    createdAt: string;
    actor: { name: string; email: string; role: string } | null;
    targetUser: { name: string; email: string } | null;
  }[];
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/dashboard");
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Failed to load admin overview");
        return;
      }
      setData(json.data);
    } catch {
      setError("Network error while loading admin dashboard");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !data) {
    return <ErrorState message={error || "Failed to load data"} onRetry={load} />;
  }

  const s = data.stats;
  const kpis = [
    { label: "Total Registered Students", value: s.totalStudents, icon: Users, color: "text-blue-600" },
    { label: "Active Students", value: s.activeStudents, icon: CheckCircle2, color: "text-emerald-600" },
    { label: "Approved Basic Access", value: s.approvedStudents, icon: CheckCircle2, color: "text-blue-700" },
    { label: "Pending Access Requests", value: s.pendingAccessRequests, icon: Clock, color: "text-amber-600", href: "/admin/payment-requests" },
    { label: "Rejected Requests", value: s.rejectedRequests, icon: XCircle, color: "text-red-600" },
    { label: "Total Verified Revenue", value: `₹${s.totalVerifiedRevenue}`, icon: IndianRupee, color: "text-emerald-600", href: "/admin/reports" },
    { label: "Premium AI Users", value: s.premiumAiUsers, icon: Sparkles, color: "text-indigo-600", href: "/admin/premium-requests" },
    { label: "Total AI Requests", value: s.totalAiRequests, icon: Activity, color: "text-indigo-600", href: "/admin/ai-analytics" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Admin Platform Overview
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Real-time database metrics across students, payments, study materials, and Gemini AI usage.
          </p>
        </div>
        {s.pendingAccessRequests + s.pendingPremiumRequests > 0 && (
          <Link
            href={s.pendingAccessRequests > 0 ? "/admin/payment-requests" : "/admin/premium-requests"}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600"
          >
            {s.pendingAccessRequests} Payment &amp; {s.pendingPremiumRequests} AI Requests Pending
          </Link>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => {
          const content = (
            <Card className="hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">{k.label}</span>
                  <k.icon className={`h-4 w-4 ${k.color}`} />
                </div>
                <p className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">
                  {k.value}
                </p>
              </CardContent>
            </Card>
          );
          return k.href ? (
            <Link key={k.label} href={k.href}>
              {content}
            </Link>
          ) : (
            <div key={k.label}>{content}</div>
          );
        })}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Platform Activity</CardTitle>
            <CardDescription>Live immutable audit log trail</CardDescription>
          </div>
          <Link
            href="/admin/audit-logs"
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            View All Logs
          </Link>
        </CardHeader>
        <CardContent>
          {data.recentActivity.length === 0 ? (
            <p className="text-sm text-slate-500">No recorded activity yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentActivity.map((log) => (
                <div
                  key={log.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <Badge variant="indigo">{log.action}</Badge>
                    <span className="text-slate-700 dark:text-slate-300 font-medium">
                      {log.actor ? `${log.actor.name} (${log.actor.role})` : "System"}
                    </span>
                    {log.targetUser && (
                      <span className="text-slate-500">→ {log.targetUser.email}</span>
                    )}
                  </div>
                  <span className="text-slate-400">{formatDateTime(log.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
