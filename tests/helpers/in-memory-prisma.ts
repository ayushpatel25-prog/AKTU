import crypto from "crypto";

type Row = Record<string, any>;

function cuid() {
  return `test_${crypto.randomBytes(8).toString("hex")}`;
}

function matchesWhere(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  for (const [k, cond] of Object.entries(where)) {
    if (cond === undefined) continue;
    if (k === "AND" && Array.isArray(cond)) {
      if (!cond.every((c) => matchesWhere(row, c))) return false;
      continue;
    }
    if (k === "OR" && Array.isArray(cond)) {
      if (!cond.some((c) => matchesWhere(row, c))) return false;
      continue;
    }
    if (k === "userId_materialId" && typeof cond === "object") {
      if (row.userId !== cond.userId || row.materialId !== cond.materialId) return false;
      continue;
    }
    if (cond !== null && typeof cond === "object" && !(cond instanceof Date)) {
      if ("in" in cond && Array.isArray(cond.in)) {
        if (!cond.in.includes(row[k])) return false;
        continue;
      }
      if ("gte" in cond) {
        if (new Date(row[k]).getTime() < new Date(cond.gte).getTime()) return false;
      }
      if ("gt" in cond) {
        if (new Date(row[k]).getTime() <= new Date(cond.gt).getTime()) return false;
      }
      if ("lt" in cond) {
        if (new Date(row[k]).getTime() >= new Date(cond.lt).getTime()) return false;
      }
      if ("lte" in cond) {
        if (new Date(row[k]).getTime() > new Date(cond.lte).getTime()) return false;
      }
      continue;
    }
    if (row[k] !== cond) return false;
  }
  return true;
}

function applySelect(row: Row | null, select?: Row): Row | null {
  if (!row) return null;
  if (!select) return { ...row };
  const out: Row = {};
  for (const [k, v] of Object.entries(select)) {
    if (v) out[k] = row[k];
  }
  return out;
}

