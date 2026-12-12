import { NextRequest } from "next/server";
import { MaterialStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError, handleApiError, jsonOk } from "@/lib/http";
import { getSessionUser, hasEffectiveBasicAccess } from "@/services/auth.service";
import { getUserAiQuotaStatus } from "@/services/gemini.service";
import { getAppSettings } from "@/services/settings.service";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (user?.isBlocked) {
      throw new AppError("Account suspended", 403, "ACCOUNT_BLOCKED");
    }

    const now = new Date();
    const settings = await getAppSettings();

    const [recentMaterials, recentlyViewed, aiQuota, announcements, unreadNotifications, bookmarkCount] =
      await Promise.all([
        prisma.studyMaterial.findMany({
          where: {
            status: MaterialStatus.PUBLISHED,
            ...(user?.branchId ? { branchId: user.branchId } : {}),
          },
          orderBy: { createdAt: "desc" },
          take: 6,
          select: {
            id: true,
            title: true,
            materialType: true,
            fileFormat: true,
            fileSize: true,
            createdAt: true,
            subject: { select: { id: true, name: true, code: true } },
            unit: { select: { id: true, number: true, title: true } },
            semester: { select: { id: true, name: true, number: true } },
            branch: { select: { id: true, name: true, code: true } },
          },
        }),
        user
          ? prisma.materialView.findMany({
              where: { userId: user.id },
              orderBy: { viewedAt: "desc" },
              take: 5,
              include: {
                material: {
                  select: {
                    id: true,
                    title: true,
                    materialType: true,
                    fileFormat: true,
                    subject: { select: { name: true, code: true } },
                    unit: { select: { number: true, title: true } },
                  },
                },
              },
            })
          : Promise.resolve([]),
        user
          ? getUserAiQuotaStatus(user.id)
          : Promise.resolve({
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
            }),
        prisma.announcement.findMany({
          where: {
            isActive: true,
            publishDate: { lte: now },
            OR: [{ expiryDate: null }, { expiryDate: { gte: now } }],
            ...(user
              ? {
                  AND: [
                    {
                      OR: [
                        { targetAudience: "ALL" },
                        ...(user.branchId
                          ? [{ targetAudience: "BRANCH" as const, targetBranchId: user.branchId }]
                          : []),
                        ...(user.semesterId
                          ? [{ targetAudience: "SEMESTER" as const, targetSemesterId: user.semesterId }]
                          : []),
                        ...(user.aiPremium ? [{ targetAudience: "PREMIUM_AI" as const }] : []),
                      ],
                    },
                  ],
                }
              : { targetAudience: "ALL" }),
          },
          orderBy: [{ priority: "desc" }, { publishDate: "desc" }],
          take: 5,
        }),
        user
          ? prisma.notification.count({ where: { userId: user.id, isRead: false } })
          : Promise.resolve(0),
        user ? prisma.bookmark.count({ where: { userId: user.id } }) : Promise.resolve(0),
      ]);

    return jsonOk({
      user: user
        ? { ...user, effectiveBasicAccess: hasEffectiveBasicAccess(user) }
        : {
            id: "guest",
            name: "AKTU Student",
            email: "",
            role: "STUDENT",
            effectiveBasicAccess: false,
            basicAccess: false,
            aiPremium: false,
            branch: null,
            semester: null,
          },
      recentMaterials,
      recentlyViewed: recentlyViewed.map((rv) => ({
        viewedAt: rv.viewedAt,
        ...rv.material,
      })),
      aiQuota,
      announcements,
      unreadNotifications,
      bookmarkCount,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
