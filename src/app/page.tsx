import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  FileText,
  Layers,
  LockOpen,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { BrandLogo, ThemeToggle } from "@/components/brand/logo";

export default function LandingPage() {
  const offerings = [
    {
      title: "Subjects & Units",
      desc: "Pick your AKTU subject and click to view all 5 units & materials.",
      href: "/dashboard/subjects",
      icon: Layers,
      cta: "Browse Subjects",
    },
    {
      title: "Unit-Wise Notes",
      desc: "B.Tech notes organized by Branch, Semester, Subject & Unit.",
      href: "/dashboard/notes",
      icon: BookOpen,
      cta: "Browse Notes",
    },
    {
      title: "Previous Year Papers (PYQs)",
      desc: "AKTU semester exam question papers for targeted practice.",
      href: "/dashboard/pyqs",
      icon: FileText,
      cta: "Browse PYQs",
    },
    {
      title: "Short Notes",
      desc: "Concise revision sheets, definitions & formulas for exams.",
      href: "/dashboard/short-notes",
      icon: Zap,
      cta: "Open Short Notes",
    },
    {
      title: "AI Notes Summarizer",
      desc: "4 free Gemini AI exam-oriented summaries (no login required).",
      href: "/dashboard/ai-summarizer",
      icon: Sparkles,
      cta: "Try AI Summarizer",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      {/* Header: Direct navigation + Admin Login only */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo subtitle="AKTU Academic Resources" />
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              href="/admin/login"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
              Admin Login
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-4 text-xs sm:text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
            >
              Open Study Hub
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 space-y-10">
        {/* Direct Value Statement */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              AKTU Notes, PYQs, Short Notes &amp; AI Summarizer
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              No student signup required. Browse directly, use 4 free Gemini AI summaries, and
              unlock all protected PDFs for ₹20 using only your <strong>Name</strong> and{" "}
              <strong>Payment Screenshot</strong>.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/dashboard/notes"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
              >
                Explore Study Materials
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard/requests"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 dark:border-indigo-900 dark:bg-indigo-950/40 px-5 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 transition-colors"
              >
                <LockOpen className="h-4 w-4" />
                Unlock Full Access (₹20)
              </Link>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 shrink-0 lg:w-80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                Full Access Pass
              </span>
              <span className="text-2xl font-extrabold text-slate-900 dark:text-white">₹20</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Pay via UPI &amp; upload screenshot with your name. Admin verifies and unlocks all
              Notes, PYQs &amp; Short Notes.
            </p>
            <Link
              href="/dashboard/requests"
              className="mt-2 inline-flex w-full h-9 items-center justify-center rounded-lg bg-indigo-600 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              Upload Name &amp; Payment Screenshot
            </Link>
          </div>
        </section>

        {/* Direct Offerings Grid */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {offerings.map((item) => (
            <Link
              key={item.title}
              href={item.href}
              className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between hover:border-blue-500 transition-colors"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-400">
                  <item.icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 group-hover:gap-2 transition-all">
                {item.cta}
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-6">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} AKTU Study Hub</span>
          <Link href="/admin/login" className="font-medium hover:text-slate-900 dark:hover:text-white">
            Admin Portal
          </Link>
        </div>
      </footer>
    </div>
  );
}
