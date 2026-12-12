import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { branchSchema, semesterSchema, subjectSchema, unitSchema } from "@/lib/validations";
import {
  AppError,
  getClientIp,
  handleApiError,
  jsonOk,
  verifySameOrigin,
} from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";
import { recordAuditLog } from "@/services/audit.service";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);
    const [courses, branches, semesters, subjects] = await Promise.all([
      prisma.course.findMany({ orderBy: { name: "asc" } }),
      prisma.branch.findMany({
        orderBy: { name: "asc" },
        include: {
          course: { select: { name: true, code: true } },
          _count: { select: { subjects: true, users: true, studyMaterials: true } },
        },
      }),
      prisma.semester.findMany({
        orderBy: { number: "asc" },
        include: {
          course: { select: { name: true, code: true } },
          _count: { select: { subjects: true, users: true, studyMaterials: true } },
        },
      }),
      prisma.subject.findMany({
        orderBy: [{ semester: { number: "asc" } }, { code: "asc" }],
        include: {
          branch: { select: { id: true, name: true, code: true } },
          semester: { select: { id: true, name: true, number: true } },
          units: { orderBy: { number: "asc" } },
          _count: { select: { studyMaterials: true } },
        },
      }),
    ]);

    return jsonOk({ courses, branches, semesters, subjects });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const admin = await requireAdmin(req);
    const body = await req.json();
    const entity = body?.entity as string;

    if (entity === "BRANCH") {
      const parsed = branchSchema.parse(body.data);
      const branch = await prisma.branch.create({ data: parsed });
      await recordAuditLog({
        actorId: admin.id,
        action: "BRANCH_CREATED",
        entityType: "Branch",
        entityId: branch.id,
        details: parsed,
        ipAddress: getClientIp(req),
      });
      return jsonOk({ branch }, 201);
    }

    if (entity === "SEMESTER") {
      const parsed = semesterSchema.parse(body.data);
      const semester = await prisma.semester.create({ data: parsed });
      await recordAuditLog({
        actorId: admin.id,
        action: "SEMESTER_CREATED",
        entityType: "Semester",
        entityId: semester.id,
        details: parsed,
        ipAddress: getClientIp(req),
      });
      return jsonOk({ semester }, 201);
    }

    if (entity === "SUBJECT") {
      const parsed = subjectSchema.parse(body.data);
      const subject = await prisma.$transaction(async (tx) => {
        const created = await tx.subject.create({ data: parsed });
        // Auto-create standard Units 1..5 for AKTU subjects
        for (let i = 1; i <= 5; i++) {
          await tx.unit.create({
            data: {
              subjectId: created.id,
              number: i,
              title: `Unit ${i}`,
            },
          });
        }
        return created;
      });
      await recordAuditLog({
        actorId: admin.id,
        action: "SUBJECT_CREATED",
        entityType: "Subject",
        entityId: subject.id,
        details: parsed,
        ipAddress: getClientIp(req),
      });
      return jsonOk({ subject }, 201);
    }

    if (entity === "UNIT") {
      const parsed = unitSchema.parse(body.data);
      const unit = await prisma.unit.create({ data: parsed });
      return jsonOk({ unit }, 201);
    }

    throw new AppError("Unsupported academic entity type", 400, "INVALID_ENTITY");
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const admin = await requireAdmin(req);
    const entity = req.nextUrl.searchParams.get("entity");
    const id = req.nextUrl.searchParams.get("id");
    if (!entity || !id) {
      throw new AppError("entity and id query parameters are required", 400, "MISSING_PARAMS");
    }

    if (entity === "BRANCH") {
      await prisma.branch.delete({ where: { id } });
    } else if (entity === "SEMESTER") {
      await prisma.semester.delete({ where: { id } });
    } else if (entity === "SUBJECT") {
      await prisma.subject.delete({ where: { id } });
    } else if (entity === "UNIT") {
      await prisma.unit.delete({ where: { id } });
    } else {
      throw new AppError("Invalid entity", 400, "INVALID_ENTITY");
    }

    await recordAuditLog({
      actorId: admin.id,
      action: `${entity}_DELETED`,
      entityType: entity,
      entityId: id,
      ipAddress: getClientIp(req),
    });

    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
