import { NextRequest } from "next/server";
import { AiUsageStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonOk } from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);

    const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000);
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const [
      totalRequests,
      successfulRequests,
      failedRequests,
      totalFreeUsers,
      totalPremiumUsers,
      costAgg,
      recentUsages,
      groupedByUser,
      premiumSubs,
    ] = await Promise.all([
      prisma.aiUsage.count({
        where: { status: { in: [AiUsageStatus.SUCCESS, AiUsageStatus.FAILED] } },
      }),
      prisma.aiUsage.count({ where: { status: AiUsageStatus.SUCCESS } }),
      prisma.aiUsage.count({ where: { status: AiUsageStatus.FAILED } }),
      prisma.user.count({ where: { role: UserRole.STUDENT, aiPremium: false } }),
      prisma.user.count({ where: { role: UserRole.STUDENT, aiPremium: true } }),
      prisma.aiUsage.aggregate({
        where: { status: AiUsageStatus.SUCCESS },
        _sum: {
          inputTokens: true,
          outputTokens: true,
          estimatedCost: true,
        },
      }),
      prisma.aiUsage.findMany({
        where: {
          createdAt: { gte: thirtyDaysAgo },
          status: { in: [AiUsageStatus.SUCCESS, AiUsageStatus.FAILED] },
        },
        select: {
          createdAt: true,
          status: true,
          estimatedCost: true,
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.aiUsage.groupBy({
        by: ["userId"],
        where: { status: AiUsageStatus.SUCCESS },
        _count: { id: true },
        _sum: { inputTokens: true, outputTokens: true, estimatedCost: true },
        orderBy: { _count: { id: "desc" } },
        take: 15,
      }),
      prisma.subscription.findMany({
        where: {
          planType: "AI_PREMIUM",
          startsAt: { gte: sixMonthsAgo },
        },
        select: { startsAt: true },
      }),
    ]);

    const topUserIds = groupedByUser.map((g) => g.userId);
    const topUserRecords = topUserIds.length
      ? await prisma.user.findMany({
          where: { id: { in: topUserIds } },
          select: {
            id: true,
            name: true,
            email: true,
            aiPremium: true,
            branch: { select: { code: true } },
          },
        })
      : [];
    const userMap = new Map(topUserRecords.map((u) => [u.id, u]));

    const topUsers = groupedByUser.map((g) => ({
      user: userMap.get(g.userId) ?? { id: g.userId, name: "Unknown", email: "", aiPremium: false },
      successCount: g._count.id,
      inputTokens: g._sum.inputTokens ?? 0,
      outputTokens: g._sum.outputTokens ?? 0,
      estimatedCost: Number((g._sum.estimatedCost ?? 0).toFixed(5)),
    }));

    // Daily usage bucket (last 14 days)
    const dailyMap = new Map<string, { date: string; success: number; failed: number }>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, { date: key, success: 0, failed: 0 });
    }
    for (const u of recentUsages) {
      const key = u.createdAt.toISOString().slice(0, 10);
      const bucket = dailyMap.get(key);
      if (bucket) {
        if (u.status === AiUsageStatus.SUCCESS) bucket.success++;
        else if (u.status === AiUsageStatus.FAILED) bucket.failed++;
      }
    }

    // Monthly usage & premium growth (last 6 months)
    const monthlyMap = new Map<
      string,
      { month: string; requests: number; premiumSignups: number }
    >();
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const key = d.toISOString().slice(0, 7);
      monthlyMap.set(key, { month: key, requests: 0, premiumSignups: 0 });
    }
    for (const u of recentUsages) {
      const key = u.createdAt.toISOString().slice(0, 7);
      const bucket = monthlyMap.get(key);
      if (bucket && u.status === AiUsageStatus.SUCCESS) bucket.requests++;
    }
    for (const sub of premiumSubs) {
      const key = sub.startsAt.toISOString().slice(0, 7);
      const bucket = monthlyMap.get(key);
      if (bucket) bucket.premiumSignups++;
    }

    return jsonOk({
      summary: {
        totalRequests,
        successfulRequests,
        failedRequests,
        totalFreeUsers,
        totalPremiumUsers,
        totalInputTokens: costAgg._sum.inputTokens ?? 0,
        totalOutputTokens: costAgg._sum.outputTokens ?? 0,
        estimatedCostUsd: Number((costAgg._sum.estimatedCost ?? 0).toFixed(5)),
      },
      dailyUsage: Array.from(dailyMap.values()),
      monthlyUsage: Array.from(monthlyMap.values()),
      topUsers,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
