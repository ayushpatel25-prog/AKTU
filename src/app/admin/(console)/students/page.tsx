"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Ban, CheckCircle2, Eye, Search, ShieldCheck, Sparkles, Unlock } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  Modal,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-providers";
import { formatDate, formatDateTime } from "@/lib/utils";

interface StudentRow {
  id: string;
  name: string;
  email: string;
  collegeName: string | null;
  rollNumber: string | null;
  basicAccess: boolean;
  aiPremium: boolean;
  isBlocked: boolean;
  createdAt: string;
  branch: { id: string; code: string; name: string } | null;
  semester: { id: string; name: string; number: number } | null;
  _count: { aiUsages: number; payments: number };
}

interface StudentDetail {
  student: StudentRow & {
    blockedReason: string | null;
    payments: { id: string; amount: number; paymentGateway: string; paymentStatus: string; createdAt: string }[];
    accessRequests: { id: string; transactionReference: string; status: string; createdAt: string }[];
    premiumRequests: { id: string; status: string; createdAt: string }[];
  };
  aiStats: {
    successCount: number;
    failedCount: number;
  };
}

export default function AdminStudentsPage() {
  const { toast } = useApp();
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [branches, setBranches] = useState<{ id: string; code: string; name: string }[]>([]);
  const [semesters, setSemesters] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [branchId, setBranchId] = useState("");
  const [semesterId, setSemesterId] = useState("");

  const [detailModal, setDetailModal] = useState<{
    open: boolean;
    loading: boolean;
    data: StudentDetail | null;
  }>({ open: false, loading: false, data: null });

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q) sp.set("q", q);
      if (branchId) sp.set("branchId", branchId);
      if (semesterId) sp.set("semesterId", semesterId);

      const [sRes, hRes] = await Promise.all([
        fetch(`/api/admin/students?${sp.toString()}`),
        fetch("/api/academic/hierarchy"),
      ]);
      const sJson = await sRes.json();
      const hJson = await hRes.json();
      if (sJson?.success) setStudents(sJson.data.students || []);
      if (hJson?.success) {
        setBranches(hJson.data.branches || []);
        setSemesters(hJson.data.semesters || []);
      }
    } finally {
      setLoading(false);
    }
  }, [q, branchId, semesterId]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  async function openProfile(id: string) {
    setDetailModal({ open: true, loading: true, data: null });
    try {
      const res = await fetch(`/api/admin/students/${id}`);
      const json = await res.json();
      if (res.ok) {
        setDetailModal({ open: true, loading: false, data: json.data });
      }
    } catch {
      setDetailModal({ open: false, loading: false, data: null });
    }
  }

  async function updateAccess(id: string, payload: { basicAccess?: boolean; aiPremium?: boolean }) {
    const res = await fetch(`/api/admin/students/${id}/access`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ title: "Failed to update permissions", description: json?.error?.message, variant: "error" });
      return;
    }
    toast({ title: "Student permissions updated & logged", variant: "success" });
    loadStudents();
    if (detailModal.open) openProfile(id);
  }

  async function toggleBlock(row: StudentRow) {
    const nextBlocked = !row.isBlocked;
    const reason = nextBlocked
      ? prompt("Optional reason for blocking this student:", "Policy violation") || ""
      : "";
    const res = await fetch(`/api/admin/students/${row.id}/block`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isBlocked: nextBlocked, blockedReason: reason }),
    });
    if (res.ok) {
      toast({
        title: nextBlocked ? "Student blocked & sessions terminated" : "Student unblocked",
        variant: nextBlocked ? "info" : "success",
      });
      loadStudents();
      if (detailModal.open) openProfile(row.id);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Student Management</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Search students, inspect payment &amp; AI usage history, and control access permissions.
        </p>
      </div>

      <Card>
        <CardContent className="p-4 grid gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <Input
              placeholder="Search name, email, college, or roll number..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
            <option value="">All Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </Select>
          <Select value={semesterId} onChange={(e) => setSemesterId(e.target.value)}>
            <option value="">All Semesters</option>
            {semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-72 w-full rounded-2xl" />
      ) : students.length === 0 ? (
        <EmptyState
          title="No students found"
          description="Registered students matching your filters will appear here."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-4">Student</th>
                  <th className="p-4">Academic</th>
                  <th className="p-4">Basic Access</th>
                  <th className="p-4">AI Premium</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Joined</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {students.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="p-4">
                      <p className="font-semibold text-slate-900 dark:text-white">{st.name}</p>
                      <p className="text-xs text-slate-500">{st.email}</p>
                    </td>
                    <td className="p-4 text-xs">
                      <p className="text-slate-800 dark:text-slate-200">
                        {st.branch?.code || "—"} • {st.semester?.name || "—"}
                      </p>
                      <p className="text-slate-500 truncate max-w-[180px]">
                        {st.collegeName || "—"}
                      </p>
                    </td>
                    <td className="p-4">
                      <Badge variant={st.basicAccess ? "success" : "default"}>
                        {st.basicAccess ? "Active" : "Locked"}
                      </Badge>
                    </td>
                    <td className="p-4">
                      <Badge variant={st.aiPremium ? "indigo" : "default"}>
                        {st.aiPremium ? "Premium" : "Free"}
                      </Badge>
                    </td>
                    <td className="p-4">
                      <Badge variant={st.isBlocked ? "danger" : "success"}>
                        {st.isBlocked ? "Blocked" : "Active"}
                      </Badge>
                    </td>
                    <td className="p-4 text-xs text-slate-500">{formatDate(st.createdAt)}</td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button size="sm" variant="outline" onClick={() => openProfile(st.id)}>
                          <Eye className="h-3.5 w-3.5" />
                          Profile
                        </Button>
                        <Button
                          size="sm"
                          variant={st.isBlocked ? "success" : "danger"}
                          onClick={() => toggleBlock(st)}
                          title={st.isBlocked ? "Unblock student" : "Block student"}
                        >
                          {st.isBlocked ? <Unlock className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Student Profile Modal */}
      <Modal
        open={detailModal.open}
        onClose={() => setDetailModal({ open: false, loading: false, data: null })}
        title="Student Profile & Access Controls"
      >
        {detailModal.loading || !detailModal.data ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-xs">
              <div><span className="text-slate-500">Name:</span> <strong>{detailModal.data.student.name}</strong></div>
              <div><span className="text-slate-500">Email:</span> <strong>{detailModal.data.student.email}</strong></div>
              <div><span className="text-slate-500">College:</span> <strong>{detailModal.data.student.collegeName || "—"}</strong></div>
              <div><span className="text-slate-500">Branch:</span> <strong>{detailModal.data.student.branch?.name || "—"}</strong></div>
              <div><span className="text-slate-500">Semester:</span> <strong>{detailModal.data.student.semester?.name || "—"}</strong></div>
              <div><span className="text-slate-500">Basic Access:</span> <strong>{detailModal.data.student.basicAccess ? "Granted" : "Locked"}</strong></div>
              <div><span className="text-slate-500">AI Premium:</span> <strong>{detailModal.data.student.aiPremium ? "Active" : "Free Tier"}</strong></div>
              <div><span className="text-slate-500">AI Usage:</span> <strong>{detailModal.data.aiStats.successCount} ok / {detailModal.data.aiStats.failedCount} failed</strong></div>
              <div><span className="text-slate-500">Payment Status:</span> <strong>{detailModal.data.student.payments[0]?.paymentStatus || "NONE"}</strong></div>
              <div><span className="text-slate-500">Registered:</span> <strong>{formatDateTime(detailModal.data.student.createdAt)}</strong></div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={detailModal.data.student.basicAccess ? "outline" : "success"}
                onClick={() =>
                  updateAccess(detailModal.data!.student.id, {
                    basicAccess: !detailModal.data!.student.basicAccess,
                  })
                }
              >
                <ShieldCheck className="h-4 w-4" />
                {detailModal.data.student.basicAccess ? "Revoke Basic Access" : "Grant Basic Access"}
              </Button>
              <Button
                size="sm"
                variant={detailModal.data.student.aiPremium ? "outline" : "secondary"}
                onClick={() =>
                  updateAccess(detailModal.data!.student.id, {
                    aiPremium: !detailModal.data!.student.aiPremium,
                  })
                }
              >
                <Sparkles className="h-4 w-4" />
                {detailModal.data.student.aiPremium ? "Revoke Premium AI" : "Grant Premium AI"}
              </Button>
              <Button
                size="sm"
                variant={detailModal.data.student.isBlocked ? "success" : "danger"}
                onClick={() => toggleBlock(detailModal.data!.student)}
              >
                {detailModal.data.student.isBlocked ? "Unblock Student" : "Block Student"}
              </Button>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
                Payment History ({detailModal.data.student.payments.length})
              </h4>
              {detailModal.data.student.payments.length === 0 ? (
                <p className="text-xs text-slate-500">No payments recorded.</p>
              ) : (
                <div className="space-y-2">
                  {detailModal.data.student.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-xs"
                    >
                      <span>
                        ₹{p.amount} • {p.paymentGateway}
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge variant={p.paymentStatus === "CAPTURED" ? "success" : "warning"}>
                          {p.paymentStatus}
                        </Badge>
                        <span className="text-slate-400">{formatDate(p.createdAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
