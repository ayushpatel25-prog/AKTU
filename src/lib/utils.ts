import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(date: string | Date | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const MATERIAL_TYPE_LABELS: Record<string, string> = {
  NOTES: "Unit Notes",
  PYQ: "Previous Year Paper (PYQ)",
  SHORT_NOTES: "Short Notes",
  IMPORTANT_QUESTIONS: "Important Questions",
  ASSIGNMENTS: "Assignments",
  REFERENCE: "Reference Material",
};

export const AI_MODE_LABELS: Record<string, string> = {
  SHORT_SUMMARY: "Short Summary",
  DETAILED_SUMMARY: "Detailed Summary",
  EXAM_ORIENTED: "Exam-Oriented Summary",
  BULLET_POINTS: "Bullet Points",
  EASY_LANGUAGE: "Easy Language",
  IMPORTANT_QUESTIONS: "Important Questions",
  QUICK_REVISION: "Quick Revision Notes",
};
