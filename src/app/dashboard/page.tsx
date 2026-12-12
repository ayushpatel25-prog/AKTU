"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Clock,
  Megaphone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Skeleton,
} from "@/components/ui/primitives";
import { formatDate, MATERIAL_TYPE_LABELS } from "@/lib/utils";

interface DashboardPayload {
  user: {
    name: string;
    email: string;
    effectiveBasicAccess: boolean;
    aiPremium: boolean;
    branch?: { code: string; name: string } | null;
    semester?: { name: string } | null;
  };
  recentMaterials: {
    id: string;
    title: string;
    materialType: string;
    fileFormat: string;
    createdAt: string;
    subject: { code: string; name: string };
    semester: { name: string };
  }[];
  recentlyViewed: {
    id: string;
    title: string;
    materialType: string;
    viewedAt: string;
    subject: { code: string; name: string };
  }[];
  aiQuota: {
    isPremium: boolean;
    freeLimit: number;
    freeUsed: number;
    remainingFree: number | null;
  };
  announcements: {
    id: string;
    title: string;
    description: string;
    priority: string;
    publishDate: string;
  }[];
  bookmarkCount: number;
}

export default function StudentOverviewPage() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/student/dashboard");
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Failed to load dashboard");
        return;
      }
      setData(json.data);
    } catch {
      setError("Network error while loading dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return <ErrorState message={error || "Unable to load overview"} onRetry={loadDashboard} />;
  }

  const { user, aiQuota, recentMaterials, recentlyViewed, announcements, bookmarkCount } = data;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <Card className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
        <CardContent className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Welcome back to AKTU Study Hub
            </p>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
              Hello, {user.name}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {user.branch?.name || "B.Tech"} • {user.semester?.name || "AKTU Student"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/dashboard/notes">
              <Button variant="primary">
                <BookOpen className="h-4 w-4" />
                Browse Notes
              </Button>
            </Link>
            <Link href="/dashboard/ai-summarizer">
              <Button variant="secondary">
                <Sparkles className="h-4 w-4" />
                Open AI Summarizer
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Status KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase">Basic Access</span>
              <ShieldCheck className="h-4 w-4 text-blue-600" />
            </div>
            <div className="mt-2">
              <Badge variant={user.effectiveBasicAccess ? "success" : "warning"}>
                {user.effectiveBasicAccess ? "Active (Unlocked)" : "Not Active"}
              </Badge>
            </div>
            <Link
              href="/dashboard/requests"
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
            >
              {user.effectiveBasicAccess ? "View membership" : "Unlock for ₹20"}{" "}
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase">AI Premium</span>
              <Sparkles className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-2">
              <Badge variant={user.aiPremium ? "indigo" : "default"}>
                {user.aiPremium ? "Premium Active" : "Free Tier"}
              </Badge>
            </div>
            <Link
              href="/dashboard/requests"
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {user.aiPremium ? "Fair-use active" : "Request Premium AI"}{" "}
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase">
                AI Attempts Left
              </span>
              <Sparkles className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {aiQuota.isPremium ? "Unlimited*" : `${aiQuota.remainingFree ?? 0} / ${aiQuota.freeLimit}`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {aiQuota.isPremium ? "Subject to daily fair-use" : `Used ${aiQuota.freeUsed} free summaries`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase">Saved Bookmarks</span>
              <BookOpen className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{bookmarkCount}</p>
            <Link
              href="/dashboard/account"
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
            >
              Manage bookmarks <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Columns */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Uploaded Materials */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Uploaded Materials</CardTitle>
              <CardDescription>Latest resources published for your branch</CardDescription>
            </div>
            <Link
              href="/dashboard/notes"
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
            >
              View All
            </Link>
          </CardHeader>
          <CardContent>
            {recentMaterials.length === 0 ? (
              <EmptyState
                title="No materials uploaded yet"
                description="Materials uploaded by admins for your branch will appear here."
              />
            ) : (
              <div className="space-y-3">
                {recentMaterials.map((m) => (
                  <Link
                    key={m.id}
                    href="/dashboard/notes"
                    className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-slate-800 p-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {m.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {m.subject.code} • {MATERIAL_TYPE_LABELS[m.materialType] || m.materialType}
                      </p>
                    </div>
                    <Badge variant="blue">{m.fileFormat}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recently Viewed Resources */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-slate-500" />
              Recently Viewed Resources
            </CardTitle>
            <CardDescription>Pick up right where you left off</CardDescription>
          </CardHeader>
          <CardContent>
            {recentlyViewed.length === 0 ? (
              <EmptyState
                title="No recently viewed resources"
                description="Open any PDF note or PYQ to build your quick-access study history."
              />
            ) : (
              <div className="space-y-3">
                {recentlyViewed.map((rv) => (
                  <Link
                    key={rv.id}
                    href="/dashboard/notes"
                    className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-slate-800 p-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {rv.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {rv.subject.code} • Viewed {formatDate(rv.viewedAt)}
                      </p>
                    </div>
                    <Badge>{MATERIAL_TYPE_LABELS[rv.materialType] || rv.materialType}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Announcements */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-indigo-600" />
              Latest Announcements
            </CardTitle>
            <CardDescription>University &amp; platform updates for you</CardDescription>
          </div>
          <Link
            href="/dashboard/announcements"
            className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
          >
            All Notices
          </Link>
        </CardHeader>
        <CardContent>
          {announcements.length === 0 ? (
            <p className="text-sm text-slate-500">No active announcements at the moment.</p>
          ) : (
            <div className="space-y-3">
              {announcements.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {a.title}
                    </h4>
                    <Badge
                      variant={
                        a.priority === "URGENT"
                          ? "danger"
                          : a.priority === "HIGH"
                          ? "warning"
                          : "blue"
                      }
                    >
                      {a.priority}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 whitespace-pre-line">
                    {a.description}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-2">
                    Published {formatDate(a.publishDate)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
