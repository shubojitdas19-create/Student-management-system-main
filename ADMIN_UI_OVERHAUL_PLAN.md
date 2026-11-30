# Study Arena — School Admin Panel UI & UX Overhaul Plan (Step-by-Step Tracker)

> **Master Working Plan** — Saved in the repository so we can execute the School Admin Panel overhaul **one step at a time** cleanly and systematically without breaking any functionality.

---

## Strict Engineering & Design Rules (Apply to EVERY Step)

1. **UI & UX ONLY — Zero Logic or Backend Changes:**
   - Do **NOT** modify backend API routes, database schemas, Supabase queries, MySQL connections, `localStorage` keys, `IndexedDB` stores, calculations, validation logic, auth flows, or routing behavior.
   - Only update layout structure, CSS/Tailwind styling, typography, colors, icons (`lucide-react`), motion animations (`motion/react`), and responsive PC/mobile UX.
2. **PC Full-Screen Edge-to-Edge Across ALL Screen Sizes (`≥ 1024px`):**
   - Full `100vw × 100vh` locked application viewport (`h-screen overflow-hidden flex`).
   - **NO `max-w-*` centered wrappers**, **NO outer margins**, and **NO extra spacing/paddings on top, bottom, or sides**.
   - Sidebar flush to left/top/bottom (`0px` outer gap), top bar flush to top/right (`0px` outer gap), workspace content fills 100% of remaining width & height seamlessly on `1280px`, `1366px`, `1440px`, `1920px`, and ultrawide monitors.
3. **Mobile Native App Experience (`360px–767px`):**
   - Compact `52px` sticky blurred top header + `60px` fixed bottom tab bar (combined sticky chrome `≤ 15%` of viewport).
   - Minimum `44×44px` interactive touch targets (`48px` primary CTAs).
   - Wide desktop tables transform cleanly into **stacked Mobile Record Cards** (no awkward horizontal table scrolling).
   - Forms & detail modals transform into **native spring Bottom Sheets** with drag handle and sticky bottom CTA bar.
   - Multi-tab views use smooth horizontally scrollable segmented tabs.
4. **Top-1% Modern SaaS Craft:**
   - **Fonts:** `Plus Jakarta Sans` (UI & headings) + `JetBrains Mono` (`tabular-nums` for INR currency, IDs, dates, metrics).
   - **Palette:** Crisp Slate & Cobalt (Light default + clean Dark mode toggle via semantic CSS tokens — zero `!important` inversion hacks).
   - **Iconography:** 100% `lucide-react` icons (remove all emojis, Unicode symbols, and raw custom SVGs).
   - **Motion & Smooth Transitions:** Professional SaaS-grade animations (`motion/react`) across every transition—smooth route transitions, shared-element `layoutId` sliding indicators when switching tabs/options/nav items, smooth `AnimatePresence` panel cross-fades, spring-animated drawers & mobile bottom sheets, subtle hover/tap micro-interactions (`scale(0.98)`), staggered entrance for KPIs/lists, and full `prefers-reduced-motion` support.
   - **Dedicated `loading.tsx` for Every Admin Page:** Add geometry-matched shimmer `loading.tsx` files across `/admin` and every single admin sub-route so route navigation feels instant, seamless, and premium with zero white flashes or layout shift.
   - **Zero Anti-Slop:** No decorative pulsing dots, no purple-gradient hero banners, no static pill clutter, no `window.alert` / `window.confirm` popups.

### Saved User Feedback & Non-Regression Rules (NEVER Repeat These Mistakes)

- **Always Guarantee Visible High-Contrast Text on Primary/Accent Buttons & Links:**
  - Every solid blue/accent CTA (`<button>` AND `<Link>`) MUST use `ActionButton` / `ActionLink` (or `.sa-btn-primary`) so text is ALWAYS crisp `#FFFFFF` (`var(--sa-accent-fg)`) on Cobalt (`var(--sa-accent)`) in both Light and Dark mode.
  - Legacy unlayered `globals.css` / `admin.css` rules (`a { color: var(--sa-primary) }`, `font: inherit`) are explicitly guarded with `:not([data-sa-ui="v2"] *)` so they NEVER hijack Tailwind v4 utilities inside migrated admin workspaces.
