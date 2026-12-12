import { AdminMaterialManager } from "@/components/admin/material-manager";

export default function AdminNotesPage() {
  return (
    <AdminMaterialManager
      defaultMaterialType="NOTES"
      heading="Notes Management"
      subheading="Upload, organize, publish, replace, or remove unit-wise AKTU lecture notes."
    />
  );
}
