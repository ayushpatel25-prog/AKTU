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

interface SemesterRow {
  id: string;
  number: number;
  name: string;
  year: number;
  _count: { subjects: number; users: number; studyMaterials: number };
}

export default function AdminSemestersPage() {
  const { toast } = useApp();
  const [semesters, setSemesters] = useState<SemesterRow[]>([]);
  const [courses, setCourses] = useState<{ id: string; code: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ courseId: "", number: "1", name: "", year: "1" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/academic");
      const json = await res.json();
      if (json?.success) {
        setSemesters(json.data.semesters || []);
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
      body: JSON.stringify({ entity: "SEMESTER", data: form }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ title: "Error", description: json?.error?.message, variant: "error" });
      return;
    }
    toast({ title: "Semester added", variant: "success" });
    load();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this semester?")) return;
    const res = await fetch(`/api/admin/academic?entity=SEMESTER&id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Semester deleted", variant: "success" });
      load();
    } else {
      toast({ title: "Cannot delete semester with linked subjects/materials", variant: "error" });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Semester Management</h1>
        <p className="text-sm text-slate-500 mt-1">Manage B.Tech semesters (1 to 8) and year mapping.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add Semester</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-5 items-end">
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
              <Label>Number</Label>
              <Input
                type="number"
                min={1}
                max={12}
                required
                value={form.number}
                onChange={(e) => setForm({ ...form, number: e.target.value })}
              />
            </div>
            <div>
              <Label>Label</Label>
              <Input
                required
                placeholder="Semester 9"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <Label>Year</Label>
              <Input
                type="number"
                min={1}
                max={6}
                required
                value={form.year}
                onChange={(e) => setForm({ ...form, year: e.target.value })}
              />
            </div>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Add Semester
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
                  <th className="p-4">Semester</th>
                  <th className="p-4">Year</th>
                  <th className="p-4">Subjects</th>
                  <th className="p-4">Students</th>
                  <th className="p-4">Materials</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {semesters.map((s) => (
                  <tr key={s.id}>
                    <td className="p-4 font-semibold text-slate-900 dark:text-white">{s.name}</td>
                    <td className="p-4">
                      <Badge variant="indigo">Year {s.year}</Badge>
                    </td>
                    <td className="p-4 text-xs text-slate-500">{s._count.subjects}</td>
                    <td className="p-4 text-xs text-slate-500">{s._count.users}</td>
                    <td className="p-4 text-xs text-slate-500">{s._count.studyMaterials}</td>
                    <td className="p-4 text-right">
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(s.id)}>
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
