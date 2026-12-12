import { NextResponse } from "next/server";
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
          units: { orderBy: { number: "asc" } },
        },
      }),
    ]);

    return jsonOk({ courses, branches, semesters, subjects });
  } catch (err) {
    return handleApiError(err);
  }
}
