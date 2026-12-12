import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { AppError, handleApiError, jsonOk } from "@/lib/http";
import { getSessionUser, hasEffectiveBasicAccess } from "@/services/auth.service";
import { getAppSettings } from "@/services/settings.service";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (user?.isBlocked) {
      throw new AppError("Account suspended", 403, "ACCOUNT_BLOCKED");
    }

    const settings = await getAppSettings();
    if (!user) {
      return jsonOk({
        basicAccess: false,
        basicAccessExpiresAt: null,
        aiPremium: false,
        basicAccessPrice: settings.basic_access_price,
        premiumAiPrice: settings.premium_ai_price,
        premiumAiEnabled: settings.premium_ai_enabled,
        accessRequests: [],
        payments: [],
        premiumRequests: [],
      });
    }

    const [accessRequests, payments, premiumRequests] = await Promise.all([
      prisma.accessRequest.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.payment.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.premiumRequest.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
    ]);

    return jsonOk({
      basicAccess: hasEffectiveBasicAccess(user),
      basicAccessExpiresAt: user.basicAccessExpiresAt,
      aiPremium: user.aiPremium,
      basicAccessPrice: settings.basic_access_price,
      premiumAiPrice: settings.premium_ai_price,
      premiumAiEnabled: settings.premium_ai_enabled,
      accessRequests,
      payments,
      premiumRequests,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
