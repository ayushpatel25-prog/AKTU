import { AdminMaterialManager } from "@/components/admin/material-manager";

export default function AdminShortNotesPage() {
  return (
    <AdminMaterialManager
      defaultMaterialType="SHORT_NOTES"
      heading="Short Notes & Revision Management"
      subheading="Manage quick revision sheets, formula PDFs, and important exam questions."
    />
  );
}
