import fs from "fs";
import path from "path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

describe("PostgreSQL Schema Migration (PGlite Real Postgres Engine)", () => {
  it("applies the full Prisma SQL migration and creates all 20 required tables", async () => {
    const db = new PGlite();
    const migrationSql = fs.readFileSync(
      path.resolve(process.cwd(), "prisma/migrations/20261212000000_init/migration.sql"),
      "utf8"
    );

    await db.exec(migrationSql);

    const res = await db.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;`
    );
    const tables = res.rows.map((r) => r.tablename);

    const requiredTables = [
      "users",
      "sessions",
      "courses",
      "branches",
      "semesters",
      "subjects",
      "units",
      "study_materials",
      "bookmarks",
      "material_views",
      "access_requests",
      "payments",
      "premium_requests",
      "subscriptions",
      "ai_usage",
      "ai_summaries",
      "announcements",
      "app_settings",
      "audit_logs",
      "notifications",
    ];

    for (const table of requiredTables) {
      expect(tables).toContain(table);
    }

    // Verify foreign key & unique constraint enforcement in real PostgreSQL
    await db.query(
      `INSERT INTO courses (id, name, code, updated_at) VALUES ('c1', 'B.Tech', 'BTECH', NOW());`
    );
    await db.query(
      `INSERT INTO branches (id, course_id, name, code, updated_at) VALUES ('b1', 'c1', 'CSE', 'CSE', NOW());`
    );
    await db.query(
      `INSERT INTO semesters (id, course_id, number, name, year, updated_at) VALUES ('s1', 'c1', 1, 'Semester 1', 1, NOW());`
    );

    await expect(
      db.query(
        `INSERT INTO branches (id, course_id, name, code, updated_at) VALUES ('b2', 'c1', 'Duplicate', 'CSE', NOW());`
      )
    ).rejects.toThrow();

    await db.close();
  });
});
