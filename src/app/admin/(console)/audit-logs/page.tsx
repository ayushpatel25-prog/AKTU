"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, Search } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  EmptyState,
  Input,
  Skeleton,
} from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  ipAddress: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
  actor: { name: string; email: string; role: string } | null;
  targetUser: { name: string; email: string } | null;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (actionFilter) sp.set("action", actionFilter);
      const res = await fetch(`/api/admin/audit-logs?${sp.toString()}`);
      const json = await res.json();
      if (json?.success) setLogs(json.data.logs || []);
    } finally {
      setLoading(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Activity className="h-6 w-6 text-indigo-600" />
          Security &amp; Permission Audit Logs
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Immutable log of all permission grants, revocations, blocks, payments, and admin actions.
        </p>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <Input
              placeholder="Filter by action (e.g. ADMIN_GRANT, PAYMENT, BLOCK)..."
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-72 w-full rounded-2xl" />
      ) : logs.length === 0 ? (
        <EmptyState
          title="No audit logs matched"
          description="Platform security events will appear here."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 uppercase text-slate-500">
                <tr>
                  <th className="p-4">Timestamp</th>
                  <th className="p-4">Action</th>
                  <th className="p-4">Actor</th>
                  <th className="p-4">Target Student</th>
                  <th className="p-4">Entity</th>
                  <th className="p-4">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="p-4 text-slate-400 whitespace-nowrap">
                      {formatDateTime(l.createdAt)}
                    </td>
                    <td className="p-4">
                      <Badge variant="indigo">{l.action}</Badge>
                    </td>
                    <td className="p-4">
                      {l.actor ? `${l.actor.name} (${l.actor.role})` : "System"}
                    </td>
                    <td className="p-4">{l.targetUser ? l.targetUser.email : "—"}</td>
                    <td className="p-4 text-slate-500">
                      {l.entityType} {l.entityId ? `#${l.entityId.slice(-6)}` : ""}
                    </td>
                    <td className="p-4 font-mono text-slate-400">{l.ipAddress || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
