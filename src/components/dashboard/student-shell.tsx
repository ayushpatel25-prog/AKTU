"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BookOpen,
  FileText,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Megaphone,
  Menu,
  Receipt,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { BrandLogo, ThemeToggle } from "@/components/brand/logo";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface StudentShellProps {
  user: {
    id: string;
    name: string;
    email: string;
    basicAccess: boolean;
    aiPremium: boolean;
    branch?: { code: string; name: string } | null;
    semester?: { name: string } | null;
  };
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/subjects", label: "Subjects & Units", icon: Layers },
  { href: "/dashboard/notes", label: "Notes", icon: BookOpen },
  { href: "/dashboard/pyqs", label: "Previous Year Papers", icon: FileText },
  { href: "/dashboard/short-notes", label: "Short Notes", icon: Zap },
  { href: "/dashboard/ai-summarizer", label: "AI Summarizer", icon: Sparkles },
  { href: "/dashboard/announcements", label: "Announcements", icon: Megaphone },
  { href: "/dashboard/requests", label: "Unlock Access (₹20)", icon: Receipt },
  { href: "/dashboard/support", label: "Support", icon: HelpCircle },
];

export function StudentShell({ user, children }: StudentShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const NavContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="px-2 pt-1 flex items-center justify-between">
          <BrandLogo href="/" subtitle="AKTU Resources" />
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Access Status Pill */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-2">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
            {user.name}
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant={user.basicAccess ? "success" : "warning"}>
              {user.basicAccess ? "Full Access Active" : "Access Locked"}
            </Badge>
            <Badge variant={user.aiPremium ? "indigo" : "default"}>
              {user.aiPremium ? "AI Premium" : "4 Free AI"}
            </Badge>
          </div>
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-blue-700 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
        <Link
          href="/admin/login"
          className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <ShieldCheck className="h-4 w-4 text-indigo-600" />
          Admin Login
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex">
      <aside className="hidden lg:block w-68 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen overflow-y-auto">
        {NavContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full overflow-y-auto shadow-2xl">
            {NavContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {NAV_ITEMS.find((i) =>
                i.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(i.href)
              )?.label || "AKTU Study Hub"}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {!user.basicAccess && (
              <Link
                href="/dashboard/requests"
                className="hidden sm:inline-flex h-8 items-center rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Unlock Access (₹20)
              </Link>
            )}
            <Link
              href="/dashboard/announcements"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              title="Announcements"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-20 lg:pb-8">
          {children}
        </main>

        {/* Mobile Bottom Quick Bar */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-5 h-14">
          {[
            { href: "/dashboard", label: "Home", icon: LayoutDashboard },
            { href: "/dashboard/subjects", label: "Subjects", icon: Layers },
            { href: "/dashboard/notes", label: "Notes", icon: BookOpen },
            { href: "/dashboard/ai-summarizer", label: "AI", icon: Sparkles },
            { href: "/dashboard/requests", label: "Unlock", icon: Receipt },
          ].map((item) => {
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium",
                  active ? "text-blue-700 dark:text-blue-400" : "text-slate-500"
                )}
              >
                <item.icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
