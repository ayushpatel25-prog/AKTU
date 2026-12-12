import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createInMemoryPrisma } from "./helpers/in-memory-prisma";
import { generateOpaqueToken, sha256 } from "@/lib/crypto";
import { createSignedFileToken } from "@/services/storage.service";

let mockDb: ReturnType<typeof createInMemoryPrisma>;

vi.mock("@/lib/prisma", () => ({
  get prisma() {
    return mockDb;
  },
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    set: () => {},
    get: () => undefined,
  }),
}));

import { GET as adminDashboardGet } from "@/app/api/admin/dashboard/route";
import { PATCH as adminAccessPatch } from "@/app/api/admin/students/[id]/access/route";
import { PATCH as adminBlockPatch } from "@/app/api/admin/students/[id]/block/route";
import { GET as studentMaterialGet } from "@/app/api/student/materials/[id]/route";
import { PATCH as authMePatch } from "@/app/api/auth/me/route";
import { GET as signedFileGet } from "@/app/api/files/signed/route";
import { SESSION_COOKIE_NAME } from "@/services/auth.service";

function makeReq(url: string, opts: { method?: string; cookie?: string; body?: unknown } = {}) {
  const headers = new Headers();
  if (opts.body !== undefined) headers.set("Content-Type", "application/json");
  if (opts.cookie) headers.set("cookie", `${SESSION_COOKIE_NAME}=${opts.cookie}`);
  return new NextRequest(url, {
    method: opts.method || "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

describe("Security, RBAC, Material Access & Private File URLs (Scenarios 1-4, 11-15)", () => {
  let studentId: string;
  let adminId: string;
  let studentToken: string;
  let adminToken: string;
  let materialId: string;
  let branchId: string;
  let semesterId: string;

  beforeEach(async () => {
    mockDb = createInMemoryPrisma();

    const course = await mockDb.course.create({ data: { name: "B.Tech", code: "BTECH" } });
    const branch = await mockDb.branch.create({
      data: { courseId: course.id, name: "CSE", code: "CSE" },
    });
    const sem = await mockDb.semester.create({
      data: { courseId: course.id, number: 5, name: "Semester 5", year: 3 },
    });
    const sub = await mockDb.subject.create({
      data: { branchId: branch.id, semesterId: sem.id, name: "DBMS", code: "BCS501", credits: 4 },
    });
    branchId = branch.id;
    semesterId = sem.id;

    const student = await mockDb.user.create({
      data: {
        name: "Student One",
        email: "student@aktu.ac.in",
        passwordHash: "hash",
        role: "STUDENT",
        branchId,
        semesterId,
        basicAccess: false,
        aiPremium: false,
        isBlocked: false,
      },
    });
    studentId = student.id;

    const admin = await mockDb.user.create({
      data: {
        name: "Platform Admin",
        email: "admin@aktustudyhub.in",
        passwordHash: "hash",
        role: "ADMIN",
        basicAccess: true,
        aiPremium: true,
        isBlocked: false,
      },
    });
    adminId = admin.id;

    const material = await mockDb.studyMaterial.create({
      data: {
        title: "DBMS Unit 1 Notes",
        materialType: "NOTES",
        courseId: course.id,
        branchId,
        semesterId,
        subjectId: sub.id,
        filePath: "materials/dbms-unit1.pdf",
        fileName: "dbms-unit1.pdf",
        fileFormat: "PDF",
        mimeType: "application/pdf",
        fileSize: 1024,
        allowDownload: true,
        status: "PUBLISHED",
        uploadedBy: adminId,
      },
    });
    materialId = material.id;

    studentToken = generateOpaqueToken(16);
    adminToken = generateOpaqueToken(16);

    await mockDb.session.create({
      data: {
        userId: studentId,
        tokenHash: sha256(studentToken),
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });
    await mockDb.session.create({
      data: {
        userId: adminId,
        tokenHash: sha256(adminToken),
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });
  });

  it("1. Student cannot access admin dashboard API", async () => {
    const res = await adminDashboardGet(
      makeReq("http://localhost:3000/api/admin/dashboard", { cookie: studentToken })
    );
    expect(res.status).toBe(403);
  });

  it("2. Admin can access admin dashboard API", async () => {
    const res = await adminDashboardGet(
      makeReq("http://localhost:3000/api/admin/dashboard", { cookie: adminToken })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.stats.totalStudents).toBe(1);
  });

  it("3. Student without basic access cannot open protected materials", async () => {
    const res = await studentMaterialGet(
      makeReq(`http://localhost:3000/api/student/materials/${materialId}`, {
        cookie: studentToken,
      }),
      { params: Promise.resolve({ id: materialId }) }
    );
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error.code).toBe("BASIC_ACCESS_REQUIRED");
  });

  it("4. Approved student can access materials via short-lived signed URL", async () => {
    await mockDb.user.update({
      where: { id: studentId },
      data: { basicAccess: true },
    });

    const res = await studentMaterialGet(
      makeReq(`http://localhost:3000/api/student/materials/${materialId}`, {
        cookie: studentToken,
      }),
      { params: Promise.resolve({ id: materialId }) }
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.signedUrl).toContain("/api/files/signed?token=");
  });

  it("11. Student cannot modify their AI premium flag or role via API", async () => {
    const res = await authMePatch(
      makeReq("http://localhost:3000/api/auth/me", {
        method: "PATCH",
        cookie: studentToken,
        body: {
          name: "Student One",
          collegeName: "AKTU College",
          branchId,
          semesterId,
          aiPremium: true,
          basicAccess: true,
          role: "ADMIN",
        },
      })
    );
    expect(res.status).toBe(200);
    const updated = await mockDb.user.findUnique({ where: { id: studentId } });
    expect(updated.aiPremium).toBe(false);
    expect(updated.basicAccess).toBe(false);
    expect(updated.role).toBe("STUDENT");
  });

  it("12 & 13. Admin can grant and revoke premium access (and audit logs record both)", async () => {
    const grantRes = await adminAccessPatch(
      makeReq(`http://localhost:3000/api/admin/students/${studentId}/access`, {
        method: "PATCH",
        cookie: adminToken,
        body: { aiPremium: true, note: "Verified request" },
      }),
      { params: Promise.resolve({ id: studentId }) }
    );
    expect(grantRes.status).toBe(200);
    let u = await mockDb.user.findUnique({ where: { id: studentId } });
    expect(u.aiPremium).toBe(true);

    const revokeRes = await adminAccessPatch(
      makeReq(`http://localhost:3000/api/admin/students/${studentId}/access`, {
        method: "PATCH",
        cookie: adminToken,
        body: { aiPremium: false, note: "Expired" },
      }),
      { params: Promise.resolve({ id: studentId }) }
    );
    expect(revokeRes.status).toBe(200);
    u = await mockDb.user.findUnique({ where: { id: studentId } });
    expect(u.aiPremium).toBe(false);

    const logs = await mockDb.auditLog.findMany({ where: { targetUserId: studentId } });
    expect(logs.map((l: any) => l.action)).toContain("ADMIN_GRANT_AI_PREMIUM");
    expect(logs.map((l: any) => l.action)).toContain("ADMIN_REVOKE_AI_PREMIUM");
  });

  it("14. Blocked student cannot use protected APIs", async () => {
    await mockDb.user.update({ where: { id: studentId }, data: { basicAccess: true } });

    const blockRes = await adminBlockPatch(
      makeReq(`http://localhost:3000/api/admin/students/${studentId}/block`, {
        method: "PATCH",
        cookie: adminToken,
        body: { isBlocked: true, blockedReason: "Account sharing" },
      }),
      { params: Promise.resolve({ id: studentId }) }
    );
    expect(blockRes.status).toBe(200);

    // Even if a request arrives, blocked student session is terminated / rejected with 401 or 403
    const matRes = await studentMaterialGet(
      makeReq(`http://localhost:3000/api/student/materials/${materialId}`, {
        cookie: studentToken,
      }),
      { params: Promise.resolve({ id: materialId }) }
    );
    expect([401, 403]).toContain(matRes.status);
  });

  it("15. Unauthorized, tampered, expired, or other-user file URLs cannot access private documents", async () => {
    // Unauthenticated request
    const noAuth = await signedFileGet(
      makeReq("http://localhost:3000/api/files/signed?token=abc.def")
    );
    expect(noAuth.status).toBe(401);

    // Tampered token with valid student session
    const tampered = await signedFileGet(
      makeReq("http://localhost:3000/api/files/signed?token=ZmFrZQ.deadbeef", {
        cookie: studentToken,
      })
    );
    expect(tampered.status).toBe(403);

    // Valid token minted for admin cannot be used by student
    const adminSignedToken = createSignedFileToken(
      {
        storagePath: "materials/secret.pdf",
        userId: adminId,
        download: false,
        fileName: "secret.pdf",
        mimeType: "application/pdf",
      },
      120
    );
    const crossUserRes = await signedFileGet(
      makeReq(`http://localhost:3000/api/files/signed?token=${encodeURIComponent(adminSignedToken)}`, {
        cookie: studentToken,
      })
    );
    expect(crossUserRes.status).toBe(403);

    // Expired token rejected
    const expiredToken = createSignedFileToken(
      {
        storagePath: "materials/secret.pdf",
        userId: studentId,
        download: false,
        fileName: "secret.pdf",
        mimeType: "application/pdf",
      },
      -10
    );
    const expiredRes = await signedFileGet(
      makeReq(`http://localhost:3000/api/files/signed?token=${encodeURIComponent(expiredToken)}`, {
        cookie: studentToken,
      })
    );
    expect(expiredRes.status).toBe(403);
  });
});
