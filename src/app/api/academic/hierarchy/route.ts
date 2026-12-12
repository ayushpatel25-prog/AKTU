import { prisma } from "@/lib/prisma";
import { handleApiError, jsonOk } from "@/lib/http";

export async function GET() {
  try {
    const [courses, branches, semesters, subjects] = await Promise.all([
      prisma.course.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
      }),
      prisma.branch.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
      }),
      prisma.semester.findMany({
        where: { isActive: true },
        orderBy: { number: "asc" },
      }),
      prisma.subject.findMany({
        where: { isActive: true },
        orderBy: [{ semester: { number: "asc" } }, { code: "asc" }],
        include: {
          branch: { select: { id: true, code: true, name: true } },
          semester: { select: { id: true, name: true, number: true, year: true } },
          units: {
            orderBy: { number: "asc" },
            include: {
              _count: { select: { studyMaterials: true } },
            },
          },
          _count: { select: { studyMaterials: true } },
        },
      }),
    ]);

    return jsonOk({ courses, branches, semesters, subjects });
  } catch (err) {
    return handleApiError(err);
  }
}
