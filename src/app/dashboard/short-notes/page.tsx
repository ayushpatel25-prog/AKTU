import { MaterialBrowser } from "@/components/materials/material-browser";

export default function StudentShortNotesPage() {
  return (
    <MaterialBrowser
      defaultMaterialType="SHORT_NOTES"
      heading="Short Notes & Quick Revision Sheets"
      subheading="Last-minute revision notes, formula sheets, and condensed exam definitions."
    />
  );
}