- **Maintain a Calm, Uncluttered, Clean UX (Strict 60-30-10 Visual Restraint):**
  - Never paint every nav item, secondary action, or section header link bright blue; keep neutral slate text for inactive/secondary links and reserve Cobalt strictly for the active indicator and primary CTA.
  - Never cram multi-line icon tiles into narrow grids where labels truncate with ellipses (`...`); use clean single-row action bars or well-proportioned layouts with zero awkward clipping.
  - Avoid redundant duplicate breadcrumbs (e.g., `Dashboard Dashboard`), double-nested borders, loud rainbow KPI numbers, oversized blank empty-state voids (`py-8` keeps empty states balanced), and repetitive summary footers.
  - Preserve edge-to-edge full-screen PC width (`0px` outer margin/padding) while giving inner panels generous breathing room and effortless typographic hierarchy.

---

## Step-by-Step Page-by-Page Execution Checklist

### Phase A — Foundation & Native App Shell

- [x] **Step 01 — Design System Foundation, Smooth Transitions & All `loading.tsx` Files**
  - **Scope:** Installed `motion`; configured `Plus Jakarta Sans` & `JetBrains Mono` via `next/font/google`; established scoped Admin Light/Dark semantic tokens (`Crisp Slate & Cobalt`) and Tailwind v4 utilities without touching public/student/staff portal styles; added `/src/app/admin/template.tsx` for silky route transitions and 19 dedicated geometry-matched `loading.tsx` shimmer files across every admin route.
  - **Shared Primitives Built:**
    - `AdminThemeProvider` (Light default + Dark toggle persisted cleanly)
    - `AdminMotionProvider`, `AdminPageTransition`, `AdminTabPanel`, `StaggerContainer`, `StaggerItem`
    - `AdminFeedbackProvider` (`useAdminToast` + `useAdminConfirm`)
    - `AdminWorkspace`, `PageToolbar`, `KpiStrip`, `UnderlineTabs`, `SegmentedTabs`, `FilterBar`, `AdaptiveSheet`, `ActionButton`, `StatusIndicator`, `EmptyState`
    - `AdminLoadingSkeleton` (`dashboard`, `table`, `cards`, `split`, `detail`, `settings` variants)
  - **Logic Preserved:** 100% additive UI kit; zero backend/logic changes.

- [x] **Step 02 — Admin Shell & Navigation Overhaul (`/admin/layout.tsx`, `AdminShell`)**
  - **PC Full-Screen Spec:** Implemented `100vw × 100vh` locked viewport with `0px` outer padding; collapsible 4-domain PC Sidebar (`248px` expanded / `64px` icon rail) with `layoutId` Cobalt indicator; flush `52px` top header with breadcrumbs, `Cmd/Ctrl+K` Command Palette switcher, animated Light/Dark toggle, live Realtime Notifications popover, and Profile menu.
  - **Mobile Spec:** Flush `52px` blurred top bar, spring slide-over App Drawer listing all 15 grouped modules + Theme + Sign Out, and `60px` fixed 5-tab Bottom Bar (`Home`, `Academic`, `Finance`, `Reports`, `Profile`) with `layoutId` top accent indicator.
  - **Logic Preserved:** Exact Supabase Realtime notifications, brand settings sync, `syncFromDatabase`, `BulkImportCenter`, global student search, route matching, and logout flow (upgraded `window.alert` to in-app toast).

---

### Phase B — Core Daily Academic Pages (Steps 03–08)

- [x] **Step 03 — Page 01: Executive Dashboard (`/admin`)**
  - **UI/UX Overhaul:** Stripped 655 lines of inline global CSS, purple gradient cards, pulsing dots, and raw custom SVGs; built full-screen edge-to-edge `ExecutiveDashboardView` with flush toolbar, 4-KPI tabular strip, 6-action instant workspace bar, Recent Admissions directory, animated Batch Capacity distribution bars, Income/Expense cashflow matrix + ratio bar, and animated SVG Attendance progress ring.
  - **Mobile Spec:** Flush 2-column KPI grid, 2-column quick-action tiles with ≥44px touch targets, stacked full-bleed operational panels, and smooth Next.js `<Link>` route transitions.
  - **Logic Preserved:** Exact same Supabase/localStorage loaders, `studentflow-data`/`focus` listeners, computed metrics, and navigation targets.

