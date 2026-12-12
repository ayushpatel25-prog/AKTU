"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Filter,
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

interface MaterialItem {
  id: string;
  title: string;
  description: string | null;
  materialType: string;
  fileFormat: string;
  mimeType: string;
  fileSize: number;
  allowDownload: boolean;
  viewCount: number;
  downloadCount: number;
  createdAt: string;
  isBookmarked: boolean;
  course: { id: string; code: string; name: string };
  branch: { id: string; code: string; name: string };
  semester: { id: string; name: string; number: number; year: number };
  subject: { id: string; code: string; name: string };
  unit: { id: string; number: number; title: string } | null;
}

interface HierarchyData {
  courses: { id: string; code: string; name: string }[];
  branches: { id: string; code: string; name: string; courseId: string }[];
  semesters: { id: string; name: string; number: number; year: number; courseId: string }[];
  subjects: {
    id: string;
    code: string;
    name: string;
    branchId: string;
    semesterId: string;
    units: { id: string; number: number; title: string }[];
  }[];
}

export function MaterialBrowser({
  defaultMaterialType = "",
  heading,
  subheading,
}: {
  defaultMaterialType?: string;
  heading: string;
  subheading: string;
}) {
  const { toast } = useApp();
  const [hierarchy, setHierarchy] = useState<HierarchyData | null>(null);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [basicAccess, setBasicAccess] = useState<boolean>(true);

  const [filters, setFilters] = useState({
    q: "",
    courseId: "",
    branchId: "",
    year: "",
    semesterId: "",
    subjectId: "",
    unitId: "",
    materialType: defaultMaterialType,
  });

  const [viewerModal, setViewerModal] = useState<{
    open: boolean;
    title: string;
    url: string;
    mimeType: string;
    allowDownload: boolean;
    materialId: string;
  }>({
    open: false,
    title: "",
    url: "",
    mimeType: "",
    allowDownload: false,
    materialId: "",
  });

  useEffect(() => {
    Promise.all([
      fetch("/api/academic/hierarchy").then((r) => r.json()),
      fetch("/api/auth/me").then((r) => r.json()),
    ])
      .then(([hierJson, meJson]) => {
        if (hierJson?.success) setHierarchy(hierJson.data);
        if (meJson?.success) {
          setBasicAccess(Boolean(meJson.data.user.effectiveBasicAccess));
        }
      })
      .catch(() => {});
  }, []);

  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (filters.q) sp.set("q", filters.q);
      if (filters.courseId) sp.set("courseId", filters.courseId);
      if (filters.branchId) sp.set("branchId", filters.branchId);
      if (filters.year) sp.set("year", filters.year);
      if (filters.semesterId) sp.set("semesterId", filters.semesterId);
      if (filters.subjectId) sp.set("subjectId", filters.subjectId);
      if (filters.unitId) sp.set("unitId", filters.unitId);
      if (filters.materialType) sp.set("materialType", filters.materialType);

      const res = await fetch(`/api/student/materials?${sp.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Failed to load study materials");
        return;
      }
      setMaterials(json.data.materials || []);
    } catch {
      setError("Network error while loading materials");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);

  const filteredSubjects = useMemo(() => {
    if (!hierarchy) return [];
    return hierarchy.subjects.filter((s) => {
      if (filters.branchId && s.branchId !== filters.branchId) return false;
      if (filters.semesterId && s.semesterId !== filters.semesterId) return false;
      return true;
    });
  }, [hierarchy, filters.branchId, filters.semesterId]);

  const availableUnits = useMemo(() => {
    if (!filters.subjectId) return [];
    return filteredSubjects.find((s) => s.id === filters.subjectId)?.units || [];
  }, [filteredSubjects, filters.subjectId]);

  async function handleOpenMaterial(item: MaterialItem, download = false) {
    try {
      const res = await fetch(
        `/api/student/materials/${item.id}?download=${download ? "true" : "false"}`
      );
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: res.status === 403 ? "Access Required" : "Unable to open file",
          description: json?.error?.message || "Please activate Basic Access (₹20).",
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
        allowDownload: item.allowDownload,
        materialId: item.id,
      });
    } catch {
      toast({ title: "Failed to load secure document", variant: "error" });
    }
  }

  async function toggleBookmark(materialId: string) {
    try {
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
    } catch {
      toast({ title: "Could not update bookmark", variant: "error" });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{heading}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{subheading}</p>
        </div>
        {!basicAccess && (
          <Link href="/dashboard/requests">
            <Button variant="primary">
              <Lock className="h-4 w-4" />
              Activate Basic Access (₹20)
            </Button>
          </Link>
        )}
      </div>

      {!basicAccess && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Lock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                Basic Access Required to Open PDFs
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                You can browse the full catalog below. Activate one-time ₹20 Basic Access via Razorpay or Manual UPI to view and download protected documents.
              </p>
            </div>
          </div>
          <Link href="/dashboard/requests" className="shrink-0">
            <Button size="sm">Unlock Now</Button>
          </Link>
        </div>
      )}

      {/* Filter Bar */}
      <Card>
        <CardContent className="pt-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            Academic Hierarchy Filters
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative sm:col-span-2 lg:col-span-2">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <Input
                placeholder="Search title, subject name, or AKTU code (e.g. BCS501)..."
                value={filters.q}
                onChange={(e) => setFilters({ ...filters, q: e.target.value })}
                className="pl-9"
              />
            </div>
            <Select
              value={filters.branchId}
              onChange={(e) =>
                setFilters({ ...filters, branchId: e.target.value, subjectId: "", unitId: "" })
              }
            >
              <option value="">All Branches</option>
              {hierarchy?.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name}
                </option>
              ))}
            </Select>
            <Select
              value={filters.year}
              onChange={(e) => setFilters({ ...filters, year: e.target.value })}
            >
              <option value="">All Years</option>
              <option value="1">1st Year</option>
              <option value="2">2nd Year</option>
              <option value="3">3rd Year</option>
              <option value="4">4th Year</option>
            </Select>
            <Select
              value={filters.semesterId}
              onChange={(e) =>
                setFilters({ ...filters, semesterId: e.target.value, subjectId: "", unitId: "" })
              }
            >
              <option value="">All Semesters</option>
              {hierarchy?.semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (Year {s.year})
                </option>
              ))}
            </Select>
            <Select
              value={filters.subjectId}
              onChange={(e) => setFilters({ ...filters, subjectId: e.target.value, unitId: "" })}
            >
              <option value="">All Subjects</option>
              {filteredSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </Select>
            <Select
              value={filters.unitId}
              onChange={(e) => setFilters({ ...filters, unitId: e.target.value })}
              disabled={!filters.subjectId}
            >
              <option value="">All Units</option>
              {availableUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  Unit {u.number}: {u.title}
                </option>
              ))}
            </Select>
            {!defaultMaterialType && (
              <Select
                value={filters.materialType}
                onChange={(e) => setFilters({ ...filters, materialType: e.target.value })}
              >
                <option value="">All Material Types</option>
                {Object.entries(MATERIAL_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Materials Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-52 w-full rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={fetchMaterials} />
      ) : materials.length === 0 ? (
        <EmptyState
          title="No study materials matched your filters"
          description="Try clearing a semester or subject filter, or check back as admins upload new AKTU resources."
          action={
            <Button
              variant="outline"
              onClick={() =>
                setFilters({
                  q: "",
                  courseId: "",
                  branchId: "",
                  year: "",
                  semesterId: "",
                  subjectId: "",
                  unitId: "",
                  materialType: defaultMaterialType,
                })
              }
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {materials.map((m) => (
            <Card key={m.id} className="flex flex-col justify-between">
              <CardContent className="pt-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="blue">
                    {MATERIAL_TYPE_LABELS[m.materialType] || m.materialType}
                  </Badge>
                  <button
                    onClick={() => toggleBookmark(m.id)}
                    className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                      m.isBookmarked
                        ? "text-amber-500 bg-amber-50 dark:bg-amber-950"
                        : "text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                    title={m.isBookmarked ? "Remove bookmark" : "Bookmark material"}
                  >
                    <Bookmark className="h-4 w-4" fill={m.isBookmarked ? "currentColor" : "none"} />
                  </button>
                </div>

                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white line-clamp-2">
                    {m.title}
                  </h3>
                  <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400 mt-1">
                    {m.subject.code} — {m.subject.name}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {m.branch.code} • {m.semester.name}
                    {m.unit ? ` • Unit ${m.unit.number}` : ""}
                  </p>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span>
                    {m.fileFormat} • {formatBytes(m.fileSize)}
                  </span>
                  <span>{formatDate(m.createdAt)}</span>
                </div>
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
                    title="Download file"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Secure PDF / Document Viewer Modal */}
      <Modal
        open={viewerModal.open}
        onClose={() => setViewerModal((v) => ({ ...v, open: false }))}
        title={viewerModal.title}
        maxWidth="max-w-5xl"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-blue-600" />
              Secure short-lived signed viewer (expires in 3 minutes)
            </span>
            <div className="flex items-center gap-2">
              <a
                href={viewerModal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 font-medium hover:underline"
              >
                Open in New Tab <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          {viewerModal.mimeType.startsWith("image/") ? (
            <img
              src={viewerModal.url}
              alt={viewerModal.title}
              className="w-full max-h-[70vh] object-contain rounded-xl border border-slate-200 dark:border-slate-800"
            />
          ) : (
            <iframe
              src={viewerModal.url}
              title={viewerModal.title}
              className="w-full h-[70vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100"
            />
          )}
        </div>
      </Modal>
    </div>
  );
}
