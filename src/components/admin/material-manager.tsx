"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Edit2, FileUp, Plus, Search, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  Label,
  Modal,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-providers";
import { formatBytes, formatDate, MATERIAL_TYPE_LABELS } from "@/lib/utils";

interface MaterialRow {
  id: string;
  title: string;
  description: string | null;
  materialType: string;
  courseId: string;
  branchId: string;
  semesterId: string;
  subjectId: string;
  unitId: string | null;
  fileName: string;
  fileFormat: string;
  fileSize: number;
  allowDownload: boolean;
  status: "PUBLISHED" | "DRAFT";
  viewCount: number;
  downloadCount: number;
  createdAt: string;
  branch: { code: string; name: string };
  semester: { name: string };
  subject: { code: string; name: string };
  unit: { number: number; title: string } | null;
}

interface Hierarchy {
  courses: { id: string; code: string; name: string }[];
  branches: { id: string; code: string; name: string; courseId: string }[];
  semesters: { id: string; name: string; number: number; courseId: string }[];
  subjects: {
    id: string;
    code: string;
    name: string;
    branchId: string;
    semesterId: string;
    units: { id: string; number: number; title: string }[];
  }[];
}

export function AdminMaterialManager({
  defaultMaterialType,
  heading,
  subheading,
}: {
  defaultMaterialType: string;
  heading: string;
  subheading: string;
}) {
  const { toast } = useApp();
  const [materials, setMaterials] = useState<MaterialRow[]>([]);
  const [hierarchy, setHierarchy] = useState<Hierarchy | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState(defaultMaterialType);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MaterialRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  const [form, setForm] = useState({
    title: "",
    description: "",
    materialType: defaultMaterialType || "NOTES",
    courseId: "",
    branchId: "",
    semesterId: "",
    subjectId: "",
    unitId: "",
    allowDownload: true,
    status: "PUBLISHED" as "PUBLISHED" | "DRAFT",
  });
  const [file, setFile] = useState<File | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (typeFilter) sp.set("materialType", typeFilter);
      if (q) sp.set("q", q);
      const [mRes, hRes] = await Promise.all([
        fetch(`/api/admin/materials?${sp.toString()}`),
        fetch("/api/academic/hierarchy"),
      ]);
      const mJson = await mRes.json();
      const hJson = await hRes.json();
      if (mJson?.success) setMaterials(mJson.data.materials || []);
      if (hJson?.success) {
        setHierarchy(hJson.data);
        setForm((prev) => ({
          ...prev,
          courseId: prev.courseId || hJson.data.courses?.[0]?.id || "",
          branchId: prev.branchId || hJson.data.branches?.[0]?.id || "",
          semesterId: prev.semesterId || hJson.data.semesters?.[0]?.id || "",
        }));
      }
    } finally {
      setLoading(false);
    }
  }, [typeFilter, q]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const subjectOptions = useMemo(() => {
    if (!hierarchy) return [];
    return hierarchy.subjects.filter(
      (s) =>
        (!form.branchId || s.branchId === form.branchId) &&
        (!form.semesterId || s.semesterId === form.semesterId)
    );
  }, [hierarchy, form.branchId, form.semesterId]);

  const unitOptions = useMemo(() => {
    return subjectOptions.find((s) => s.id === form.subjectId)?.units || [];
  }, [subjectOptions, form.subjectId]);

  function openCreateModal() {
    setEditing(null);
    setFile(null);
    setUploadProgress(0);
    setForm({
      title: "",
      description: "",
      materialType: defaultMaterialType || "NOTES",
      courseId: hierarchy?.courses?.[0]?.id || "",
      branchId: hierarchy?.branches?.[0]?.id || "",
      semesterId: hierarchy?.semesters?.[0]?.id || "",
      subjectId: "",
      unitId: "",
      allowDownload: true,
      status: "PUBLISHED",
    });
    setModalOpen(true);
  }

  function openEditModal(row: MaterialRow) {
    setEditing(row);
    setFile(null);
    setUploadProgress(0);
    setForm({
      title: row.title,
      description: row.description || "",
      materialType: row.materialType,
      courseId: row.courseId,
      branchId: row.branchId,
      semesterId: row.semesterId,
      subjectId: row.subjectId,
      unitId: row.unitId || "",
      allowDownload: row.allowDownload,
      status: row.status,
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing && !file) {
      toast({ title: "Please select a PDF/DOC/Image file to upload.", variant: "error" });
      return;
    }

    setSaving(true);
    setUploadProgress(25);
    try {
      const fd = new FormData();
      fd.append("title", form.title);
      fd.append("description", form.description);
      fd.append("materialType", form.materialType);
      fd.append("courseId", form.courseId);
      fd.append("branchId", form.branchId);
      fd.append("semesterId", form.semesterId);
      fd.append("subjectId", form.subjectId);
      if (form.unitId) fd.append("unitId", form.unitId);
      fd.append("allowDownload", String(form.allowDownload));
      fd.append("status", form.status);
      if (file) fd.append("file", file);

      setUploadProgress(60);
      const url = editing ? `/api/admin/materials/${editing.id}` : "/api/admin/materials";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, { method, body: fd });
      const json = await res.json();
      setUploadProgress(100);

      if (!res.ok) {
        toast({ title: "Upload failed", description: json?.error?.message, variant: "error" });
        return;
      }

      toast({
        title: editing ? "Material updated" : "Material uploaded to private storage",
        variant: "success",
      });
      setModalOpen(false);
      loadData();
    } finally {
      setSaving(false);
      setUploadProgress(0);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this study material permanently?")) return;
    const res = await fetch(`/api/admin/materials/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Material deleted", variant: "success" });
      loadData();
    } else {
      toast({ title: "Delete failed", variant: "error" });
    }
  }

  async function handleToggleStatus(row: MaterialRow) {
    const nextStatus = row.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    const res = await fetch(`/api/admin/materials/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      toast({ title: `Marked as ${nextStatus}`, variant: "success" });
      loadData();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{heading}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{subheading}</p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Upload Material
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <Input
              placeholder="Search material title or subject code..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            className="sm:w-56"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">All Resource Types</option>
            {Object.entries(MATERIAL_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      {/* Table */}
      {loading ? (
        <Skeleton className="h-64 w-full rounded-2xl" />
      ) : materials.length === 0 ? (
        <EmptyState
          title="No materials uploaded yet"
          description="Click Upload Material to add PDFs, DOC/DOCX notes, or PYQs to private storage."
          action={<Button onClick={openCreateModal}>Upload First Material</Button>}
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-4">Title</th>
                  <th className="p-4">Subject / Sem</th>
                  <th className="p-4">Type</th>
                  <th className="p-4">File</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Stats</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {materials.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="p-4">
                      <p className="font-semibold text-slate-900 dark:text-white">{m.title}</p>
                      <p className="text-xs text-slate-500">{formatDate(m.createdAt)}</p>
                    </td>
                    <td className="p-4 text-xs">
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {m.subject.code} — {m.subject.name}
                      </p>
                      <p className="text-slate-500">
                        {m.branch.code} • {m.semester.name}
                        {m.unit ? ` • Unit ${m.unit.number}` : ""}
                      </p>
                    </td>
                    <td className="p-4">
                      <Badge variant="blue">
                        {MATERIAL_TYPE_LABELS[m.materialType] || m.materialType}
                      </Badge>
                    </td>
                    <td className="p-4 text-xs text-slate-500">
                      {m.fileFormat} • {formatBytes(m.fileSize)}
                    </td>
                    <td className="p-4">
                      <button
                        onClick={() => handleToggleStatus(m)}
                        className="cursor-pointer"
                        title="Click to toggle Published/Draft"
                      >
                        <Badge variant={m.status === "PUBLISHED" ? "success" : "warning"}>
                          {m.status}
                        </Badge>
                      </button>
                    </td>
                    <td className="p-4 text-xs text-slate-500">
                      {m.viewCount} views • {m.downloadCount} dl
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditModal(m)}
                          title="Edit or replace file"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(m.id)}
                          title="Delete material"
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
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

      {/* Upload / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Study Material" : "Upload Study Material"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Title *</Label>
              <Input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. DBMS Unit 3 Normalization Notes"
              />
            </div>
            <div>
              <Label>Material Type *</Label>
              <Select
                value={form.materialType}
                onChange={(e) => setForm({ ...form, materialType: e.target.value })}
              >
                {Object.entries(MATERIAL_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Branch *</Label>
              <Select
                required
                value={form.branchId}
                onChange={(e) =>
                  setForm({ ...form, branchId: e.target.value, subjectId: "", unitId: "" })
                }
              >
                <option value="">Select Branch</option>
                {hierarchy?.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Semester *</Label>
              <Select
                required
                value={form.semesterId}
                onChange={(e) =>
                  setForm({ ...form, semesterId: e.target.value, subjectId: "", unitId: "" })
                }
              >
                <option value="">Select Semester</option>
                {hierarchy?.semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Subject *</Label>
              <Select
                required
                value={form.subjectId}
                onChange={(e) => setForm({ ...form, subjectId: e.target.value, unitId: "" })}
              >
                <option value="">Select Subject</option>
                {subjectOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Unit (Optional)</Label>
              <Select
                value={form.unitId}
                onChange={(e) => setForm({ ...form, unitId: e.target.value })}
              >
                <option value="">All Units / General</option>
                {unitOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.number}: {u.title}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label>Description</Label>
            <Textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Topics covered or exam year..."
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Visibility Status</Label>
              <Select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as "PUBLISHED" | "DRAFT" })
                }
              >
                <option value="PUBLISHED">Published (Visible to Students)</option>
                <option value="DRAFT">Draft (Hidden)</option>
              </Select>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.allowDownload}
                  onChange={(e) => setForm({ ...form, allowDownload: e.target.checked })}
                  className="h-4 w-4 rounded"
                />
                Allow student PDF download
              </label>
            </div>
          </div>

          <div>
            <Label>{editing ? "Replace File (Optional)" : "Upload File (PDF / DOC / Image) *"}</Label>
            <Input
              type="file"
              accept=".pdf,.doc,.docx,image/png,image/jpeg,image/webp"
              required={!editing}
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>

          {uploadProgress > 0 && (
            <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-blue-700 transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              <FileUp className="h-4 w-4" />
              {saving ? "Saving..." : editing ? "Save Changes" : "Upload & Save"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