- [x] **Step 04 — Page 02: Academic Management (`/admin/academic-management`)**
  - **UI/UX Overhaul:** Unified flush edge-to-edge workspace removing triple-stacked headers; animated `UnderlineTabs` (`Admissions` & `Students Directory`) with `AdminTabPanel` transitions; flush 4-KPI strip; `FilterBar` with `SegmentedTabs` (`Active | Suspended | Examinees`) and live record count; full-width desktop table with avatars, monospace Admission No/Login ID, batch, guardian, contact, `StatusIndicator`, and calm row actions; `AdaptiveSheet` drawer/bottom-sheet for Add/Edit Admission with photo preview/compression and copyable Student Portal Credentials; replaced `window.confirm` with `useAdminConfirm` and `useAdminToast`.
  - **Mobile Spec:** Stacked full-bleed Student Record Cards (avatar, name, ID, batch, guardian, contact, status, and ≥44px Edit/Suspend/Delete buttons).
  - **Logic Preserved:** Exact `localStorage` student/family/batch reads/writes, photo compression, CSV import/export, MySQL `/api/admin/students` sync, and login ID/password logic.

- [x] **Step 05 — Page 03: Enquiry Manager (`/admin/enquiry-manager`)**
  - **UI/UX Overhaul:** Edge-to-edge funnel KPI strip (`Total`, `New`, `Contacted`, `Converted`), animated segmented status filter bar with live counts, full-width enquiries table (desktop) and interactive mobile cards with quick call/email links, slide-over **Enquiry Inspector Sheet** (status actions + call/email + details grid), and polished **Convert to Student Sheet** with sticky submit footer and inline validation.
  - **Mobile Spec:** Compact lead cards with instant tap-to-inspect bottom sheet and thumb-reachable ≥44px `View details` / `Admit` & `Confirm Admission` sticky CTAs.
  - **Logic Preserved:** Exact `admission-workflow` loaders, status updates, and enquiry-to-student conversion logic.

- [x] **Step 06 — Page 04: Courses & Learning (`/admin/courses-learning`)**
  - **UI/UX Overhaul:** Unified flush 4-tab LMS workspace (`Courses`, `Study Material`, `Homework`, `Library`) with `layoutId` tab bar, flush 4-KPI strip, status `SegmentedTabs`, section-tailored full-width desktop tables, drag-and-drop file attachment zone, and adaptive Add/Edit & Record Inspector drawers with in-app delete confirmation and toast notifications.
  - **Mobile Spec:** Scrollable 4-tab rail, clean full-bleed mobile course/material/homework/book cards with formatted file size, library availability progress bar, and ≥44px touch actions.
  - **Logic Preserved:** Exact `readRecords`/`upsertRecord`/`removeRecord` store calls and `IndexedDB` (`study-arena-learning-files`) binary vault logic.

- [x] **Step 07 — Page 05: Batches & Classrooms (`/admin/batches-classrooms`)**
  - **UI/UX Overhaul:** Full-screen batch directory with flush 4-KPI strip, animated status `SegmentedTabs`, capacity progress bars, INR fee schedule display, structured Add/Edit Batch sheet (with 7-day weekly schedule editor & late-fee rules), and a clean 3-tab slide-over **Batch Detail Workspace** (**Overview & Schedule**, **Enrolled Students Picker**, **Daily Attendance Sheet**).
  - **Mobile Spec:** Full-bleed batch cards with quick `Manage` and `Roll call` actions; **Daily Attendance** features large `≥44px` Present/Absent toggle buttons for rapid one-handed roll-call on phones.
  - **Logic Preserved:** Exact batch CRUD, weekly schedule persistence, teacher assignment, student-batch enrollment sync, and attendance persistence.

