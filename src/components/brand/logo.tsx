"use client";

import React from "react";
import Link from "next/link";
import { BookOpen, Moon, Sun } from "lucide-react";
import { useApp } from "@/components/providers/app-providers";

export function BrandLogo({ href = "/", subtitle }: { href?: string; subtitle?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-700 text-white shadow-xs group-hover:bg-blue-800 transition-colors">
        <BookOpen className="h-5 w-5" />
      </div>
      <div className="leading-tight">
        <span className="block text-base font-bold tracking-tight text-slate-900 dark:text-white">
          AKTU Study Hub
        </span>
        {subtitle && (
          <span className="block text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
            {subtitle}
          </span>
        )}
      </div>
    </Link>
  );
}

export function ThemeToggle() {
  const { theme, toggleTheme } = useApp();
  return (
    <button
      onClick={toggleTheme}
      type="button"
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors cursor-pointer"
      title={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
      aria-label="Toggle color theme"
    >
      {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
    </button>
  );
}
