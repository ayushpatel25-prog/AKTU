import { redirect } from "next/navigation";
import { getSessionUser } from "@/services/auth.service";
import { AdminShell } from "@/components/admin/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/admin/login");
  }
  if (user.isBlocked) {
    redirect("/admin/login?blocked=1");
  }
  if (user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  return (
    <AdminShell admin={{ id: user.id, name: user.name, email: user.email }}>
      {children}
    </AdminShell>
  );
}
