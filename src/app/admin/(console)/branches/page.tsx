"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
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
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-providers";

interface BranchRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  course: { name: string; code: string };
  _count: { subjects: number; users: number; studyMaterials: number };
}

export default function AdminBranchesPage() {
  const { toast } = useApp();
  const [branches, setBranches] = useState<BranchRow[]>([]);
  const [courses, setCourses] = useState<{ id: string; code: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ courseId: "", code: "", name: "", description: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/academic");
      const json = await res.json();
      if (json?.success) {
        setBranches(json.data.branches || []);
        setCourses(json.data.courses || []);
        setForm((p) => ({ ...p, courseId: p.courseId || json.data.courses?.[0]?.id || "" }));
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
    const res = await fetch("/api/admin/academic", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "BRANCH", data: form }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ title: "Error", description: json?.error?.message, variant: "error" });
      return;
    }
    toast({ title: "Branch created", variant: "success" });
    setForm((p) => ({ ...p, code: "", name: "", description: "" }));
    load();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this branch?")) return;
    const res = await fetch(`/api/admin/academic?entity=BRANCH&id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Branch deleted", variant: "success" });
      load();
    } else {
      toast({ title: "Cannot delete branch with linked records", variant: "error" });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Branch Management</h1>
        <p className="text-sm text-slate-500 mt-1">Manage B.Tech engineering branches.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add Engineering Branch</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-4 items-end">
            <div>
              <Label>Course</Label>
              <Select
                value={form.courseId}
                onChange={(e) => setForm({ ...form, courseId: e.target.value })}
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Branch Code</Label>
              <Input
                required
                placeholder="CSE-DS"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
            </div>
            <div>
              <Label>Branch Name</Label>
              <Input
                required
                placeholder="CSE (Data Science)"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Add Branch
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-60 w-full rounded-2xl" />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-4">Code</th>
                  <th className="p-4">Name</th>
                  <th className="p-4">Subjects</th>
                  <th className="p-4">Students</th>
                  <th className="p-4">Materials</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {branches.map((b) => (
                  <tr key={b.id}>
                    <td className="p-4">
                      <Badge variant="blue">{b.code}</Badge>
                    </td>
                    <td className="p-4 font-semibold text-slate-900 dark:text-white">{b.name}</td>
                    <td className="p-4 text-xs text-slate-500">{b._count.subjects}</td>
                    <td className="p-4 text-xs text-slate-500">{b._count.users}</td>
                    <td className="p-4 text-xs text-slate-500">{b._count.studyMaterials}</td>
                    <td className="p-4 text-right">
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(b.id)}>
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </td>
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
