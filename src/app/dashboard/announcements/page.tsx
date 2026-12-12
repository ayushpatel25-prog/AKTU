"use client";

import React, { useEffect, useState } from "react";
import { Megaphone } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  Skeleton,
} from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

interface AnnouncementItem {
  id: string;
  title: string;
  description: string;
  priority: string;
  targetAudience: string;
  publishDate: string;
  expiryDate: string | null;
  targetBranch?: { code: string; name: string } | null;
  targetSemester?: { name: string } | null;
}

export default function StudentAnnouncementsPage() {
  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/student/announcements");
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Failed to load announcements");
        return;
      }
      setItems(json.data.announcements || []);
    } catch {
      setError("Network error while loading announcements");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Megaphone className="h-6 w-6 text-indigo-600" />
          Announcements &amp; AKTU Notices
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Important university updates, exam alerts, and platform announcements for your branch and semester.
        </p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No active announcements"
          description="You are all caught up! New AKTU circulars and platform announcements will appear here."
        />
      ) : (
        <div className="space-y-4">
          {items.map((a) => (
            <Card key={a.id}>
              <CardContent className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{a.title}</h3>
                  <div className="flex items-center gap-2">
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
                    <Badge variant="default">
                      {a.targetAudience === "ALL"
                        ? "All Students"
                        : a.targetBranch
                        ? a.targetBranch.code
                        : a.targetSemester
                        ? a.targetSemester.name
                        : "Premium AI"}
                    </Badge>
                  </div>
                </div>
                <p className="mt-3 text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                  {a.description}
                </p>
                <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-400">
                  <span>Published: {formatDate(a.publishDate)}</span>
                  {a.expiryDate && <span>Valid until: {formatDate(a.expiryDate)}</span>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
