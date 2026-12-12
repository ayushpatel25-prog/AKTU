"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Eye, RefreshCw, X } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Modal,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-providers";
import { formatDateTime } from "@/lib/utils";

interface AccessRequestItem {
  id: string;
  transactionReference: string;
  screenshotUrl: string | null;
  status: string;
  adminNote: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    collegeName: string | null;
    branch: { code: string } | null;
    semester: { name: string } | null;
  };
  payment: { amount: number; paymentStatus: string } | null;
}

interface RazorpayPaymentRow {
  id: string;
  amount: number;
  gatewayOrderId: string | null;
  gatewayPaymentId: string | null;
  paymentStatus: string;
  createdAt: string;
  user: { name: string; email: string };
}

export default function AdminPaymentRequestsPage() {
  const { toast } = useApp();
  const [requests, setRequests] = useState<AccessRequestItem[]>([]);
  const [razorpayPayments, setRazorpayPayments] = useState<RazorpayPaymentRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [loading, setLoading] = useState(true);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (statusFilter) sp.set("status", statusFilter);
      const res = await fetch(`/api/admin/access-requests?${sp.toString()}`);
      const json = await res.json();
      if (json?.success) {
        setRequests(json.data.requests || []);
        setRazorpayPayments(json.data.razorpayPayments || []);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function review(id: string, status: "APPROVED" | "REJECTED" | "RESUBMIT_REQUIRED") {
    const res = await fetch(`/api/admin/access-requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, adminNote: adminNotes[id] || "" }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ title: "Review action failed", description: json?.error?.message, variant: "error" });
      return;
    }
    toast({ title: `Request marked as ${status}`, variant: "success" });
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Payment &amp; Basic Access Requests
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Verify Manual UPI screenshots and inspect automated Razorpay settlements.
          </p>
        </div>
        <Select
          className="sm:w-52"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending Review</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="RESUBMIT_REQUIRED">Resubmit Required</option>
        </Select>
      </div>

      {loading ? (
        <Skeleton className="h-64 w-full rounded-2xl" />
      ) : requests.length === 0 ? (
        <EmptyState
          title="No matching payment requests"
          description="Manual UPI payment proofs submitted by students will appear here for verification."
        />
      ) : (
        <div className="grid gap-4">
          {requests.map((r) => (
            <Card key={r.id}>
              <CardContent className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      {r.user.name}
                    </span>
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
                    <Badge variant="blue">₹{r.payment?.amount ?? 20}</Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    {r.user.email} • {r.user.branch?.code || "B.Tech"} • {r.user.semester?.name || ""}
                  </p>
                  <p className="text-xs font-mono text-indigo-700 dark:text-indigo-400">
                    UTR / Reference: <strong>{r.transactionReference}</strong>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Submitted {formatDateTime(r.createdAt)}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  {r.screenshotUrl && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPreviewUrl(r.screenshotUrl)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View Screenshot
                    </Button>
                  )}
                  {r.status === "PENDING" && (
                    <>
                      <Input
                        placeholder="Optional admin note..."
                        value={adminNotes[r.id] || ""}
                        onChange={(e) =>
                          setAdminNotes({ ...adminNotes, [r.id]: e.target.value })
                        }
                        className="h-8 text-xs sm:w-44"
                      />
                      <Button size="sm" variant="success" onClick={() => review(r.id, "APPROVED")}>
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => review(r.id, "RESUBMIT_REQUIRED")}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Resubmit
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => review(r.id, "REJECTED")}>
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Razorpay Payments Log */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Razorpay Automated Payments</CardTitle>
        </CardHeader>
        <CardContent>
          {razorpayPayments.length === 0 ? (
            <p className="text-xs text-slate-500">No Razorpay transactions recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="py-2">Student</th>
                    <th className="py-2">Order ID</th>
                    <th className="py-2">Payment ID</th>
                    <th className="py-2">Amount</th>
                    <th className="py-2">Status</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {razorpayPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5">{p.user.email}</td>
                      <td className="py-2.5 font-mono">{p.gatewayOrderId}</td>
                      <td className="py-2.5 font-mono">{p.gatewayPaymentId || "—"}</td>
                      <td className="py-2.5">₹{p.amount}</td>
                      <td className="py-2.5">
                        <Badge variant={p.paymentStatus === "CAPTURED" ? "success" : "warning"}>
                          {p.paymentStatus}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-slate-400">{formatDateTime(p.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal open={Boolean(previewUrl)} onClose={() => setPreviewUrl(null)} title="UPI Payment Proof Screenshot">
        {previewUrl && (
          <img
            src={previewUrl}
            alt="Payment screenshot proof"
            className="w-full max-h-[70vh] object-contain rounded-xl border border-slate-200 dark:border-slate-800"
          />
        )}
      </Modal>
    </div>
  );
}
