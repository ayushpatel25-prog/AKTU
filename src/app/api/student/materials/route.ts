import { NextRequest } from "next/server";
import { MaterialStatus, MaterialType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonOk, parsePagination } from "@/lib/http";
import { getSessionUser } from "@/services/auth.service";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp);

    const courseId = sp.get("courseId") || undefined;
    const branchId = sp.get("branchId") || undefined;
    const semesterId = sp.get("semesterId") || undefined;
    const year = sp.get("year") ? Number(sp.get("year")) : undefined;
    const subjectId = sp.get("subjectId") || undefined;
    const unitId = sp.get("unitId") || undefined;
    const materialType = sp.get("materialType") as MaterialType | null;
    const q = sp.get("q")?.trim() || undefined;

    const where: Prisma.StudyMaterialWhereInput = {
      status: MaterialStatus.PUBLISHED,
      ...(courseId ? { courseId } : {}),
      ...(branchId ? { branchId } : {}),
      ...(semesterId ? { semesterId } : {}),
      ...(year ? { semester: { year } } : {}),
      ...(subjectId ? { subjectId } : {}),
      ...(unitId ? { unitId } : {}),
      ...(materialType ? { materialType } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
              { subject: { name: { contains: q, mode: "insensitive" } } },
              { subject: { code: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    };

    const [items, total, userBookmarks] = await Promise.all([
      prisma.studyMaterial.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          description: true,
          materialType: true,
          fileFormat: true,
          mimeType: true,
          fileSize: true,
          allowDownload: true,
          viewCount: true,
          downloadCount: true,
          createdAt: true,
          course: { select: { id: true, name: true, code: true } },
          branch: { select: { id: true, name: true, code: true } },
          semester: { select: { id: true, name: true, number: true, year: true } },
          subject: { select: { id: true, name: true, code: true } },
          unit: { select: { id: true, number: true, title: true } },
        },
      }),
      prisma.studyMaterial.count({ where }),
      user
        ? prisma.bookmark.findMany({
            where: { userId: user.id },
            select: { materialId: true },
          })
        : Promise.resolve([]),
    ]);

    const bookmarkedIds = new Set(userBookmarks.map((b) => b.materialId));

    return jsonOk({
      materials: items.map((m) => ({
        ...m,
        isBookmarked: bookmarkedIds.has(m.id),
      })),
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
