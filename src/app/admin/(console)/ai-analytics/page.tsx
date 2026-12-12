"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, CheckCircle2, DollarSign, Sparkles, Users, XCircle } from "lucide-react";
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

interface AnalyticsPayload {
  summary: {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    totalFreeUsers: number;
    totalPremiumUsers: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    estimatedCostUsd: number;
  };
  dailyUsage: { date: string; success: number; failed: number }[];
  monthlyUsage: { month: string; requests: number; premiumSignups: number }[];
  topUsers: {
    user: { id: string; name: string; email: string; aiPremium: boolean };
    successCount: number;
    inputTokens: number;
    outputTokens: number;
    estimatedCost: number;
  }[];
}

export default function AdminAiAnalyticsPage() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/ai-analytics");
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Failed to load AI analytics");
        return;
      }
      setData(json.data);
    } catch {
      setError("Network error while loading analytics");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) return <Skeleton className="h-96 w-full rounded-2xl" />;
  if (error || !data) return <ErrorState message={error || "Error"} onRetry={load} />;

  const { summary, dailyUsage, monthlyUsage, topUsers } = data;
  const maxDaily = Math.max(1, ...dailyUsage.map((d) => d.success + d.failed));
  const maxMonthly = Math.max(1, ...monthlyUsage.map((m) => m.requests));
  const maxPremiumGrowth = Math.max(1, ...monthlyUsage.map((m) => m.premiumSignups));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-indigo-600" />
          Gemini AI Usage Analytics
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Monitor token consumption, success/failure rates, premium conversions, and estimated API spend.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Card><CardContent className="p-4"><p className="text-xs text-slate-500">Total Requests</p><p className="text-xl font-bold mt-1">{summary.totalRequests}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-500 flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Successful</p><p className="text-xl font-bold mt-1 text-emerald-600">{summary.successfulRequests}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-500 flex items-center gap-1"><XCircle className="h-3.5 w-3.5 text-red-600" /> Failed</p><p className="text-xl font-bold mt-1 text-red-600">{summary.failedRequests}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-500 flex items-center gap-1"><Users className="h-3.5 w-3.5 text-blue-600" /> Free Users</p><p className="text-xl font-bold mt-1">{summary.totalFreeUsers}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-500 flex items-center gap-1"><Sparkles className="h-3.5 w-3.5 text-indigo-600" /> Premium Users</p><p className="text-xl font-bold mt-1 text-indigo-600">{summary.totalPremiumUsers}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-slate-500 flex items-center gap-1"><DollarSign className="h-3.5 w-3.5 text-amber-600" /> Est. Gemini Cost</p><p className="text-xl font-bold mt-1">${summary.estimatedCostUsd.toFixed(4)}</p></CardContent></Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Daily AI Usage (Last 14 Days)</CardTitle>
            <CardDescription>Successful vs failed summarization requests</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-52 flex items-end gap-2 pt-4">
              {dailyUsage.map((d) => {
                const total = d.success + d.failed;
                const heightPct = Math.round((total / maxDaily) * 100);
                return (
                  <div key={d.date} className="flex-1 flex flex-col items-center gap-1 group">
                    <span className="text-[10px] text-slate-500 opacity-0 group-hover:opacity-100">
                      {total}
                    </span>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-t-md h-36 flex items-end overflow-hidden">
                      <div
                        className="w-full bg-blue-600 rounded-t-md transition-all"
                        style={{ height: `${heightPct}%` }}
                        title={`${d.date}: ${d.success} ok, ${d.failed} failed`}
                      />
                    </div>
                    <span className="text-[9px] text-slate-400 rotate-45 origin-left mt-1">
                      {d.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly Usage &amp; Premium User Growth</CardTitle>
            <CardDescription>6-month trend of AI completions and Premium activations</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {monthlyUsage.map((m) => (
              <div key={m.month} className="space-y-1.5 text-xs">
                <div className="flex justify-between font-medium">
                  <span>{m.month}</span>
                  <span className="text-slate-500">
                    {m.requests} summaries • {m.premiumSignups} premium joins
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex gap-1">
                  <div
                    className="h-full bg-indigo-600 rounded-full"
                    style={{ width: `${Math.round((m.requests / maxMonthly) * 100)}%` }}
                  />
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${Math.round((m.premiumSignups / maxPremiumGrowth) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Top Active AI Users */}
      <Card>
        <CardHeader>
          <CardTitle>Most Active AI Users &amp; Token Breakdown</CardTitle>
          <CardDescription>
            Total tokens processed: {summary.totalInputTokens.toLocaleString()} input /{" "}
            {summary.totalOutputTokens.toLocaleString()} output
          </CardDescription>
        </CardHeader>
        <CardContent>
          {topUsers.length === 0 ? (
            <p className="text-sm text-slate-500">No AI usage recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                  <tr>
                    <th className="py-3">Student</th>
                    <th className="py-3">Tier</th>
                    <th className="py-3">Successful Runs</th>
                    <th className="py-3">Input Tokens</th>
                    <th className="py-3">Output Tokens</th>
                    <th className="py-3">Est. Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {topUsers.map((row) => (
                    <tr key={row.user.id}>
                      <td className="py-3">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {row.user.name}
                        </p>
                        <p className="text-slate-500">{row.user.email}</p>
                      </td>
                      <td className="py-3">
                        <Badge variant={row.user.aiPremium ? "indigo" : "default"}>
                          {row.user.aiPremium ? "Premium" : "Free"}
                        </Badge>
                      </td>
                      <td className="py-3 font-semibold">{row.successCount}</td>
                      <td className="py-3">{row.inputTokens.toLocaleString()}</td>
                      <td className="py-3">{row.outputTokens.toLocaleString()}</td>
                      <td className="py-3">${row.estimatedCost.toFixed(5)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
