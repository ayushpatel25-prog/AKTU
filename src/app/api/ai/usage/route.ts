import { NextRequest } from "next/server";
import { AppError, handleApiError, jsonOk } from "@/lib/http";
import { getSessionUser } from "@/services/auth.service";
import { getUserAiQuotaStatus } from "@/services/gemini.service";
import { getAppSettings } from "@/services/settings.service";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (user?.isBlocked) {
      throw new AppError("Account suspended", 403, "ACCOUNT_BLOCKED");
    }
    if (!user) {
      const settings = await getAppSettings();
      return jsonOk({
        isPremium: false,
        freeLimit: settings.free_ai_limit,
        freeUsed: 0,
        remainingFree: settings.free_ai_limit,
        dailyLimit: settings.ai_daily_limit,
        dailyUsed: 0,
        dailyRemaining: settings.ai_daily_limit,
        maxInputChars: settings.max_input_chars,
        premiumAiEnabled: settings.premium_ai_enabled,
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      });
    }
    const quota = await getUserAiQuotaStatus(user.id);
    return jsonOk(quota);
  } catch (err) {
    return handleApiError(err);
  }
}
