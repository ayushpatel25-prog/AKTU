import { prisma } from "@/lib/prisma";

export interface AppSettingsMap {
  basic_access_price: number;
  basic_access_duration_days: number;
  free_ai_limit: number;
  premium_ai_enabled: boolean;
  premium_ai_price: number;
  premium_ai_approval_method: string;
  ai_daily_limit: number;
  max_input_chars: number;
  gemini_model: string;
  allowed_file_types: string;
  max_upload_size_mb: number;
  maintenance_mode: boolean;
  announcements_enabled: boolean;
  upi_id: string;
  upi_name: string;
  upi_instructions: string;
}

export const DEFAULT_APP_SETTINGS: Record<
  keyof AppSettingsMap,
  { value: string; category: string; description: string }
> = {
  basic_access_price: {
    value: "20",
    category: "payments",
    description: "Basic study material access price in INR",
  },
  basic_access_duration_days: {
    value: "0",
    category: "payments",
    description: "Basic access duration in days (0 = lifetime)",
  },
  free_ai_limit: {
    value: "4",
    category: "ai",
    description: "Number of free successful AI summaries per student",
  },
  premium_ai_enabled: {
    value: "true",
    category: "ai",
    description: "Enable or disable Premium AI Summarizer tier",
  },
  premium_ai_price: {
    value: "99",
    category: "ai",
    description: "Premium AI access price in INR (informational / manual approval)",
  },
  premium_ai_approval_method: {
    value: "MANUAL",
    category: "ai",
    description: "Approval method for Premium AI requests (MANUAL or PAYMENT)",
  },
  ai_daily_limit: {
    value: "40",
    category: "ai",
    description: "Daily fair-use AI request limit for premium students",
  },
  max_input_chars: {
    value: "18000",
    category: "ai",
    description: "Maximum input character length for Gemini summarization",
  },
  gemini_model: {
    value: process.env.GEMINI_DEFAULT_MODEL || "gemini-2.5-flash",
    category: "ai",
    description: "Google Gemini model identifier",
  },
  allowed_file_types: {
    value:
      "application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg,image/webp",
    category: "uploads",
    description: "Comma-separated allowed MIME types for material uploads",
  },
  max_upload_size_mb: {
    value: "20",
    category: "uploads",
    description: "Maximum file upload size in MB",
  },
  maintenance_mode: {
    value: "false",
    category: "platform",
    description: "Enable maintenance banner and restrict student writes",
  },
  announcements_enabled: {
    value: "true",
    category: "platform",
    description: "Show announcements to students",
  },
  upi_id: {
    value: "aktustudyhub@upi",
    category: "payments",
    description: "UPI ID shown for manual UPI payments",
  },
  upi_name: {
    value: "AKTU Study Hub",
    category: "payments",
    description: "Payee display name for manual UPI payments",
  },
  upi_instructions: {
    value:
      "Scan or pay to our UPI ID, then enter your 12-digit UTR / Transaction Reference ID and upload the payment screenshot.",
    category: "payments",
    description: "Instructions displayed on the manual UPI payment form",
  },
};

export async function getAppSettings(): Promise<AppSettingsMap> {
  const rows = await prisma.appSetting.findMany();
  const map = new Map<string, string>();
  for (const [k, v] of Object.entries(DEFAULT_APP_SETTINGS)) {
    map.set(k, v.value);
  }
  for (const row of rows) {
    map.set(row.key, row.value);
  }

  return {
    basic_access_price: Math.max(1, Number(map.get("basic_access_price")) || 20),
    basic_access_duration_days: Math.max(0, Number(map.get("basic_access_duration_days")) || 0),
    free_ai_limit: Math.max(0, Number(map.get("free_ai_limit")) || 4),
    premium_ai_enabled: map.get("premium_ai_enabled") !== "false",
    premium_ai_price: Math.max(0, Number(map.get("premium_ai_price")) || 99),
    premium_ai_approval_method: map.get("premium_ai_approval_method") || "MANUAL",
    ai_daily_limit: Math.max(1, Number(map.get("ai_daily_limit")) || 40),
    max_input_chars: Math.max(500, Number(map.get("max_input_chars")) || 18000),
    gemini_model: map.get("gemini_model") || "gemini-2.5-flash",
    allowed_file_types:
      map.get("allowed_file_types") || DEFAULT_APP_SETTINGS.allowed_file_types.value,
    max_upload_size_mb: Math.max(1, Number(map.get("max_upload_size_mb")) || 20),
    maintenance_mode: map.get("maintenance_mode") === "true",
    announcements_enabled: map.get("announcements_enabled") !== "false",
    upi_id: map.get("upi_id") || "aktustudyhub@upi",
    upi_name: map.get("upi_name") || "AKTU Study Hub",
    upi_instructions:
      map.get("upi_instructions") || DEFAULT_APP_SETTINGS.upi_instructions.value,
  };
}
