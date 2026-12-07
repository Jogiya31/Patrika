# End-to-End Verification & Testing Guide

## 1. Automated Build & Type Check

```bash
npm run lint
npm run build
```

## 2. End-to-End User Flow Test Checklist

1. **Open Portal Without Login**: Navigate to `/` and confirm the dashboard loads immediately with recently edited documents and template quick-launch cards.
2. **Browse Template Gallery**: Open `/templates`, filter by category (`Newsletter`, `Government & Official`, `Notices & Invitations`), and click **Preview** on *DAID Bilingual Newsletter* to inspect Page 1 (Hindi) and Page 2 (English).
3. **Create from DAID Bilingual Newsletter**: Click **Use Template** to instantiate a new editable document in the workspace (`/editor/:id`).
4. **Edit Hindi Newsletter (Page 1)**: Click the Hindi title (`त्रैमासिक पत्रिका`), period badge (`जनवरी – मार्च 2026`), or PRAYAS/ViAS text block and edit Devanagari text inline; update font size or color from the right-hand Properties Panel.
5. **Edit English Newsletter (Page 2)**: Switch to Page 2 in the page navigator, edit English content independently, and test modifying a shared design element (e.g., header color or stat card values) using **Apply style to both languages**.
6. **Drag, Resize & Insert Elements**: Drag elements across the page, resize using corner handles, add a new Text box / Table / Uploaded Logo or Signature from the Insert toolbar, and test Undo (`Ctrl+Z`) / Redo (`Ctrl+Y`).
7. **Real-Time Preview & Print**: Click **Preview** to toggle full-fidelity preview (switching between Both Pages, Hindi Only, and English Only), verifying zero glyph corruption in Devanagari.
8. **Save & Version History**: Confirm debounced autosave indicator updates to `Saved`, click **Save Snapshot** to record a named revision, and open **Version History** to verify snapshots.
9. **Switch Template Safely**: Click **Switch Template** in the editor toolbar, choose *Official Government Letter*, preview the result, select **Retain Compatible Content** and **Save as New Document** so the original newsletter stays intact.
10. **Reopen Original Document**: Return to **My Documents** (`/documents`), verify both the original newsletter and the newly switched document exist, and reopen the original newsletter.
11. **Export PDF, DOCX & HTML**: Open **Export**, download the **PDF** (Full Bilingual, Hindi Only, or English Only), **DOCX**, and **HTML** files, and confirm valid non-empty files download cleanly.
