import { redirect } from "next/navigation";
import { getSessionUser, hasEffectiveBasicAccess } from "@/services/auth.service";
import { StudentShell } from "@/components/dashboard/student-shell";

export const dynamic = "force-dynamic";

export default async function StudentDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let user = null;
  try {
    user = await getSessionUser();
  } catch {
    user = null;
  }

  if (user?.isBlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white dark:bg-slate-900 p-6 text-center space-y-2">
          <h1 className="text-lg font-bold text-red-600">Access Suspended</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {user.blockedReason || "Your access has been suspended by an administrator."}
          </p>
        </div>
      </div>
    );
  }

  if (user?.role === "ADMIN") {
    redirect("/admin");
  }

  return (
    <StudentShell
      user={{
        id: user?.id || "guest",
        name: user?.name || "AKTU Student",
        email: user?.email || "",
        basicAccess: user ? hasEffectiveBasicAccess(user) : false,
        aiPremium: user?.aiPremium ?? false,
        branch: user?.branch ?? null,
        semester: user?.semester ?? null,
      }}
    >
      {children}
    </StudentShell>
  );
}
