"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { AdminRouter } from "@/components/AdminPages";

type LegacyRoute = { routeKey: string; tabKey: string };

// Backwards-compatible URLs: old module routes now open as tabs inside the
// matching top-level admin workspace. This keeps old bookmarks and dashboard
// shortcuts working without maintaining dozens of route folders.
const LEGACY_ROUTES: Record<string, LegacyRoute> = {
  admissions: { routeKey: "academic-management", tabKey: "admissions" },
  students: { routeKey: "academic-management", tabKey: "students" },
  families: { routeKey: "academic-management", tabKey: "families" },
  enquiries: { routeKey: "enquiry-manager", tabKey: "enquiries" },
  courses: { routeKey: "courses-learning", tabKey: "courses" },
  "study-material": { routeKey: "courses-learning", tabKey: "study-material" },
  lms: { routeKey: "courses-learning", tabKey: "lms" },
  homework: { routeKey: "courses-learning", tabKey: "homework" },
  library: { routeKey: "courses-learning", tabKey: "library" },
  batches: { routeKey: "batches-classrooms", tabKey: "batches" },
  classes: { routeKey: "batches-classrooms", tabKey: "classes" },
  attendance: { routeKey: "batches-classrooms", tabKey: "attendance" },
  timetable: { routeKey: "batches-classrooms", tabKey: "timetable" },
  classrooms: { routeKey: "batches-classrooms", tabKey: "classrooms" },
  "batch-fees": { routeKey: "batches-classrooms", tabKey: "tuition-fees" },
  exams: { routeKey: "examination-results", tabKey: "exams" },
  "online-exams": { routeKey: "examination-results", tabKey: "online-exams" },
  "question-bank": { routeKey: "examination-results", tabKey: "question-bank" },
  results: { routeKey: "examination-results", tabKey: "results" },
  performance: { routeKey: "examination-results", tabKey: "performance" },
  "tuition-fees": { routeKey: "finance-accounting", tabKey: "tuition-fees" },
  "late-fine": { routeKey: "finance-accounting", tabKey: "late-fine" },
  receipts: { routeKey: "finance-accounting", tabKey: "receipts" },
  refunds: { routeKey: "finance-accounting", tabKey: "refunds" },
  "income-expense": { routeKey: "finance-accounting", tabKey: "income-expense" },
  expenses: { routeKey: "finance-accounting", tabKey: "expenses" },
  accounting: { routeKey: "finance-accounting", tabKey: "accounting" },
  staff: { routeKey: "staff-hr", tabKey: "staff" },
  "staff-attendance": { routeKey: "staff-hr", tabKey: "staff-attendance" },
  "leave-manager": { routeKey: "staff-hr", tabKey: "leave-manager" },
  payroll: { routeKey: "staff-hr", tabKey: "payroll" },
  inventory: { routeKey: "resources-assets", tabKey: "inventory" },
  assets: { routeKey: "resources-assets", tabKey: "assets" },
  "id-cards": { routeKey: "documents-achievements", tabKey: "id-cards" },
  certificates: { routeKey: "documents-achievements", tabKey: "certificates" },
  gallery: { routeKey: "documents-achievements", tabKey: "gallery" },
  "notice-board": { routeKey: "communication", tabKey: "notice-board" },
  notifications: { routeKey: "communication", tabKey: "notifications" },
  communications: { routeKey: "communication", tabKey: "communications" },
  events: { routeKey: "communication", tabKey: "events" },
  helpdesk: { routeKey: "communication", tabKey: "helpdesk" },
  surveys: { routeKey: "communication", tabKey: "surveys" },
  calendar: { routeKey: "schedule-operations", tabKey: "calendar" },
  crm: { routeKey: "schedule-operations", tabKey: "crm" },
  "academy-profile": { routeKey: "schedule-operations", tabKey: "academy-profile" },
  "multi-branch": { routeKey: "schedule-operations", tabKey: "multi-branch" },
  "website-builder": { routeKey: "schedule-operations", tabKey: "website-builder" },
  automation: { routeKey: "advanced-tools", tabKey: "automation" },
  users: { routeKey: "system-administration", tabKey: "users" },
  "roles-permissions": { routeKey: "system-administration", tabKey: "roles-permissions" },
  settings: { routeKey: "system-administration", tabKey: "settings" },
  "audit-logs": { routeKey: "system-administration", tabKey: "audit-logs" },
  "my-profile": { routeKey: "system-administration", tabKey: "settings" },
};

export default function LegacyAdminRoute() {
  const pathname = usePathname();
  const router = useRouter();
  const oldSettingsRoute = pathname === "/admin/settings";
  const oldProfileRoute = pathname === "/admin/my-profile";

  useEffect(() => {
    if (oldSettingsRoute) router.replace("/admin/system-administration/settings");
    if (oldProfileRoute) router.replace("/admin/system-administration/profile");
  }, [oldSettingsRoute, oldProfileRoute, router]);

  if (oldSettingsRoute || oldProfileRoute) return null;
  const segments = pathname.replace(/^\/admin\/?/, "").split("/").filter(Boolean);
  const slug = segments[0] || "";
  const legacy = LEGACY_ROUTES[slug];

  if (!legacy) return <AdminRouter routeKey={slug || "dashboard"} />;

  return (
    <AdminRouter
      routeKey={legacy.routeKey}
      initialTab={legacy.tabKey}
      initialAction={segments[1] === "add" ? "add" : undefined}
    />
  );
}
