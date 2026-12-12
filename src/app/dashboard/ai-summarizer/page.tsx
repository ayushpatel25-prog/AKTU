"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  FileUp,
  History,
  Lock,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-providers";
import { AI_MODE_LABELS, formatDateTime } from "@/lib/utils";

interface QuotaInfo {
  isPremium: boolean;
  freeLimit: number;
  freeUsed: number;
  remainingFree: number | null;
  dailyLimit: number;
  dailyUsed: number;
  maxInputChars: number;
  premiumAiEnabled: boolean;
  geminiConfigured: boolean;
}

interface SummaryHistoryItem {
  id: string;
  title: string;
  mode: string;
  inputExcerpt: string;
  summaryOutput: string;
  createdAt: string;
}

export default function AiSummarizerPage() {
  const { toast } = useApp();
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [history, setHistory] = useState<SummaryHistoryItem[]>([]);
  const [loadingInit, setLoadingInit] = useState(true);

  const [title, setTitle] = useState("");
  const [mode, setMode] = useState("EXAM_ORIENTED");
  const [text, setText] = useState("");
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [requestingPremium, setRequestingPremium] = useState(false);

  const loadQuotaAndHistory = useCallback(async () => {
    setLoadingInit(true);
    try {
      const [qRes, hRes] = await Promise.all([
        fetch("/api/ai/usage"),
        fetch("/api/ai/history"),
      ]);
      const qJson = await qRes.json();
      const hJson = await hRes.json();
      if (qJson?.success) setQuota(qJson.data);
      if (hJson?.success) setHistory(hJson.data.summaries || []);
    } finally {
      setLoadingInit(false);
    }
  }, []);

  useEffect(() => {
    loadQuotaAndHistory();
  }, [loadQuotaAndHistory]);

  const freeExhausted =
    quota !== null && !quota.isPremium && (quota.remainingFree ?? 0) <= 0;

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_000_000) {
      toast({ title: "File too large", description: "Please upload text files under 1 MB.", variant: "error" });
      return;
    }
    if (file.type === "text/plain" || file.name.endsWith(".txt") || file.name.endsWith(".md")) {
      const content = await file.text();
      setText(content.slice(0, quota?.maxInputChars || 18000));
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, ""));
      toast({ title: "Document text loaded", variant: "success" });
    } else {
      toast({
        title: "Copy & paste PDF text",
        description: "For PDF/DOCX files, paste the section text directly for highest exam accuracy.",
        variant: "info",
      });
    }
  }

  async function handleGenerate(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (text.trim().length < 30) {
      toast({ title: "Please enter at least 30 characters of notes.", variant: "error" });
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/ai/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title || undefined, mode, text }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: "Summarization failed",
          description: json?.error?.message || "Unable to generate summary.",
          variant: "error",
        });
        // Refresh quota (failed calls never consume free attempts)
        loadQuotaAndHistory();
        return;
      }

      setResult(json.data.summary.summaryOutput);
      setQuota(json.data.quota);
      setHistory((prev) => [json.data.summary, ...prev]);
      toast({ title: "Exam summary generated!", variant: "success" });
    } catch {
      toast({ title: "Network error during AI summarization", variant: "error" });
    } finally {
      setGenerating(false);
    }
  }

  async function handleCopy() {
    if (!result) return;
    await navigator.clipboard.writeText(result);
    setCopied(true);
    toast({ title: "Copied to clipboard", variant: "success" });
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleRequestPremium() {
    setRequestingPremium(true);
    try {
      const res = await fetch("/api/ai/premium-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestNote: "Requesting Premium AI Summarizer access for AKTU exam prep." }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: "Request notice",
          description: json?.error?.message || "Could not submit request",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Premium AI request submitted!",
        description: "Admin will review your request shortly.",
        variant: "success",
      });
    } finally {
      setRequestingPremium(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-indigo-600" />
            Gemini AI Exam Summarizer
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Convert lengthy AKTU notes into crisp, structured university exam answers.
          </p>
        </div>

        {quota && (
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5">
            {quota.isPremium ? (
              <div>
                <Badge variant="indigo">Premium AI Active</Badge>
                <p className="text-[11px] text-slate-500 mt-1">
                  Today: {quota.dailyUsed} / {quota.dailyLimit} requests
                </p>
              </div>
            ) : (
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Free summaries used: {quota.freeUsed}/{quota.freeLimit}
                </p>
                <p className="text-[11px] text-slate-500">
                  Remaining attempts: {quota.remainingFree ?? 0}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {quota && !quota.geminiConfigured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 p-4 text-xs text-amber-800 dark:text-amber-200">
          <strong>Configuration Notice:</strong> <code>GEMINI_API_KEY</code> is not currently set in server environment variables. API calls will return a 503 notice and will <strong>not</strong> consume your free attempts.
        </div>
      )}

      {freeExhausted && (
        <Card className="border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/30">
          <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Lock className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-indigo-950 dark:text-indigo-100">
                  You have used all your free AI summaries.
                </h3>
                <p className="text-xs text-indigo-800 dark:text-indigo-300 mt-0.5">
                  Request Premium AI Access for unlimited semester exam revision summaries.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="secondary"
                onClick={handleRequestPremium}
                disabled={requestingPremium}
              >
                {requestingPremium ? "Submitting..." : "Request Premium AI Access"}
              </Button>
              <Link href="/dashboard/requests">
                <Button variant="outline" size="sm">
                  View Status
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Input Form */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Study Material Input</CardTitle>
            <CardDescription>
              Paste your syllabus topic or notes, choose a style, and generate.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleGenerate} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="summary-title">Topic Title (Optional)</Label>
                  <Input
                    id="summary-title"
                    placeholder="e.g. DBMS B-Trees & Indexing"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="summary-mode">Summarization Style</Label>
                  <Select
                    id="summary-mode"
                    value={mode}
                    onChange={(e) => setMode(e.target.value)}
                  >
                    {Object.entries(AI_MODE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label htmlFor="study-text" className="mb-0">
                    Notes / Text Content *
                  </Label>
                  <label className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 cursor-pointer hover:underline">
                    <FileUp className="h-3.5 w-3.5" />
                    Load .txt / .md
                    <input
                      type="file"
                      accept=".txt,.md,text/plain"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <Textarea
                  id="study-text"
                  rows={11}
                  placeholder="Paste AKTU textbook excerpt, lecture notes, or syllabus topic here (minimum 30 characters)..."
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={quota?.maxInputChars || 18000}
                />
                <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                  <span>{text.length} / {quota?.maxInputChars || 18000} characters</span>
                  <span>Preserves definitions &amp; technical terms</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="submit"
                  variant="secondary"
                  className="flex-1"
                  disabled={generating || freeExhausted}
                >
                  <Sparkles className="h-4 w-4" />
                  {generating ? "Generating with Gemini..." : "Generate Exam Summary"}
                </Button>
                {result && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleGenerate()}
                    disabled={generating || freeExhausted}
                    title="Regenerate summary"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Output Panel */}
        <Card className="lg:col-span-6 flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>AI Output</CardTitle>
              <CardDescription>Structured for AKTU semester exam preparation</CardDescription>
            </div>
            {result && (
              <Button variant="outline" size="sm" onClick={handleCopy}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy"}
              </Button>
            )}
          </CardHeader>
          <CardContent className="flex-1">
            {generating ? (
              <div className="space-y-3">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : result ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 max-h-[440px] overflow-y-auto whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {result}
              </div>
            ) : (
              <EmptyState
                title="Your exam summary will appear here"
                description="Paste your notes on the left and click Generate Exam Summary."
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Previous Summaries History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-4 w-4 text-slate-500" />
            Previous AI Summaries
          </CardTitle>
          <CardDescription>Click any past summary to load it into the viewer</CardDescription>
        </CardHeader>
        <CardContent>
          {loadingInit ? (
            <Skeleton className="h-24 w-full" />
          ) : history.length === 0 ? (
            <p className="text-sm text-slate-500">No saved summaries yet.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTitle(item.title);
                    setMode(item.mode);
                    setResult(item.summaryOutput);
                  }}
                  className="text-left rounded-xl border border-slate-200 dark:border-slate-800 p-4 hover:border-indigo-400 transition-colors cursor-pointer bg-white dark:bg-slate-950"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="indigo">{AI_MODE_LABELS[item.mode] || item.mode}</Badge>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTime(item.createdAt)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 line-clamp-2">{item.inputExcerpt}</p>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
