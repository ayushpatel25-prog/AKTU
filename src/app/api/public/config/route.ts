import { handleApiError, jsonOk } from "@/lib/http";
import { isGeminiConfigured, isRazorpayConfigured } from "@/lib/env";
import { getAppSettings } from "@/services/settings.service";

export async function GET() {
  try {
    const settings = await getAppSettings();
    return jsonOk({
      basicAccessPrice: settings.basic_access_price,
      basicAccessDurationDays: settings.basic_access_duration_days,
      freeAiLimit: settings.free_ai_limit,
      premiumAiEnabled: settings.premium_ai_enabled,
      premiumAiPrice: settings.premium_ai_price,
      maintenanceMode: settings.maintenance_mode,
      announcementsEnabled: settings.announcements_enabled,
      upiId: settings.upi_id,
      upiName: settings.upi_name,
      upiInstructions: settings.upi_instructions,
      razorpayEnabled: isRazorpayConfigured(),
      geminiConfigured: isGeminiConfigured(),
      allowedFileTypes: settings.allowed_file_types,
      maxUploadSizeMb: settings.max_upload_size_mb,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
