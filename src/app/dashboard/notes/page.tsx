import { MaterialBrowser } from "@/components/materials/material-browser";

export default function StudentNotesPage() {
  return (
    <MaterialBrowser
      defaultMaterialType="NOTES"
      heading="AKTU Unit-Wise Notes"
      subheading="Browse structured B.Tech study notes filtered by branch, semester, subject, and unit."
    />
  );
}
