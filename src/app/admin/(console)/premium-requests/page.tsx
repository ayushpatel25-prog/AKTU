"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Sparkles, X } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-providers";
import { formatDateTime } from "@/lib/utils";

interface PremiumRequestRow {
  id: string;
  status: string;
  requestNote: string | null;
  adminNote: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    basicAccess: boolean;
    aiPremium: boolean;
    branch: { code: string } | null;
    semester: { name: string } | null;
    _count: { aiUsages: number };
  };
}

export default function AdminPremiumRequestsPage() {
  const { toast } = useApp();
  const [requests, setRequests] = useState<PremiumRequestRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (statusFilter) sp.set("status", statusFilter);
      const res = await fetch(`/api/admin/premium-requests?${sp.toString()}`);
      const json = await res.json();
      if (json?.success) setRequests(json.data.requests || []);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleReview(id: string, status: "APPROVED" | "REJECTED") {
    const res = await fetch(`/api/admin/premium-requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, adminNote: notes[id] || "" }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ title: "Review failed", description: json?.error?.message, variant: "error" });
      return;
    }
    toast({ title: `Premium AI request ${status.toLowerCase()}`, variant: "success" });
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-indigo-600" />
            Premium AI Access Requests
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Approve or reject student upgrades from the 4-summary free tier to Premium AI.
          </p>
        </div>
        <Select
          className="sm:w-48"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Requests</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </Select>
      </div>

      {loading ? (
        <Skeleton className="h-64 w-full rounded-2xl" />
      ) : requests.length === 0 ? (
        <EmptyState
          title="No Premium AI requests"
          description="Student requests for extended Gemini AI Summarizer access will appear here."
        />
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <Card key={r.id}>
              <CardContent className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 dark:text-white">{r.user.name}</span>
                    <Badge
                      variant={
                        r.status === "APPROVED"
                          ? "success"
                          : r.status === "REJECTED"
                          ? "danger"
                          : "warning"
                      }
                    >
                      {r.status}
                    </Badge>
                    <Badge variant={r.user.basicAccess ? "blue" : "default"}>
                      Basic: {r.user.basicAccess ? "Active" : "None"}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    {r.user.email} • {r.user.branch?.code || "—"} • {r.user.semester?.name || "—"} • AI Runs: {r.user._count.aiUsages}
                  </p>
                  {r.requestNote && (
                    <p className="text-xs text-slate-700 dark:text-slate-300 mt-1">
                      Note: &ldquo;{r.requestNote}&rdquo;
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400">
                    Requested {formatDateTime(r.createdAt)}
                  </p>
                </div>

                {r.status === "PENDING" && (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <Input
                      placeholder="Approval / rejection note..."
                      value={notes[r.id] || ""}
                      onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
                      className="h-8 text-xs sm:w-48"
                    />
                    <Button size="sm" variant="success" onClick={() => handleReview(r.id, "APPROVED")}>
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => handleReview(r.id, "REJECTED")}>
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
