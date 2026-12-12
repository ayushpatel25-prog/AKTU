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

interface SubjectRow {
  id: string;
  code: string;
  name: string;
  credits: number;
  branch: { id: string; code: string; name: string };
  semester: { id: string; name: string; number: number };
  units: { id: string; number: number; title: string }[];
  _count: { studyMaterials: number };
}

export default function AdminSubjectsPage() {
  const { toast } = useApp();
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [branches, setBranches] = useState<{ id: string; code: string; name: string }[]>([]);
  const [semesters, setSemesters] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    branchId: "",
    semesterId: "",
    code: "",
    name: "",
    credits: "4",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/academic");
      const json = await res.json();
      if (json?.success) {
        setSubjects(json.data.subjects || []);
        setBranches(json.data.branches || []);
        setSemesters(json.data.semesters || []);
        setForm((p) => ({
          ...p,
          branchId: p.branchId || json.data.branches?.[0]?.id || "",
          semesterId: p.semesterId || json.data.semesters?.[0]?.id || "",
        }));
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
      body: JSON.stringify({ entity: "SUBJECT", data: form }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ title: "Could not add subject", description: json?.error?.message, variant: "error" });
      return;
    }
    toast({ title: "Subject created with Units 1–5", variant: "success" });
    setForm((p) => ({ ...p, code: "", name: "" }));
    load();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this subject and its units?")) return;
    const res = await fetch(`/api/admin/academic?entity=SUBJECT&id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Subject deleted", variant: "success" });
      load();
    } else {
      toast({ title: "Cannot delete subject with linked materials", variant: "error" });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Subject Management</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Create AKTU subjects by branch and semester (Units 1–5 are provisioned automatically).
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add New AKTU Subject</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-5 items-end">
            <div>
              <Label>Branch</Label>
              <Select
                value={form.branchId}
                onChange={(e) => setForm({ ...form, branchId: e.target.value })}
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Semester</Label>
              <Select
                value={form.semesterId}
                onChange={(e) => setForm({ ...form, semesterId: e.target.value })}
              >
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Subject Code</Label>
              <Input
                required
                placeholder="BCS501"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
            </div>
            <div>
              <Label>Subject Name</Label>
              <Input
                required
                placeholder="Database Management System"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Add Subject
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-64 w-full rounded-2xl" />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-4">Code</th>
                  <th className="p-4">Subject Name</th>
                  <th className="p-4">Branch / Sem</th>
                  <th className="p-4">Units</th>
                  <th className="p-4">Materials</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {subjects.map((sub) => (
                  <tr key={sub.id}>
                    <td className="p-4 font-mono font-semibold text-blue-700 dark:text-blue-400">
                      {sub.code}
                    </td>
                    <td className="p-4 font-medium text-slate-900 dark:text-white">{sub.name}</td>
                    <td className="p-4 text-xs text-slate-500">
                      {sub.branch.code} • {sub.semester.name}
                    </td>
                    <td className="p-4">
                      <Badge>{sub.units.length} Units</Badge>
                    </td>
                    <td className="p-4 text-xs text-slate-500">
                      {sub._count.studyMaterials} files
                    </td>
                    <td className="p-4 text-right">
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(sub.id)}>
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