export function createInMemoryPrisma() {
  const tables: Record<string, Row[]> = {
    user: [],
    session: [],
    course: [],
    branch: [],
    semester: [],
    subject: [],
    unit: [],
    studyMaterial: [],
    bookmark: [],
    materialView: [],
    payment: [],
    accessRequest: [],
    premiumRequest: [],
    subscription: [],
    aiUsage: [],
    aiSummary: [],
    announcement: [],
    appSetting: [],
    auditLog: [],
    notification: [],
  };

  function makeTableApi(name: string, defaults: () => Row = () => ({})) {
    const rows = tables[name];

    const attachIncludes = (row: Row, include?: Row): Row => {
      if (!include) return { ...row };
      const copy = { ...row };
      if (include.user) {
        const u = tables.user.find((x) => x.id === row.userId) ?? null;
        copy.user = u ? applySelect(u, include.user.select) : null;
      }
      if (include.branch) {
        const b = tables.branch.find((x) => x.id === row.branchId) ?? null;
        copy.branch = b ? applySelect(b, include.branch.select) : null;
      }
      if (include.semester) {
        const s = tables.semester.find((x) => x.id === row.semesterId) ?? null;
        copy.semester = s ? applySelect(s, include.semester.select) : null;
      }
      if (include.course) {
        const c = tables.course.find((x) => x.id === row.courseId) ?? null;
        copy.course = c ? applySelect(c, include.course.select) : null;
      }
      if (include.subject) {
        const sub = tables.subject.find((x) => x.id === row.subjectId) ?? null;
        copy.subject = sub ? applySelect(sub, include.subject.select) : null;
      }
      if (include.unit) {
        const u = tables.unit.find((x) => x.id === row.unitId) ?? null;
        copy.unit = u ? applySelect(u, include.unit.select) : null;
      }
      if (include.payment) {
        copy.payment = tables.payment.find((x) => x.id === row.paymentId) ?? null;
      }
      if (copy.user && include.user?.include) {
        copy.user = attachIncludes(copy.user, include.user.include);
      }
      return copy;
    };

    return {
      async findUnique(args: { where: Row; select?: Row; include?: Row }) {
        const found = rows.find((r) => matchesWhere(r, args.where)) ?? null;
        if (!found) return null;
        const enriched = attachIncludes(found, args.include);
        return args.select ? applySelect(enriched, args.select) : enriched;
      },
      async findFirst(args: { where?: Row; select?: Row; include?: Row } = {}) {
        const found = rows.find((r) => matchesWhere(r, args.where)) ?? null;
        if (!found) return null;
        const enriched = attachIncludes(found, args.include);
        return args.select ? applySelect(enriched, args.select) : enriched;
      },
      async findMany(args: { where?: Row; select?: Row; include?: Row; take?: number; skip?: number } = {}) {
        let res = rows.filter((r) => matchesWhere(r, args.where));
        if (args.skip) res = res.slice(args.skip);
        if (args.take) res = res.slice(0, args.take);
        return res.map((r) => {
          const enriched = attachIncludes(r, args.include);
          return args.select ? applySelect(enriched, args.select)! : enriched;
        });
      },
      async create(args: { data: Row; select?: Row; include?: Row }) {
        const now = new Date();
        const row: Row = {
          id: cuid(),
          createdAt: now,
          updatedAt: now,
          ...defaults(),
          ...args.data,
        };
        if (name === "payment" && row.gatewayPaymentId) {
          const dup = rows.find((r) => r.gatewayPaymentId === row.gatewayPaymentId);
          if (dup) throw new Error("Unique constraint failed on gatewayPaymentId");
        }
        rows.push(row);
        const enriched = attachIncludes(row, args.include);
        return args.select ? applySelect(enriched, args.select) : enriched;
      },
      async update(args: { where: Row; data: Row; select?: Row }) {
        const idx = rows.findIndex((r) => matchesWhere(r, args.where));
        if (idx === -1) throw new Error(`Record not found in ${name}`);
        const curr = rows[idx];
        const next: Row = { ...curr, updatedAt: new Date() };
        for (const [k, v] of Object.entries(args.data)) {
          if (v && typeof v === "object" && "increment" in v) {
            next[k] = (Number(curr[k]) || 0) + Number(v.increment);
          } else {
            next[k] = v;
          }
        }
        rows[idx] = next;
        return args.select ? applySelect(next, args.select) : { ...next };
      },
      async updateMany(args: { where?: Row; data: Row }) {
        let count = 0;
        for (let i = 0; i < rows.length; i++) {
          if (matchesWhere(rows[i], args.where)) {
            rows[i] = { ...rows[i], ...args.data, updatedAt: new Date() };
            count++;
          }
        }
        return { count };
      },
      async upsert(args: { where: Row; update: Row; create: Row }) {
        const idx = rows.findIndex((r) => matchesWhere(r, args.where));
        if (idx >= 0) {
          rows[idx] = { ...rows[idx], ...args.update, updatedAt: new Date() };
          return { ...rows[idx] };
        }
        return this.create({ data: args.create });
      },
      async delete(args: { where: Row }) {
        const idx = rows.findIndex((r) => matchesWhere(r, args.where));
        if (idx === -1) throw new Error(`Not found in ${name}`);
        const [removed] = rows.splice(idx, 1);
        return removed;
      },
      async deleteMany(args: { where?: Row } = {}) {
        let count = 0;
        for (let i = rows.length - 1; i >= 0; i--) {
          if (matchesWhere(rows[i], args.where)) {
            rows.splice(i, 1);
            count++;
          }
        }
        return { count };
      },
      async count(args: { where?: Row } = {}) {
        return rows.filter((r) => matchesWhere(r, args.where)).length;
      },
      async aggregate(args: { where?: Row; _sum?: Record<string, boolean> } = {}) {
        const matched = rows.filter((r) => matchesWhere(r, args.where));
        const _sum: Record<string, number | null> = {};
        if (args._sum) {
          for (const field of Object.keys(args._sum)) {
            _sum[field] = matched.reduce((acc, r) => acc + (Number(r[field]) || 0), 0);
          }
        }
        return { _sum };
      },
    };
  }

  const client: any = {
    _tables: tables,
    user: makeTableApi("user", () => ({
      role: "STUDENT",
      basicAccess: false,
      aiPremium: false,
      isBlocked: false,
      basicAccessExpiresAt: null,
    })),
    session: makeTableApi("session"),
    course: makeTableApi("course"),
    branch: makeTableApi("branch"),
    semester: makeTableApi("semester"),
    subject: makeTableApi("subject"),
    unit: makeTableApi("unit"),
    studyMaterial: makeTableApi("studyMaterial", () => ({
      viewCount: 0,
      downloadCount: 0,
      allowDownload: true,
      status: "PUBLISHED",
    })),
    bookmark: makeTableApi("bookmark"),
    materialView: makeTableApi("materialView"),
    payment: makeTableApi("payment", () => ({ currency: "INR", paymentStatus: "PENDING" })),
    accessRequest: makeTableApi("accessRequest", () => ({ status: "PENDING" })),
    premiumRequest: makeTableApi("premiumRequest", () => ({ status: "PENDING" })),
    subscription: makeTableApi("subscription", () => ({ status: "ACTIVE" })),
    aiUsage: makeTableApi("aiUsage", () => ({ inputTokens: 0, outputTokens: 0, estimatedCost: 0 })),
    aiSummary: makeTableApi("aiSummary"),
    announcement: makeTableApi("announcement", () => ({ isActive: true })),
    appSetting: makeTableApi("appSetting"),
    auditLog: makeTableApi("auditLog"),
    notification: makeTableApi("notification", () => ({ isRead: false })),
  };

  // Serialize transactions in memory to accurately simulate SERIALIZABLE DB locking
  let txLock = Promise.resolve();
  client.$transaction = async (arg: any) => {
    if (Array.isArray(arg)) {
      return Promise.all(arg);
    }
    const run = async () => {
      const snapshot = structuredClone(tables);
      try {
        return await arg(client);
      } catch (err) {
        // Rollback on failure
        for (const k of Object.keys(tables)) {
          tables[k].splice(0, tables[k].length, ...snapshot[k]);
        }
        throw err;
      }
    };
    const next = txLock.then(run, run);
    txLock = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  };

  return client;
}
