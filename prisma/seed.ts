import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEFAULT_APP_SETTINGS } from "../src/services/settings.service";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding AKTU Study Hub database...");

  // 1. Admin Account (controlled bootstrap - never public)
  const adminEmail = (process.env.ADMIN_SEED_EMAIL || "admin@aktustudyhub.in").toLowerCase();
  const adminPassword = process.env.ADMIN_SEED_PASSWORD;
  if (!adminPassword && process.env.NODE_ENV === "production") {
    throw new Error("ADMIN_SEED_PASSWORD environment variable must be set in production.");
  }
  const effectivePassword = adminPassword || "DevOnly_ChangeMe_2026!";
  const adminName = process.env.ADMIN_SEED_NAME || "AKTU Platform Admin";
  const passwordHash = await bcrypt.hash(effectivePassword, 12);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: adminName,
      role: UserRole.ADMIN,
      ...(adminPassword ? { passwordHash } : {}),
    },
    create: {
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: UserRole.ADMIN,
      basicAccess: true,
      aiPremium: true,
      collegeName: "AKTU Study Hub Administration",
    },
  });
  console.log(`Admin ready: ${admin.email}`);

  // 2. App Settings
  for (const [key, meta] of Object.entries(DEFAULT_APP_SETTINGS)) {
    await prisma.appSetting.upsert({
      where: { key },
      update: {},
      create: {
        key,
        value: meta.value,
        category: meta.category,
        description: meta.description,
        updatedBy: admin.id,
      },
    });
  }

  // 3. Course: B.Tech
  const btech = await prisma.course.upsert({
    where: { code: "BTECH" },
    update: {},
    create: {
      name: "Bachelor of Technology (B.Tech)",
      code: "BTECH",
      description: "Dr. A.P.J. Abdul Kalam Technical University (AKTU) 4-Year Engineering Degree",
      isActive: true,
    },
  });

  // 4. Branches
  const branchDefs = [
    { code: "CSE", name: "Computer Science & Engineering" },
    { code: "CSE-AIML", name: "CSE (Artificial Intelligence & Machine Learning)" },
    { code: "IT", name: "Information Technology" },
    { code: "ECE", name: "Electronics & Communication Engineering" },
    { code: "EE", name: "Electrical Engineering" },
    { code: "ME", name: "Mechanical Engineering" },
    { code: "CE", name: "Civil Engineering" },
  ];

  const branches: Record<string, { id: string; code: string }> = {};
  for (const b of branchDefs) {
    const branch = await prisma.branch.upsert({
      where: { courseId_code: { courseId: btech.id, code: b.code } },
      update: { name: b.name },
      create: {
        courseId: btech.id,
        code: b.code,
        name: b.name,
        isActive: true,
      },
    });
    branches[b.code] = branch;
  }

  // 5. All 8 Semesters
  const semesters: Record<number, { id: string; number: number }> = {};
  for (let num = 1; num <= 8; num++) {
    const year = Math.ceil(num / 2);
    const sem = await prisma.semester.upsert({
      where: { courseId_number: { courseId: btech.id, number: num } },
      update: {},
      create: {
        courseId: btech.id,
        number: num,
        name: `Semester ${num}`,
        year,
        isActive: true,
      },
    });
    semesters[num] = sem;
  }

  // 6. Core AKTU Subjects + Units 1..5
  const subjectDefs = [
    // Sem 1 & 2 (Common First Year)
    { branch: "CSE", sem: 1, code: "BAS103", name: "Engineering Mathematics-I", credits: 4 },
    { branch: "CSE", sem: 1, code: "BAS101", name: "Engineering Physics", credits: 4 },
    { branch: "CSE", sem: 1, code: "BCS101", name: "Programming for Problem Solving", credits: 3 },
    { branch: "CSE", sem: 2, code: "BAS203", name: "Engineering Mathematics-II", credits: 4 },
    { branch: "CSE", sem: 2, code: "BAS202", name: "Engineering Chemistry", credits: 4 },
    { branch: "CSE", sem: 2, code: "BEE201", name: "Fundamentals of Electrical Engineering", credits: 3 },
    // Sem 3 CSE
    { branch: "CSE", sem: 3, code: "BCS301", name: "Data Structures", credits: 4 },
    { branch: "CSE", sem: 3, code: "BCS302", name: "Computer Organization & Architecture", credits: 4 },
    { branch: "CSE", sem: 3, code: "BCS303", name: "Discrete Structures & Theory of Logic", credits: 3 },
    { branch: "CSE", sem: 3, code: "BOE304", name: "Technical Communication", credits: 3 },
    // Sem 4 CSE
    { branch: "CSE", sem: 4, code: "BCS401", name: "Operating Systems", credits: 4 },
    { branch: "CSE", sem: 4, code: "BCS402", name: "Theory of Automata & Formal Languages", credits: 4 },
    { branch: "CSE", sem: 4, code: "BCS403", name: "Object Oriented Programming with Java", credits: 3 },
    // Sem 5 CSE
    { branch: "CSE", sem: 5, code: "BCS501", name: "Database Management System", credits: 4 },
    { branch: "CSE", sem: 5, code: "BCS502", name: "Web Technology", credits: 4 },
    { branch: "CSE", sem: 5, code: "BCS503", name: "Design and Analysis of Algorithms", credits: 4 },
    // Sem 6 CSE
    { branch: "CSE", sem: 6, code: "BCS601", name: "Software Engineering", credits: 4 },
    { branch: "CSE", sem: 6, code: "BCS602", name: "Compiler Design", credits: 4 },
    { branch: "CSE", sem: 6, code: "BCS603", name: "Computer Networks", credits: 4 },
    // Sem 7 & 8 CSE
    { branch: "CSE", sem: 7, code: "BCS701", name: "Artificial Intelligence", credits: 3 },
    { branch: "CSE", sem: 7, code: "BCS702", name: "Cloud Computing", credits: 3 },
    { branch: "CSE", sem: 8, code: "BCS801", name: "Distributed Systems", credits: 3 },
    // IT / ECE / ME / EE / CE samples
    { branch: "IT", sem: 3, code: "BIT301", name: "Data Structures", credits: 4 },
    { branch: "IT", sem: 5, code: "BIT501", name: "Database Management System", credits: 4 },
    { branch: "ECE", sem: 3, code: "BEC301", name: "Electronic Devices", credits: 4 },
    { branch: "ECE", sem: 4, code: "BEC401", name: "Communication Engineering", credits: 4 },
    { branch: "EE", sem: 3, code: "BEE301", name: "Electromagnetic Field Theory", credits: 4 },
    { branch: "ME", sem: 3, code: "BME301", name: "Thermodynamics", credits: 4 },
    { branch: "CE", sem: 3, code: "BCE301", name: "Engineering Mechanics", credits: 4 },
  ];

  for (const s of subjectDefs) {
    const branchId = branches[s.branch]?.id;
    const semesterId = semesters[s.sem]?.id;
    if (!branchId || !semesterId) continue;

    const subject = await prisma.subject.upsert({
      where: {
        branchId_semesterId_code: { branchId, semesterId, code: s.code },
      },
      update: { name: s.name, credits: s.credits },
      create: {
        branchId,
        semesterId,
        code: s.code,
        name: s.name,
        credits: s.credits,
        isActive: true,
      },
    });

    for (let u = 1; u <= 5; u++) {
      await prisma.unit.upsert({
        where: { subjectId_number: { subjectId: subject.id, number: u } },
        update: {},
        create: {
          subjectId: subject.id,
          number: u,
          title: `Unit ${u}`,
          description: `AKTU Syllabus Unit ${u} for ${s.name}`,
        },
      });
    }
  }

  // 7. Initial Announcement
  const existingAnnouncement = await prisma.announcement.findFirst({
    where: { title: "Welcome to AKTU Study Hub!" },
  });
  if (!existingAnnouncement) {
    await prisma.announcement.create({
      data: {
        title: "Welcome to AKTU Study Hub!",
        description:
          "Access unit-wise AKTU notes, previous year question papers (PYQs), short revision notes, and our Gemini-powered Exam AI Summarizer. Unlock full study materials with one-time Basic Access (₹20).",
        priority: "HIGH",
        targetAudience: "ALL",
        isActive: true,
        createdBy: admin.id,
      },
    });
  }

  console.log("Database seed completed successfully.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