- [x] **Step 08 — Page 06: Examination & Results (`/admin/examination-results`)**
  - **UI/UX Overhaul:** Clean 4-tab Assessment Suite (`Exams`, `Question Papers`, `Results`, `Performance`) with flush 4-KPI strip, animated `UnderlineTabs` & mode `SegmentedTabs`, full-width exam schedule table, clean drag-and-drop question-paper upload/download rows, batch-wise marks entry table with live auto-calculated `%`, grade & Pass/Fail preview, and performance progress bars + Student Profile drawer (all `alert`/`confirm` replaced with in-app feedback).
  - **Mobile Spec:** Scrollable 4-tab bar, mobile exam/result/performance cards with ≥44px actions, and touch-friendly adaptive bottom sheets.
  - **Logic Preserved:** Exact Supabase + `localStorage` (`study_arena_examinations_v1`, `study_arena_exam_questions_v1`, `study_arena_exam_results_v1`) sync, batch matching, grading formula, and `IndexedDB` (`study-arena-exam-files`) storage.

---

### Phase C — Finance, HR & Daily Operations (Steps 09–14)

- [x] **Step 09 — Page 07: Finance & Accounting (`/admin/finance-accounting`)**
  - **UI/UX Overhaul:** Stripe-grade full-screen ledger across all 5 tabs (`Overview`, `Tuition Fees`, `Late Fines`, `Income & Expenses`, `Accounting`): right-aligned `JetBrains Mono` INR figures, flush 4-KPI strip, interactive monthly cashflow chart with hover/select period summary, animated `UnderlineTabs` & status/type `SegmentedTabs`, flush month/search bar, CSV exports, and adaptive **Add/Edit Fee**, **Collect Payment** (with 50%/Full quick-fill), **Add Transaction**, and **Add Accounting Entry** sheets with in-app toast/confirm feedback.
  - **Mobile Spec:** Scrollable 5-tab rail, 2-col INR summary strip, stacked full-bleed fee/overdue/transaction/ledger cards with ≥44px Collect/Edit/Delete actions.
  - **Logic Preserved:** All `study_arena_finance_*` storage keys, late fine calculation (`daysLate`, `graceDays`), CSV exports, and ledger math.

- [x] **Step 10 — Page 08: Staff & HR (`/admin/staff-hr`)**
  - **UI/UX Overhaul:** Full-screen edge-to-edge HR console across all 4 tabs (`Overview`, `Staff Directory`, `Leave Manager`, `Payroll`) with flush 4-KPI strip, 1-tap daily attendance quick-marking grid, desktop staff/leave/payroll tables, slide-over Profile & Portal Credentials drawer (reveal/copy Login ID & password, attendance summary, batch payroll table, leave history), 1-tap Approve/Reject leave items, and adaptive drawer/bottom-sheet forms with in-app toast/confirm feedback.
  - **Mobile Spec:** Full-bleed staff, leave, and payroll cards with ≥44px 1-tap attendance toggles, Approve/Reject buttons, and spring bottom sheets.
  - **Logic Preserved:** Shared `staff` store sync, `study_arena_staff_hr_*` storage keys, batch-teacher auto-sync, portal credential generators, leave day math, CSV export, and payroll calculations.

- [x] **Step 11 — Page 09: Resources & Assets (`/admin/resources-assets`)**
  - **UI/UX Overhaul:** Replaced all raw emojis (`📦`, `🏢`) and Unicode glyphs (`▦`, `▤`, `＋`) with crisp `lucide-react` icons; unified 2-tab full-screen edge-to-edge register (`Inventory` & `Assets`) with animated `UnderlineTabs` & stock/status `SegmentedTabs`, flush 4-KPI strip highlighting low stock & maintenance counts, full-width desktop register tables, and adaptive Add/Edit & Record Inspector drawers with in-app toast/confirm feedback.
  - **Mobile Spec:** Full-bleed inventory and asset cards with 3-col monospace metrics, clear stock/status indicators, and ≥44px View/Edit/Delete actions.
  - **Logic Preserved:** `study_arena_resources_inventory_v1` and `study_arena_resources_assets_v1` storage keys, categories, valuation math, and low-stock threshold (`<= 5`).

