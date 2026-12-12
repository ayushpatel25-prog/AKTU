import { NextRequest } from "next/server";
import { Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonOk, parsePagination } from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);
    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp);

    const q = sp.get("q")?.trim() || undefined;
    const branchId = sp.get("branchId") || undefined;
    const semesterId = sp.get("semesterId") || undefined;
    const basicAccess = sp.get("basicAccess");
    const aiPremium = sp.get("aiPremium");
    const isBlocked = sp.get("isBlocked");

    const where: Prisma.UserWhereInput = {
      role: UserRole.STUDENT,
      ...(branchId ? { branchId } : {}),
      ...(semesterId ? { semesterId } : {}),
      ...(basicAccess === "true" || basicAccess === "false"
        ? { basicAccess: basicAccess === "true" }
        : {}),
      ...(aiPremium === "true" || aiPremium === "false"
        ? { aiPremium: aiPremium === "true" }
        : {}),
      ...(isBlocked === "true" || isBlocked === "false"
        ? { isBlocked: isBlocked === "true" }
        : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { collegeName: { contains: q, mode: "insensitive" } },
              { rollNumber: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [students, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          name: true,
          email: true,
          collegeName: true,
          rollNumber: true,
          basicAccess: true,
          aiPremium: true,
          isBlocked: true,
          createdAt: true,
          branch: { select: { id: true, name: true, code: true } },
          semester: { select: { id: true, name: true, number: true } },
          _count: {
            select: {
              aiUsages: true,
              payments: true,
            },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return jsonOk({
      students,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
