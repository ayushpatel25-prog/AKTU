"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Megaphone, Plus, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-providers";
import { formatDate } from "@/lib/utils";

interface AnnouncementRow {
  id: string;
  title: string;
  description: string;
  priority: string;
  targetAudience: string;
  publishDate: string;
  expiryDate: string | null;
  isActive: boolean;
  targetBranch?: { code: string } | null;
  targetSemester?: { name: string } | null;
}

export default function AdminAnnouncementsPage() {
  const { toast } = useApp();
  const [items, setItems] = useState<AnnouncementRow[]>([]);
  const [branches, setBranches] = useState<{ id: string; code: string; name: string }[]>([]);
  const [semesters, setSemesters] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    title: "",
    description: "",
    priority: "NORMAL",
    targetAudience: "ALL",
    targetBranchId: "",
    targetSemesterId: "",
    expiryDate: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, hRes] = await Promise.all([
        fetch("/api/admin/announcements"),
        fetch("/api/academic/hierarchy"),
      ]);
      const aJson = await aRes.json();
      const hJson = await hRes.json();
      if (aJson?.success) setItems(aJson.data.announcements || []);
      if (hJson?.success) {
        setBranches(hJson.data.branches || []);
        setSemesters(hJson.data.semesters || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        targetBranchId: form.targetAudience === "BRANCH" ? form.targetBranchId : null,
        targetSemesterId: form.targetAudience === "SEMESTER" ? form.targetSemesterId : null,
        expiryDate: form.expiryDate || null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ title: "Error", description: json?.error?.message, variant: "error" });
      return;
    }
    toast({ title: "Announcement published", variant: "success" });
    setForm({
      title: "",
      description: "",
      priority: "NORMAL",
      targetAudience: "ALL",
      targetBranchId: "",
      targetSemesterId: "",
      expiryDate: "",
    });
    load();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this announcement?")) return;
    const res = await fetch(`/api/admin/announcements?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Announcement deleted", variant: "success" });
      load();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Megaphone className="h-6 w-6 text-indigo-600" />
          Announcements Management
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Publish targeted campus alerts for all students, branches, semesters, or Premium AI users.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Publish New Announcement</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Label>Title *</Label>
                <Input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="AKTU Even Semester Exam Form Datesheet Released"
                />
              </div>
              <div>
                <Label>Priority</Label>
                <Select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                >
                  <option value="LOW">Low</option>
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </Select>
              </div>
            </div>

            <div>
              <Label>Description *</Label>
              <Textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Write the full announcement details..."
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label>Target Audience</Label>
                <Select
                  value={form.targetAudience}
                  onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
                >
                  <option value="ALL">All Students</option>
                  <option value="BRANCH">Specific Branch</option>
                  <option value="SEMESTER">Specific Semester</option>
                  <option value="PREMIUM_AI">Premium AI Users</option>
                </Select>
              </div>

              {form.targetAudience === "BRANCH" && (
                <div>
                  <Label>Select Branch</Label>
                  <Select
                    value={form.targetBranchId}
                    onChange={(e) => setForm({ ...form, targetBranchId: e.target.value })}
                  >
                    <option value="">Choose branch</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} — {b.name}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              {form.targetAudience === "SEMESTER" && (
                <div>
                  <Label>Select Semester</Label>
                  <Select
                    value={form.targetSemesterId}
                    onChange={(e) => setForm({ ...form, targetSemesterId: e.target.value })}
                  >
                    <option value="">Choose semester</option>
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div>
                <Label>Expiry Date (Optional)</Label>
                <Input
                  type="date"
                  value={form.expiryDate}
                  onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                />
              </div>
            </div>

            <Button type="submit">
              <Plus className="h-4 w-4" />
              Publish Announcement
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-48 w-full rounded-2xl" />
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <Card key={a.id}>
              <CardContent className="p-5 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-slate-900 dark:text-white">{a.title}</h3>
                    <Badge variant={a.priority === "URGENT" ? "danger" : "blue"}>
                      {a.priority}
                    </Badge>
                    <Badge>
                      {a.targetAudience}
                      {a.targetBranch ? ` (${a.targetBranch.code})` : ""}
                      {a.targetSemester ? ` (${a.targetSemester.name})` : ""}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5">{a.description}</p>
                  <p className="text-xs text-slate-400 mt-2">
                    Published {formatDate(a.publishDate)}
                    {a.expiryDate ? ` • Expires ${formatDate(a.expiryDate)}` : ""}
                  </p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => handleDelete(a.id)}>
                  <Trash2 className="h-4 w-4 text-red-600" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