- [x] **Step 12 — Page 10: Documents & Achievements (`/admin/documents-achievements`)**
  - **UI/UX Overhaul:** Unified full-screen edge-to-edge studio for `ID Cards`, `Certificates`, and `Gallery & Achievements` with flush 4-KPI strip, animated `UnderlineTabs` & mode `SegmentedTabs`, clean split desktop views (Student Roster & Issuance Settings left + Live Scaled Print-Ready Preview right; Template Builder controls left + interactive drag/resize dot-grid canvas right; Upload Composer left + filterable Gallery Library right), crisp Lucide icons, and `AdaptiveSheet` print confirmation + in-app toast/confirm feedback.
  - **Mobile Spec:** Touch-friendly student/template selectors, responsive aspect-ratio scaled preview container, stacked gallery composer & cards, and full-width print/upload CTAs.
  - **Logic Preserved:** Exact `documents:*:templates`, `documents:*:issued`, and `gallery` store reads/writes, brand settings integration, `react-rnd` template builder, QR verification URLs, CSV export, and `@media print` portal output (plus graceful empty-roster handling when signed in locally).

- [x] **Step 13 — Page 11: Communication (`/admin/communication`)**
  - **UI/UX Overhaul:** Rebuilt `NoticeBoardModule` and extracted a shared `NotificationsModule` into a cohesive full-screen edge-to-edge Communication Hub (`Notice Board`, `Events Calendar`, and `System Alerts`) with flush 4-KPI tabular strip, animated `UnderlineTabs` & status `SegmentedTabs`, audience filtering, split Notice Feed + Published Events rail, full-width 7-column interactive Calendar + Selected Date Agenda + Yearly Archive Overview, and adaptive `AdaptiveSheet` drawers for Notice Inspector, Notice Composer, and Event Composer with in-app toast/confirm feedback and 100% `lucide-react` icons.
  - **Mobile Spec:** Full-bleed notice/alert cards with clear audience/timestamp metadata, compact mobile calendar dot indicators with ≥44px day cells, stacked date agenda, and spring bottom sheets with sticky submit footers.
  - **Logic Preserved:** Exact Supabase `notices`, `calendar_events`, `students`, and `batches` queries/mutations, audience encoding/decoding, calendar payload schema, and `notifications` local store reads/writes (plus seamless local-store fallback when signed in without a Supabase JWT).

- [x] **Step 14 — Page 12: Schedule & Operations (`/admin/schedule-operations`)**
  - **UI/UX Overhaul:** Removed all Unicode symbols (`▦`, `✓`, `⌂`, `◷`, `＋`, `×`, `‹`, `›`, `→`) and pulsing `● LIVE OPERATIONS` badge; rebuilt all 5 tabs (`Overview`, `Calendar`, `Timetable`, `Task Manager`, `Rooms & Resources`) edge-to-edge with flush 4-KPI tabular strip, animated `UnderlineTabs` & `SegmentedTabs`, split Daily Schedule + Priority Tasks overview, full-width 7-column Calendar + Selected Date Agenda, desktop Timetable table + mobile cards, 3-column Kanban task board, crisp Rooms & Resources cards, and 3 `AdaptiveSheet` drawers with in-app toast/confirm feedback.
  - **Mobile Spec:** Compact calendar day cells with event dot indicators, stacked daily agenda, mobile timetable cards, segmented task-stage switcher (`Pending | In Progress | Completed`), and spring bottom-sheet forms with sticky footers.
  - **Logic Preserved:** Exact `study-arena-ops-*` localStorage keys, `studentflow:batches` registered class/batch selectors, time-range validation, inline status updates, and CRUD handlers.

---

### Phase D — System Tools, Reporting & Final Polish (Steps 15–18)

- [x] **Step 15 — Page 13: Advanced Tools (`/admin/advanced-tools`)**
  - **UI/UX Overhaul:** Replaced the custom inline `<svg>` icon map, floating ambient blobs, gradient cards, and pulsing `SYSTEM READY` pill with a crisp full-screen edge-to-edge Backup & Restore Vault using 100% `lucide-react` icons, flush 4-KPI tabular strip, linear 5 MB storage footprint bar, desktop hairline backup history table + Scope & Snapshot Summary rail, and `AdaptiveSheet` Restore/Delete confirmation sheets with in-app toast feedback.
  - **Mobile Spec:** Flush 2-column KPI strip, responsive storage utilization bar, stacked full-bleed backup cards with ≥44px Download/Restore/Delete controls, and spring bottom confirmation sheets.
  - **Logic Preserved:** Exact `BACKUP_KEY` (`study-arena-advanced-tools-backups-v1`), `APP_PREFIXES` snapshot collector, JSON download, payload validation, localStorage restore, and delete logic.

