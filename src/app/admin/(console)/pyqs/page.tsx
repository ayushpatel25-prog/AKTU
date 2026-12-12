import { AdminMaterialManager } from "@/components/admin/material-manager";

export default function AdminPyqsPage() {
  return (
    <AdminMaterialManager
      defaultMaterialType="PYQ"
      heading="PYQ Management"
      subheading="Upload and manage AKTU Previous Year Question Papers across subjects and semesters."
    />
  );
}
