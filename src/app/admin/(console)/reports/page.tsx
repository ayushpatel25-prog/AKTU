"use client";

import React, { useEffect, useState } from "react";
import { Download, FileBarChart2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@/components/ui/primitives";
import { formatDateTime, MATERIAL_TYPE_LABELS } from "@/lib/utils";

interface ReportsPayload {
  paymentsByGateway: {
    paymentGateway: string;
    paymentStatus: string;
    _count: { id: number };
    _sum: { amount: number | null };
  }[];
  materialsByType: {
    materialType: string;
    _count: { id: number };
    _sum: { viewCount: number | null; downloadCount: number | null };
  }[];
  studentsByBranch: {
    branch: { code: string; name: string } | undefined;
    count: number;
  }[];
  recentCapturedPayments: {
    id: string;
    amount: number;
    paymentGateway: string;
    verifiedAt: string | null;
    user: { name: string; email: string };
  }[];
  topMaterials: {
    id: string;
    title: string;
    materialType: string;
    viewCount: number;
    downloadCount: number;
    subject: { code: string };
  }[];
}

export default function AdminReportsPage() {
  const [data, setData] = useState<ReportsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/reports")
      .then((r) => r.json())
      .then((j) => {
        if (j?.success) setData(j.data);
      })
      .finally(() => setLoading(false));
  }, []);

  function exportPaymentsCsv() {
    if (!data) return;
    const rows = [
      ["Payment ID", "Student Name", "Email", "Gateway", "Amount (INR)", "Verified At"],
      ...data.recentCapturedPayments.map((p) => [
        p.id,
        p.user.name,
        p.user.email,
        p.paymentGateway,
        String(p.amount),
        p.verifiedAt || "",
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aktu-study-hub-revenue-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading || !data) return <Skeleton className="h-96 w-full rounded-2xl" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileBarChart2 className="h-6 w-6 text-blue-700" />
            Platform Reports
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Financial breakdowns, branch enrollment, and top study material engagement.
          </p>
        </div>
        <Button variant="outline" onClick={exportPaymentsCsv}>
          <Download className="h-4 w-4" />
          Export Revenue CSV
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Payments by Gateway</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {data.paymentsByGateway.map((p, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3"
              >
                <div>
                  <p className="font-semibold">{p.paymentGateway}</p>
                  <Badge variant={p.paymentStatus === "CAPTURED" ? "success" : "warning"}>
                    {p.paymentStatus}
                  </Badge>
                </div>
                <div className="text-right">
                  <p className="font-bold">₹{p._sum.amount ?? 0}</p>
                  <p className="text-slate-500">{p._count.id} txns</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Materials by Category</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {data.materialsByType.map((m) => (
              <div
                key={m.materialType}
                className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3"
              >
                <span className="font-semibold">
                  {MATERIAL_TYPE_LABELS[m.materialType] || m.materialType}
                </span>
                <span className="text-slate-500">
                  {m._count.id} files • {m._sum.viewCount ?? 0} views
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Students by Branch</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {data.studentsByBranch.map((s, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3"
              >
                <span className="font-semibold">{s.branch?.code || "Unassigned"}</span>
                <Badge variant="blue">{s.count} students</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Top Accessed Study Materials</CardTitle>
        </CardHeader>
        <CardContent>
          {data.topMaterials.length === 0 ? (
            <p className="text-xs text-slate-500">No material views yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                  <tr>
                    <th className="py-2">Material</th>
                    <th className="py-2">Subject</th>
                    <th className="py-2">Type</th>
                    <th className="py-2">Views</th>
                    <th className="py-2">Downloads</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.topMaterials.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 font-semibold">{m.title}</td>
                      <td className="py-2.5">{m.subject.code}</td>
                      <td className="py-2.5">{MATERIAL_TYPE_LABELS[m.materialType]}</td>
                      <td className="py-2.5">{m.viewCount}</td>
                      <td className="py-2.5">{m.downloadCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Verified Revenue Ledger</CardTitle>
        </CardHeader>
        <CardContent>
          {data.recentCapturedPayments.length === 0 ? (
            <p className="text-xs text-slate-500">No verified payments yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {data.recentCapturedPayments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 py-2"
                >
                  <span>
                    <strong>{p.user.name}</strong> ({p.user.email}) via {p.paymentGateway}
                  </span>
                  <span>
                    <strong>₹{p.amount}</strong> • {formatDateTime(p.verifiedAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