- [x] **Step 16 — Page 14: Reports & Analytics (`/admin/reports` & `/admin/reports/[reportType]`)**
  - **UI/UX Overhaul:** Rebuilt both the Executive Reports Hub (flush 5-KPI strip, 3-column INR & exam summary strip, clean 6-module Report Library grid) and the Detailed Report View (flush tailored KPI strip, search + From/To date filter bar, horizontal proportional bar overview with tabular values & percentages, full-width hairline desktop table with right-aligned INR figures & status indicators, and print-ready layout).
  - **Mobile Spec:** Flush 2-column KPI grid, stacked INR summary strip, single-column report hub cards, responsive full-bleed mobile report cards with 2-column metadata grids, and accessible CSV export/print actions.
  - **Logic Preserved:** Exact `loadReportsData()` Supabase + local module loaders, search/date filtering, CSV exporter, and print handler (plus strict typing and graceful local-store fallback when signed in without a Supabase JWT).

- [x] **Step 17 — Page 15: System Administration (`/admin/system-administration`, `/profile`, `/settings`)**
  - **UI/UX Overhaul:** Rebuilt the Control Hub (flush live 4-KPI institute summary strip + clean Profile & Settings navigation cards), Administrator & Institute Profile (edge-to-edge identity banner, structured 2-column Administrator & Institute key-value grids, Official Branding card, and System Preferences grid), and Institute Settings (3 crisp sectioned desktop split forms for Brand Identity + live optimized logo preview, Institute Information, and Application Preferences with a sticky blurred Save bar and in-app toast feedback).
  - **Mobile Spec:** Clean single-column settings & profile sections with ≥44px touch inputs/selects and full-width sticky Save CTA.
  - **Logic Preserved:** Exact Supabase `getValidSupabaseUser`/`profiles` fetching, `academy-profile`/`settings` store reads/writes, `optimizeLogo`, `saveBrandSettings`, verification checks, and `studentflow-theme-updated`/`studentflow-data`/`studentflow-brand-updated` event broadcasts.

- [x] **Step 18 — Legacy Catch-All Views, Bulk Import Center & Full-Portal QA**
  - **UI/UX Overhaul:** Rebuilt `BulkImportCenter` as an adaptive right slide-over drawer (PC) / spring bottom sheet (mobile) with Copy/Download CSV template actions, drag-and-drop spreadsheet upload zone, 5-row tabular preview, and toast feedback; modernized all legacy catch-all views (`AdminGroupWorkspace`, `CrudModule`, `Reports`, `AcademyProfile`, `Settings`, `NotFound`, and `AdminModulePage`) with full-screen V2 primitives, responsive Mobile Record Cards, and in-app toast/confirm feedback (zero remaining `window.alert`/`window.confirm` or `animate-pulse` across the entire admin portal).
  - **PC & Mobile Visual Effects Polish:** Enhanced global tokens & primitives with true directional `AdaptiveSheet` spring motion (PC right slide-over vs. mobile bottom sheet), top hairline accent reveals & icon micro-scale on `KpiStrip`, elevated Cobalt primary button depth & tactile active press feedback, `.sa-card-interactive` hover/tap elevation, active icon pill spring indicator on the mobile bottom tab bar, mobile Bulk Import access, GPU-friendly `.sa-skeleton` shimmers everywhere, and full `prefers-reduced-motion` compliance.
  - **Final QA Checklist:**
    - [x] Verified zero horizontal overflow & zero extra outer top/bottom/side padding on PC (`1280px`, `1440px`, `1920px`).
    - [x] Verified `≥ 44px` touch targets, `≤ 15%` sticky chrome, and clean mobile cards/bottom sheets (`375px`, `430px`).
    - [x] Verified WCAG AA contrast in both Light and Dark themes (high-contrast `.sa-btn-primary` / `ActionButton` / `ActionLink`).
    - [x] Co-executed `compile_applet`, `lint_applet`, and targeted `npx eslint` with zero errors.
