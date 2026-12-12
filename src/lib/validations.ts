import { z } from "zod";

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
    email: z.string().trim().email("Enter a valid email address").toLowerCase(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128)
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirmPassword: z.string(),
    collegeName: z.string().trim().min(2, "College name is required").max(150),
    rollNumber: z.string().trim().max(30).optional().or(z.literal("")),
    branchId: z.string().min(1, "Please select your branch"),
    semesterId: z.string().min(1, "Please select your current semester"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().optional().default(false),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10, "Invalid reset token"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128)
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(128)
      .regex(/[A-Z]/, "Must contain an uppercase letter")
      .regex(/[a-z]/, "Must contain a lowercase letter")
      .regex(/[0-9]/, "Must contain a number"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  collegeName: z.string().trim().min(2).max(150),
  rollNumber: z.string().trim().max(30).optional().or(z.literal("")),
  branchId: z.string().min(1),
  semesterId: z.string().min(1),
});

export const aiSummarizeSchema = z.object({
  text: z.string().trim().min(30, "Please provide at least 30 characters to summarize"),
  mode: z.enum([
    "SHORT_SUMMARY",
    "DETAILED_SUMMARY",
    "EXAM_ORIENTED",
    "BULLET_POINTS",
    "EASY_LANGUAGE",
    "IMPORTANT_QUESTIONS",
    "QUICK_REVISION",
  ]),
  title: z.string().trim().max(150).optional(),
});

export const premiumRequestSchema = z.object({
  requestNote: z.string().trim().max(500).optional().or(z.literal("")),
});

export const verifyRazorpaySchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export const adminReviewRequestSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "RESUBMIT_REQUIRED"]),
  adminNote: z.string().trim().max(500).optional().or(z.literal("")),
});

export const adminReviewPremiumSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "RESUBMIT_REQUIRED"]),
  adminNote: z.string().trim().max(500).optional().or(z.literal("")),
});

export const adminStudentAccessSchema = z.object({
  basicAccess: z.boolean().optional(),
  aiPremium: z.boolean().optional(),
  note: z.string().trim().max(300).optional(),
});

export const adminStudentBlockSchema = z.object({
  isBlocked: z.boolean(),
  blockedReason: z.string().trim().max(300).optional().or(z.literal("")),
});

export const materialMetaSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  materialType: z.enum([
    "NOTES",
    "PYQ",
    "SHORT_NOTES",
    "IMPORTANT_QUESTIONS",
    "ASSIGNMENTS",
    "REFERENCE",
  ]),
  courseId: z.string().min(1),
  branchId: z.string().min(1),
  semesterId: z.string().min(1),
  subjectId: z.string().min(1),
  unitId: z.string().optional().nullable(),
  allowDownload: z.boolean().default(true),
  status: z.enum(["PUBLISHED", "DRAFT"]).default("PUBLISHED"),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(4000),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  targetAudience: z.enum(["ALL", "BRANCH", "SEMESTER", "PREMIUM_AI"]).default("ALL"),
  targetBranchId: z.string().optional().nullable(),
  targetSemesterId: z.string().optional().nullable(),
  publishDate: z.string().optional(),
  expiryDate: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const branchSchema = z.object({
  courseId: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(20).toUpperCase(),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  isActive: z.boolean().default(true),
});

export const semesterSchema = z.object({
  courseId: z.string().min(1),
  number: z.coerce.number().int().min(1).max(12),
  name: z.string().trim().min(2).max(60),
  year: z.coerce.number().int().min(1).max(6),
  isActive: z.boolean().default(true),
});

export const subjectSchema = z.object({
  branchId: z.string().min(1),
  semesterId: z.string().min(1),
  name: z.string().trim().min(2).max(150),
  code: z.string().trim().min(2).max(25).toUpperCase(),
  credits: z.coerce.number().int().min(0).max(10).default(4),
  isActive: z.boolean().default(true),
});

export const unitSchema = z.object({
  subjectId: z.string().min(1),
  number: z.coerce.number().int().min(1).max(15),
  title: z.string().trim().min(2).max(150),
  description: z.string().trim().max(500).optional().or(z.literal("")),
});

export const settingsUpdateSchema = z.record(z.string(), z.string());
