"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Layers,
  Lock,
  Search,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-providers";
import { formatBytes, formatDate, MATERIAL_TYPE_LABELS } from "@/lib/utils";

interface UnitItem {
  id: string;
  number: number;
  title: string;
  description: string | null;
  _count?: { studyMaterials: number };
}

interface SubjectItem {
  id: string;
  code: string;
  name: string;
  credits: number;
  branchId: string;
  semesterId: string;
  branch: { id: string; code: string; name: string };
  semester: { id: string; name: string; number: number; year: number };
  units: UnitItem[];
  _count?: { studyMaterials: number };
}

interface MaterialItem {
  id: string;
  title: string;
  description: string | null;
  materialType: string;
  fileFormat: string;
  mimeType: string;
  fileSize: number;
  allowDownload: boolean;
  createdAt: string;
  isBookmarked: boolean;
  unit: { id: string; number: number; title: string } | null;
}

export default function StudentSubjectsPage() {
  const { toast } = useApp();
  const [branches, setBranches] = useState<{ id: string; code: string; name: string }[]>([]);
  const [semesters, setSemesters] = useState<{ id: string; name: string; number: number }[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [basicAccess, setBasicAccess] = useState(false);

  const [q, setQ] = useState("");
  const [branchId, setBranchId] = useState("");
  const [semesterId, setSemesterId] = useState("");

  const [selectedSubject, setSelectedSubject] = useState<SubjectItem | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string>("ALL");
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [loadingMaterials, setLoadingMaterials] = useState(false);

  const [viewerModal, setViewerModal] = useState<{
    open: boolean;
    title: string;
    url: string;
    mimeType: string;
  }>({ open: false, title: "", url: "", mimeType: "" });

  const loadHierarchy = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [hRes, meRes] = await Promise.all([
        fetch("/api/academic/hierarchy"),
        fetch("/api/auth/me"),
      ]);
      const hJson = await hRes.json();
      const meJson = await meRes.json();
      if (!hRes.ok) {
        setError(hJson?.error?.message || "Failed to load subjects");
        return;
      }
      setBranches(hJson.data.branches || []);
      setSemesters(hJson.data.semesters || []);
      setSubjects(hJson.data.subjects || []);
      if (meJson?.success) {
        setBasicAccess(Boolean(meJson.data.user.effectiveBasicAccess));
      }
    } catch {
      setError("Network error while loading subjects");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHierarchy();
  }, [loadHierarchy]);

  const filteredSubjects = useMemo(() => {
    const query = q.trim().toLowerCase();
    return subjects.filter((s) => {
      if (branchId && s.branchId !== branchId) return false;
      if (semesterId && s.semesterId !== semesterId) return false;
      if (
        query &&
        !s.name.toLowerCase().includes(query) &&
        !s.code.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [subjects, branchId, semesterId, q]);

  const loadSubjectMaterials = useCallback(async (subjectId: string, unitId: string) => {
    setLoadingMaterials(true);
    try {
      const sp = new URLSearchParams({ subjectId, limit: "50" });
      if (unitId && unitId !== "ALL") sp.set("unitId", unitId);
      const res = await fetch(`/api/student/materials?${sp.toString()}`);
      const json = await res.json();
      if (json?.success) {
        setMaterials(json.data.materials || []);
      }
    } finally {
      setLoadingMaterials(false);
    }
  }, []);

  function handleSelectSubject(sub: SubjectItem) {
    setSelectedSubject(sub);
    setSelectedUnitId("ALL");
    loadSubjectMaterials(sub.id, "ALL");
  }

  function handleSelectUnit(unitId: string) {
    if (!selectedSubject) return;
    setSelectedUnitId(unitId);
    loadSubjectMaterials(selectedSubject.id, unitId);
  }

  async function handleOpenMaterial(item: MaterialItem, download = false) {
    const res = await fetch(
      `/api/student/materials/${item.id}?download=${download ? "true" : "false"}`
    );
    const json = await res.json();
    if (!res.ok) {
      toast({
        title: res.status === 403 ? "Access Required" : "Unable to open file",
        description: json?.error?.message || "Unlock ₹20 Basic Access to view PDFs.",
        variant: "error",
      });
      return;
    }
    if (download) {
      const a = document.createElement("a");
      a.href = json.data.signedUrl;
      a.download = item.title;
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast({ title: "Download started", variant: "success" });
      return;
    }
    setViewerModal({
      open: true,
      title: item.title,
      url: json.data.signedUrl,
      mimeType: item.mimeType,
    });
  }

  async function toggleBookmark(materialId: string) {
    const res = await fetch("/api/student/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ materialId }),
    });
    const json = await res.json();
    if (res.ok) {
      setMaterials((prev) =>
        prev.map((m) =>
          m.id === materialId ? { ...m, isBookmarked: json.data.bookmarked } : m
        )
      );
      toast({
        title: json.data.bookmarked ? "Added to bookmarks" : "Removed from bookmarks",
        variant: "info",
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="h-6 w-6 text-blue-700" />
            Subjects &amp; Units
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Select any AKTU subject to open its syllabus units and study materials.
          </p>
        </div>
        {!basicAccess && (
          <Link href="/dashboard/requests">
            <Button size="sm">
              <Lock className="h-4 w-4" />
              Unlock Access (₹20)
            </Button>
          </Link>
        )}
      </div>

      {/* Selected Subject → Units Drill-Down View */}
      {selectedSubject ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedSubject(null);
                setMaterials([]);
              }}
            >
              <ArrowLeft className="h-4 w-4" />
              Back to All Subjects
            </Button>
            <div className="flex items-center gap-2">
              <Badge variant="blue">{selectedSubject.code}</Badge>
              <Badge>{selectedSubject.branch.code}</Badge>
              <Badge variant="indigo">{selectedSubject.semester.name}</Badge>
            </div>
          </div>

          <Card>
            <CardContent className="p-6 space-y-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {selectedSubject.code} — {selectedSubject.name}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Click a unit below to filter notes, PYQs, and short notes for that unit.
                </p>
              </div>

              {/* Units Grid (Appears immediately when subject is clicked) */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <button
                  type="button"
                  onClick={() => handleSelectUnit("ALL")}
                  className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
                    selectedUnitId === "ALL"
                      ? "border-blue-700 bg-blue-50/70 dark:bg-blue-950/40 dark:border-blue-500"
                      : "border-slate-200 dark:border-slate-800 hover:border-blue-400"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-blue-700 dark:text-blue-400">
                      All Units
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                    Complete Subject Materials
                  </p>
                </button>

                {selectedSubject.units.map((u) => {
                  const active = selectedUnitId === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleSelectUnit(u.id)}
                      className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
                        active
                          ? "border-blue-700 bg-blue-50/70 dark:bg-blue-950/40 dark:border-blue-500"
                          : "border-slate-200 dark:border-slate-800 hover:border-blue-400"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">
                          Unit {u.number}
                        </span>
                        <Badge variant="default">
                          {u._count?.studyMaterials ?? 0} files
                        </Badge>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1 line-clamp-1">
                        {u.title}
                      </p>
                      {u.description && (
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                          {u.description}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Materials for Selected Subject / Unit */}
          <div className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-700" />
              Study Materials{" "}
              {selectedUnitId === "ALL"
                ? "(All Units)"
                : `(Unit ${
                    selectedSubject.units.find((u) => u.id === selectedUnitId)?.number ?? ""
                  })`}
            </h3>

            {loadingMaterials ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-44 rounded-2xl" />
                ))}
              </div>
            ) : materials.length === 0 ? (
              <EmptyState
                title="No materials uploaded for this unit yet"
                description="Select another unit above or check back once admins upload materials."
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {materials.map((m) => (
                  <Card key={m.id} className="flex flex-col justify-between">
                    <CardContent className="pt-5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <Badge variant="blue">
                          {MATERIAL_TYPE_LABELS[m.materialType] || m.materialType}
                        </Badge>
                        <button
                          onClick={() => toggleBookmark(m.id)}
                          className={`rounded-lg p-1.5 cursor-pointer ${
                            m.isBookmarked ? "text-amber-500" : "text-slate-400 hover:text-slate-600"
                          }`}
                          title="Bookmark"
                        >
                          <Bookmark
                            className="h-4 w-4"
                            fill={m.isBookmarked ? "currentColor" : "none"}
                          />
                        </button>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {m.title}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {m.unit ? `Unit ${m.unit.number}: ${m.unit.title}` : "General"} •{" "}
                        {m.fileFormat} • {formatBytes(m.fileSize)}
                      </p>
                      <p className="text-[11px] text-slate-400">{formatDate(m.createdAt)}</p>
                    </CardContent>
                    <div className="px-5 pb-5 flex items-center gap-2">
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() => handleOpenMaterial(m, false)}
                      >
                        {basicAccess ? <Eye className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                        {basicAccess ? "View PDF" : "Locked"}
                      </Button>
                      {m.allowDownload && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenMaterial(m, true)}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Subjects Directory View */
        <>
          <Card>
            <CardContent className="p-4 grid gap-3 sm:grid-cols-4">
              <div className="relative sm:col-span-2">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <Input
                  placeholder="Search subject name or code (e.g. BCS501, DBMS)..."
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
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="h-40 rounded-2xl" />
              ))}
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={loadHierarchy} />
          ) : filteredSubjects.length === 0 ? (
            <EmptyState
              title="No subjects found"
              description="Try clearing a branch or semester filter."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSubjects.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => handleSelectSubject(sub)}
                  className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-blue-600 transition-all flex flex-col justify-between gap-4 cursor-pointer group"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="blue">{sub.code}</Badge>
                      <span className="text-xs font-medium text-slate-500">
                        {sub.branch.code} • {sub.semester.name}
                      </span>
                    </div>
                    <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400">
                      {sub.name}
                    </h2>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <span className="font-medium text-slate-600 dark:text-slate-400">
                      {sub.units.length} Units • {sub._count?.studyMaterials ?? 0} Materials
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400">
                      Open Units <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* Secure PDF Viewer Modal */}
      <Modal
        open={viewerModal.open}
        onClose={() => setViewerModal((v) => ({ ...v, open: false }))}
        title={viewerModal.title}
        maxWidth="max-w-5xl"
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-blue-600" />
              Secure short-lived signed viewer
            </span>
            <a
              href={viewerModal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-blue-700 font-medium hover:underline"
            >
              Open in New Tab <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          {viewerModal.mimeType.startsWith("image/") ? (
            <img
              src={viewerModal.url}
              alt={viewerModal.title}
              className="w-full max-h-[70vh] object-contain rounded-xl border"
            />
          ) : (
            <iframe
              src={viewerModal.url}
              title={viewerModal.title}
              className="w-full h-[70vh] rounded-xl border bg-slate-100"
            />
          )}
        </div>
      </Modal>
    </div>
  );
}
