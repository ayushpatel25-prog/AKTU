import { NextRequest } from "next/server";
import { AiUsageStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError, handleApiError, jsonOk } from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin(req);
    const { id } = await context.params;

    const student = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        collegeName: true,
        rollNumber: true,
        basicAccess: true,
        basicAccessGrantedAt: true,
        basicAccessExpiresAt: true,
        aiPremium: true,
        aiPremiumGrantedAt: true,
        isBlocked: true,
        blockedReason: true,
        createdAt: true,
        updatedAt: true,
        branch: { select: { id: true, name: true, code: true } },
        semester: { select: { id: true, name: true, number: true, year: true } },
        payments: { orderBy: { createdAt: "desc" } },
        accessRequests: { orderBy: { createdAt: "desc" } },
        premiumRequests: { orderBy: { createdAt: "desc" } },
        subscriptions: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!student) {
      throw new AppError("Student not found", 404, "STUDENT_NOT_FOUND");
    }

    const [aiSuccessCount, aiFailedCount, recentAiUsages] = await Promise.all([
      prisma.aiUsage.count({
        where: { userId: id, status: AiUsageStatus.SUCCESS },
      }),
      prisma.aiUsage.count({
        where: { userId: id, status: AiUsageStatus.FAILED },
      }),
      prisma.aiUsage.findMany({
        where: { userId: id },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
    ]);

    return jsonOk({
      student,
      aiStats: {
        successCount: aiSuccessCount,
        failedCount: aiFailedCount,
        recentUsages: recentAiUsages,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
