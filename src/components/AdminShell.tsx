
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createClient } from "@/lib/supabase/client";
import BulkImportCenter from "@/components/BulkImportCenter";
import {
  readBrandSettings,
  fetchBrandSettings,
  BRAND_UPDATED_EVENT,
  type BrandSettings,
} from "@/lib/brand-settings";
import { syncFromDatabase } from "@/lib/store";

const groups: {
  number: string;
  title: string;
  href: string;
  icon: string;
  items: [string, string, string][];
}[] = [
  { number: "01", title: "DASHBOARD", href: "/admin", icon: "Dashboard", items: [] },
  { number: "02", title: "ACADEMIC MANAGEMENT", href: "/admin/academic-management", icon: "Admissions", items: [
    ["Admissions", "/admin/admissions", "✚"],
    ["Students List", "/admin/students", "♙"],
    ["Families / Parents", "/admin/families", "⌂"]
  ]},
  { number: "03", title: "ENQUIRY MANAGER", href: "/admin/enquiry-manager", icon: "Enquiry Manager", items: [
    ["Enquiries & Follow-ups", "/admin/enquiries", "?"]
  ]},
  { number: "04", title: "COURSES & LEARNING MANAGEMENT", href: "/admin/courses-learning", icon: "Courses", items: [
    ["Course Management", "/admin/courses", "▤"],
    ["Study Material", "/admin/study-material", "▥"],
    ["LMS", "/admin/lms", "◫"],
    ["Homework", "/admin/homework", "✎"],
    ["Library", "/admin/library", "▧"]
  ]},
  { number: "05", title: "BATCHES & CLASSROOM MANAGEMENT", href: "/admin/batches-classrooms", icon: "Batches", items: [
    ["Batch Management", "/admin/batches", "▦"],
    ["Classes", "/admin/classes", "▣"],
    ["Attendance", "/admin/attendance", "✓"],
    ["Timetable", "/admin/timetable", "▥"],
    ["Classrooms", "/admin/classrooms", "▦"],
    ["Batch-wise Fees", "/admin/batch-fees", "₹"]
  ]},
  { number: "06", title: "EXAMINATION & RESULTS", href: "/admin/examination-results", icon: "Manage Exams", items: [
    ["Manage Exams", "/admin/exams", "▣"],
    ["Online Exams", "/admin/online-exams", "◫"],
    ["Question Bank", "/admin/question-bank", "☷"],
    ["Results & Report Cards", "/admin/results", "★"],
    ["Performance", "/admin/performance", "↗"]
  ]},
  { number: "07", title: "FINANCE & ACCOUNTING", href: "/admin/finance-accounting", icon: "Tuition Fees", items: [
    ["Tuition Fees", "/admin/tuition-fees", "₹"],
    ["Late Fine", "/admin/late-fine", "◷"],
    ["Fee Receipts", "/admin/receipts", "▤"],
    ["Refunds", "/admin/refunds", "↩"],
    ["Income / Expense", "/admin/income-expense", "↔"],
    ["Expense Management", "/admin/expenses", "↘"],
    ["Accounting", "/admin/accounting", "▥"]
  ]},
  { number: "08", title: "STAFF & HR MANAGEMENT", href: "/admin/staff-hr", icon: "Staff Manager", items: [
    ["Staff Manager", "/admin/staff", "♟"],
    ["Staff Attendance", "/admin/staff-attendance", "◷"],
    ["Leave Manager", "/admin/leave-manager", "◴"],
    ["Payroll", "/admin/payroll", "₹"]
  ]},
  { number: "09", title: "RESOURCES & ASSETS", href: "/admin/resources-assets", icon: "Inventory", items: [
    ["Inventory", "/admin/inventory", "▣"],
    ["Assets", "/admin/assets", "◇"]
  ]},
  { number: "10", title: "DOCUMENTS & ACHIEVEMENTS", href: "/admin/documents-achievements", icon: "ID Cards", items: [
    ["ID Cards", "/admin/id-cards", "▣"],
    ["Certificates", "/admin/certificates", "▤"],
    ["Gallery & Achievements", "/admin/gallery", "▧"]
  ]},
  { number: "11", title: "COMMUNICATION", href: "/admin/communication", icon: "Notice Board", items: [
    ["Notice Board", "/admin/notice-board", "▤"],
    ["Notifications", "/admin/notifications", "◉"],
    ["Communications", "/admin/communications", "✉"],
    ["Events", "/admin/events", "□"],
    ["Helpdesk & Support", "/admin/helpdesk", "◌"],
    ["Surveys & Feedback", "/admin/surveys", "☷"]
  ]},
  { number: "12", title: "SCHEDULE & OPERATIONS", href: "/admin/schedule-operations", icon: "Calendar", items: [
    ["Calendar", "/admin/calendar", "□"],
    ["CRM & Leads", "/admin/crm", "◎"],
    ["Institution & Website", "/admin/academy-profile", "◉"],
    ["Multi-Branch Management", "/admin/multi-branch", "⌘"],
    ["Website Builder", "/admin/website-builder", "▧"]
  ]},
  { number: "13", title: "ADVANCED TOOLS", href: "/admin/advanced-tools", icon: "Automation", items: [
    ["Automation", "/admin/automation", "⚡"]
  ]},
  { number: "14", title: "REPORTS", href: "/admin/reports", icon: "Reports", items: [] },
  { number: "15", title: "SYSTEM ADMINISTRATION", href: "/admin/system-administration", icon: "Settings", items: [
    ["Profile", "/admin/system-administration/profile", "♙"],
    ["Settings", "/admin/system-administration/settings", "⚙"]
  ]}
];

const THEME_KEY = "studentflow:theme";

/* ==========================================
   INDIVIDUAL SIDEBAR SVG ICONS
========================================== */

const sidebarIconArt: Record<
  string,
  { color: string; paths: string[]; circles?: [number, number, number][] }
> = {
  Dashboard: {
    color: "#5B7CFA",
    paths: [
      "M3.5 10.5 12 3.5l8.5 7v9a1 1 0 0 1-1 1h-5.2v-6.2H9.7v6.2H4.5a1 1 0 0 1-1-1z",
      "M8 7.2h8",
    ],
  },
  Batches: {
    color: "#8B5CF6",
    paths: [
      "M4 5.5h16v13H4z",
      "M4 9.8h16M9.3 5.5v13M14.7 5.5v13",
      "M7 7.5h.1M12 7.5h.1M17 7.5h.1",
    ],
  },
  Students: {
    color: "#0EA5E9",
    paths: [
      "M12 12a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6Z",
      "M5.2 20c.4-3.1 2.8-5 6.8-5s6.4 1.9 6.8 5",
      "M18.2 6.3a2.6 2.6 0 0 1 0 5",
      "M20.7 19c-.2-1.8-1.1-3-2.7-3.6",
    ],
  },
  Families: {
    color: "#EC4899",
    paths: [
      "M8.2 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM16.2 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
      "M2.8 19c.2-2.8 2-4.4 5.4-4.4s5.2 1.6 5.4 4.4M10.4 19c.2-2.8 2-4.4 5.4-4.4s5.2 1.6 5.4 4.4",
    ],
  },
  Attendance: {
    color: "#10B981",
    paths: [
      "M5 4.5h14v16H5z",
      "M8 3v3M16 3v3M5 8.5h14",
      "m8 13 2.2 2.2L16.5 10",
    ],
  },
  "Tuition Fees": {
    color: "#F59E0B",
    paths: [
      "M6 5h12M6 9h12M8 5c5.8 0 7.5 7.5 1.5 9.3L16 20",
      "M5 12.5h10",
    ],
  },
  "Income / Expense": {
    color: "#14B8A6",
    paths: ["M4 7h15l-3-3M20 17H5l3 3", "M4 7v4M20 13v4"],
  },
  "Staff Manager": {
    color: "#6366F1",
    paths: [
      "M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
      "M5 20c.4-3.2 2.8-5 7-5s6.6 1.8 7 5",
      "M18 5.5h3M19.5 4v3",
    ],
  },
  "Staff Attendance": {
    color: "#06B6D4",
    paths: [
      "M5 4.5h14v16H5z",
      "M8 8h8M8 12h4M8 16h3",
      "m14.5 15 1.5 1.5 3-3",
    ],
  },
  "Manage Exams": {
    color: "#8B5CF6",
    paths: [
      "M6 3.5h12v17H6z",
      "M9 7h6M9 10h6M9 13h2",
      "m13 16 1.5 1.5L18 14",
    ],
  },
  Performance: {
    color: "#F97316",
    paths: [
      "M4 19.5h16",
      "M6.5 16V11M11.5 16V6M16.5 16V9",
      "m5.5 8 5-4 4 2 4-3",
    ],
  },
  "Enquiry Manager": {
    color: "#0EA5E9",
    paths: [
      "M4 5h16v12H9l-5 3z",
      "M8 9h8M8 12.5h5",
      "M15.5 15.5h.1",
    ],
  },
  Transport: {
    color: "#64748B",
    paths: [
      "M4 7h16l1 9H3z",
      "M6 7l1-3h10l1 3",
      "M7 16v2M17 16v2",
      "M7 12h.1M17 12h.1",
    ],
  },
  "Study Material": {
    color: "#A855F7",
    paths: [
      "M4 5.5c3-1 5.7-.5 8 1.3v13c-2.3-1.8-5-2.3-8-1.3z",
      "M20 5.5c-3-1-5.7-.5-8 1.3v13c2.3-1.8 5-2.3 8-1.3z",
      "M7 9h2M15 9h2",
    ],
  },
  "Online Exams": {
    color: "#3B82F6",
    paths: ["M4 5h16v14H4z", "M7 8h10M7 11h6", "M8 15h8"],
    circles: [[17, 15, 1.1]],
  },
  Homework: {
    color: "#D97706",
    paths: [
      "m5 17 1-4L16.5 2.5l4 4L10 17z",
      "m14.5 4.5 4 4",
      "M4 21h16",
    ],
  },
  "Leave Manager": {
    color: "#EC4899",
    paths: [
      "M5 4h14v16H5z",
      "M8 8h8M8 12h5",
      "m13 16 2 2 4-5",
    ],
  },
  Reports: {
    color: "#0D9488",
    paths: [
      "M5 3.5h10l4 4v13H5z",
      "M15 3.5v4h4",
      "M8 12h8M8 15.5h8M8 8.5h3",
    ],
  },
  Library: {
    color: "#A16207",
    paths: [
      "M4 5.5h4v14H4zM10 4h4v15h-4zM16 6h4v13h-4z",
      "M5.5 8h1M11.5 7h1M17.5 9h1",
    ],
  },
  Inventory: {
    color: "#EA580C",
    paths: [
      "m12 3 8 4.2v9.6L12 21l-8-4.2V7.2z",
      "m4 7.2 8 4.3 8-4.3M12 11.5V21",
    ],
  },
  Communications: {
    color: "#2563EB",
    paths: ["M3.5 5h17v13h-17z", "m4 6 8 6 8-6", "M7 21h10"],
  },
  Calendar: {
    color: "#DB2777",
    paths: [
      "M4 5h16v16H4z",
      "M8 3v4M16 3v4M4 9h16",
      "M8 13h2M13 13h2M8 17h2",
    ],
  },
  Timetable: {
    color: "#7C3AED",
    paths: [
      "M4 4h16v16H4z",
      "M4 9h16M9 4v16M15 4v16",
      "M6.5 6.5h.1M11 11.5h.1M17 14h.1",
    ],
  },
  "ID Cards": {
    color: "#0891B2",
    paths: [
      "M3.5 5h17v14h-17z",
      "M8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
      "M5.5 15c.2-1.7 1-2.5 2.5-2.5s2.3.8 2.5 2.5",
      "M13 8h5M13 11h5M13 14h3",
    ],
  },
  "Academy Profile": {
    color: "#4F46E5",
    paths: [
      "m12 3 8 4v5c0 4.5-3 7.5-8 9-5-1.5-8-4.5-8-9V7z",
      "m8.5 12 2.2 2.2 4.8-5",
    ],
  },
  Settings: {
    color: "#64748B",
    paths: [
      "M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z",
      "M19 13.5a7.3 7.3 0 0 0 0-3l2-1.2-2-3.4-2.2 1a7.5 7.5 0 0 0-2.6-1.5L14 3h-4l-.2 2.4a7.5 7.5 0 0 0-2.6 1.5L5 5.9 3 9.3l2 1.2a7.3 7.3 0 0 0 0 3l-2 1.2 2 3.4 2.2-1a7.5 7.5 0 0 0 2.6 1.5L10 21h4l.2-2.4a7.5 7.5 0 0 0 2.6-1.5l2.2 1 2-3.4z",
    ],
  },
  Users: {
    color: "#0F766E",
    paths: [
      "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20c.3-3 2.3-4.5 6-4.5s5.7 1.5 6 4.5",
      "M16 8a2.5 2.5 0 1 0 0-5",
      "M17 15.5c2.5.3 3.8 1.8 4 4.5",
    ],
  },
  "Roles & Permissions": {
    color: "#9333EA",
    paths: [
      "M12 3 19 6v5c0 4.2-2.5 7.2-7 9.5C7.5 18.2 5 15.2 5 11V6z",
      "m9 11 2 2 4-4",
    ],
  },
  "Audit Logs": {
    color: "#475569",
    paths: [
      "M5 4h14v16H5z",
      "M8 8h8M8 11.5h8M8 15h5",
      "M3 7v12h13",
    ],
  },
  Admissions: { color: "#0D9488", paths: ["M4 4h16v16H4z", "M8 9h8M8 13h5"] },
  Courses: { color: "#6366F1", paths: ["M4 5h16v14H4z", "M8 9h8M8 13h6"] },
  Classes: { color: "#0891B2", paths: ["M3 5h18v14H3z", "M3 9h18M8 5v14M16 5v14"] },
  LMS: { color: "#7C3AED", paths: ["M4 5h7v14H4z", "M13 5h7v14h-7z"] },
  "Late Fine": { color: "#D97706", paths: ["M12 3v9l6 3", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z"] },
  "Results & Report Cards": { color: "#16A34A", paths: ["M5 3h14v18H5z", "M8 8h8M8 12h8M8 16h5"] },
  Accounting: { color: "#0F766E", paths: ["M4 5h16v14H4z", "M8 9h8M8 13h3"] },
  "Expense Management": { color: "#EA580C", paths: ["M4 6h16M5 10h14v10H5z", "M8 14h8"] },
  "Gallery & Achievements": { color: "#DB2777", paths: ["M3 4h18v16H3z", "m4 17 5-5 3 3 3-4 5 6"] },
  "Multi-Branch": { color: "#4F46E5", paths: ["M3 20h18", "M5 20V8l7-4 7 4v12"] },
  "Website Builder": { color: "#2563EB", paths: ["M3 4h18v16H3z", "M3 9h18", "M7 13h10"] },
  "Question Bank": { color: "#9333EA", paths: ["M5 4h14v16H5z", "M9 9a3 3 0 1 1 5 2c-1 .7-2 1.2-2 3"] },
  "Fee Receipts": { color: "#059669", paths: ["M5 3h14v18l-3-2-4 2-4-2-3 2z", "M8 8h8M8 12h8"] },
  Refunds: { color: "#DC2626", paths: ["M4 8h13l-3-3", "M20 16H7l3 3"] },
  Classrooms: { color: "#0891B2", paths: ["M3 20h18", "M5 20V5h14v15", "M9 9h2M14 9h2"] },
  Events: { color: "#DB2777", paths: ["M4 5h16v16H4z", "M8 3v4M16 3v4M4 9h16"] },
  "CRM & Leads": { color: "#0284C7", paths: ["M4 5h16v12H9l-5 3z", "M8 9h8"] },
  "Helpdesk & Support": { color: "#0D9488", paths: ["M4 13v-2a8 8 0 0 1 16 0v2", "M4 12H3v5h4v-5zM20 12h1v5h-4v-5z"] },
  "Surveys & Feedback": { color: "#7C3AED", paths: ["M5 4h14v16H5z", "M8 8h8M8 12h8M8 16h5"] },
  Automation: { color: "#D97706", paths: ["M13 2 5 13h6l-1 9 9-12h-6z"] },
  Notifications: { color: "#2563EB", paths: ["M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"] },
  "Notice Board": { color: "#0D9488", paths: ["M5 3h14v18H5z", "M8 8h8M8 12h8M8 16h5"] },
};

function SidebarIcon({ label }: { label: string }) {
  const art = sidebarIconArt[label] || sidebarIconArt.Dashboard;
  const gradientId = `nav-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  return (
    <svg
      className="sidebar-icon-art"
      viewBox="0 0 24 24"
      role="img"
      aria-label={`${label} icon`}
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="0"
          y1="0"
          x2="1"
          y2="1"
        >
          <stop offset="0%" stopColor={art.color} />
          <stop offset="100%" stopColor="#A5B4FC" />
        </linearGradient>
      </defs>

      <circle
        cx="12"
        cy="12"
        r="11"
        fill={`url(#${gradientId})`}
        opacity=".12"
      />

      {art.paths.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}

      {art.circles?.map(([cx, cy, r], i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r={r}
          fill={art.color}
        />
      ))}
    </svg>
  );
}

/* ==========================================
   MOBILE FLOATING NAVIGATION ICONS
========================================== */

function MobileNavIcon({ name }: { name: string }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "home":
      return (
        <svg {...common}>
          <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
        </svg>
      );

    case "academic":
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
        </svg>
      );

    case "finance":
      return (
        <svg {...common}>
          <path d="M4 7h15l-3-3" />
          <path d="M20 17H5l3 3" />
          <path d="M4 7v4M20 13v4" />
        </svg>
      );

    case "reports":
      return (
        <svg {...common}>
          <path d="M4 20V11M10 20V4M16 20v-7M22 20H2" />
        </svg>
      );

    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </svg>
      );
  }
}

export default function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [profile, setProfile] = useState(false);
  const [search, setSearch] = useState("");
  const [count, setCount] = useState(0);
  const [darkMode, setDarkMode] = useState(false);
  const [brandSettings, setBrandSettings] = useState<BrandSettings>({});

  useEffect(() => {
    const syncBrand = () => {
      setBrandSettings(readBrandSettings());
    };

    const syncTheme = () => {
      setDarkMode(
        window.localStorage.getItem(THEME_KEY) === "dark"
      );
    };

    syncBrand();
    void syncFromDatabase();
    fetchBrandSettings().then((remote) => {
      if (remote && remote.instituteName) {
        setBrandSettings(remote);
      }
    });

    window.addEventListener(BRAND_UPDATED_EVENT, syncBrand);
    window.addEventListener("storage", syncBrand);
    window.addEventListener("studentflow-theme-updated", syncTheme);

    return () => {
      window.removeEventListener(BRAND_UPDATED_EVENT, syncBrand);
      window.removeEventListener("storage", syncBrand);
      window.removeEventListener("studentflow-theme-updated", syncTheme);
    };
  }, []);

  const title = useMemo(() => {
    const parent = groups.find(
      (group) => group.href === pathname
    );

    if (parent) return parent.title;

    const item = groups
      .flatMap((group) => group.items)
      .find(
        (entry) =>
          pathname === entry[1] ||
          pathname.startsWith(`${entry[1]}/`)
      );

    return item?.[0] || "Dashboard";
  }, [pathname]);

  // Restore saved theme.
  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem(THEME_KEY);
      const enabled = savedTheme === "dark";

      setDarkMode(enabled);

      document.documentElement.classList.toggle(
        "dark-more",
        enabled
      );
    } catch (error) {
      console.error("Unable to restore theme:", error);
    }
  }, []);

  // Toggle light and dark themes.
  const toggleTheme = useCallback(() => {
    setDarkMode((previous) => {
      const next = !previous;

      document.documentElement.classList.toggle(
        "dark-more",
        next
      );

      try {
        window.localStorage.setItem(
          THEME_KEY,
          next ? "dark" : "light"
        );
      } catch (error) {
        console.error("Unable to save theme:", error);
      }

      return next;
    });
  }, []);

  // Read notification count from Supabase.
  const refreshNotificationCount = useCallback(async () => {
    const supabase = createClient();

    try {
      const { data: sessionData, error: authError } =
        await supabase.auth.getSession();

      if (authError) throw authError;

      const currentUser = sessionData.session?.user;

      if (!currentUser) {
        setCount(0);
        return;
      }

      const { data: profileData, error: profileError } =
        await supabase
          .from("profiles")
          .select("institute_id")
          .eq("id", currentUser.id)
          .single();

      if (profileError) throw profileError;

      if (!profileData?.institute_id) {
        setCount(0);
        return;
      }

      const { count: total, error: countError } =
        await supabase
          .from("notifications")
          .select("id", {
            count: "exact",
            head: true,
          })
          .eq("institute_id", profileData.institute_id);

      if (countError) throw countError;

      setCount(total ?? 0);
    } catch (error) {
      console.warn(
        "Notification count is temporarily unavailable:",
        error
      );

      setCount(0);
    }
  }, []);

  // Notification initialization and realtime updates.
  useEffect(() => {
    let cancelled = false;

    let channel: ReturnType<
      ReturnType<typeof createClient>["channel"]
    > | null = null;

    async function initializeNotifications() {
      const supabase = createClient();

      try {
        const { data: sessionData, error: authError } =
          await supabase.auth.getSession();

        if (authError) throw authError;

        const currentUser = sessionData.session?.user;

        if (!currentUser) {
          if (!cancelled) setCount(0);
          return;
        }

        const { data: profileData, error: profileError } =
          await supabase
            .from("profiles")
            .select("institute_id")
            .eq("id", currentUser.id)
            .single();

        if (profileError) throw profileError;

        if (!profileData?.institute_id) {
          if (!cancelled) setCount(0);
          return;
        }

        const instituteId = profileData.institute_id;

        const updateCount = async () => {
          const { count: total, error: countError } =
            await supabase
              .from("notifications")
              .select("id", {
                count: "exact",
                head: true,
              })
              .eq("institute_id", instituteId);

          if (countError) {
            console.error(
              "Notification count query failed:",
              countError
            );
            return;
          }

          if (!cancelled) {
            setCount(total ?? 0);
          }
        };

        await updateCount();

        if (cancelled) return;

        channel = supabase
          .channel(`notifications-${instituteId}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "notifications",
              filter: `institute_id=eq.${instituteId}`,
            },
            () => {
              void updateCount();
            }
          )
          .subscribe();
      } catch (error) {
        console.warn(
          "Notification initialization is temporarily unavailable:",
          error
        );

        if (!cancelled) setCount(0);
      }
    }

    void initializeNotifications();

    const onFocus = () => {
      void refreshNotificationCount();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void refreshNotificationCount();
      }
    };

    window.addEventListener("focus", onFocus);

    document.addEventListener(
      "visibilitychange",
      onVisibilityChange
    );

    return () => {
      cancelled = true;

      window.removeEventListener("focus", onFocus);

      document.removeEventListener(
        "visibilitychange",
        onVisibilityChange
      );

      if (channel) {
        void createClient().removeChannel(channel);
      }
    };
  }, [refreshNotificationCount]);

  // Global student search.
  const doSearch = (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    const query = search.trim();

    if (query) {
      router.push(
        `/admin/students?search=${encodeURIComponent(query)}`
      );

      setOpen(false);
    }
  };

  return (
    <div className="admin-shell saas-shell">
      {/* MOBILE OVERLAY */}
      {open && (
        <button
          type="button"
          className="mobile-overlay"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      )}

      {/* GLASS SIDEBAR */}
      <aside
        className={`admin-sidebar glass-sidebar ${
          open ? "open" : ""
        }`}
      >
        {/* DYNAMIC INSTITUTE BRANDING */}
        <div className="brand-row">
          <div
            className={`brand-logo ${
              brandSettings.logoDataUrl
                ? "has-institute-logo"
                : ""
            }`}
          >
            {brandSettings.logoDataUrl ? (
              <img
                src={brandSettings.logoDataUrl}
                alt="Institute logo"
              />
            ) : (
              <>
                <span>S</span>
                <i />
              </>
            )}
          </div>

          <div className="brand-text">
            <strong>{brandSettings.instituteName || "Your Institution"}</strong>
            <span>INSTITUTE MANAGEMENT SUITE</span>
          </div>

          <button
            type="button"
            className="close-mobile"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            ×
          </button>
        </div>

        {/* INSTITUTION PROFILE */}
        <div className="institution-card">
          <div
            className={`institution-avatar ${
              brandSettings.logoDataUrl
                ? "has-institute-logo"
                : ""
            }`}
          >
            {brandSettings.logoDataUrl ? (
              <img
                src={brandSettings.logoDataUrl}
                alt="Institute logo"
              />
            ) : (
              (brandSettings.instituteName || "S")
                .slice(0, 1)
                .toUpperCase()
            )}
          </div>

          <div className="institution-info">
            <strong>
              {brandSettings.instituteName || "Your Institution"}
            </strong>

            <span>
              {brandSettings.principalName || "Principal"}
            </span>
          </div>
        </div>

        {/* NAVIGATION */}
        <nav className="sidebar-nav">
          {groups.map((group) => {
            const childActive = group.items.some(([, href]) =>
              pathname === href ||
              pathname.startsWith(`${href}/`)
            );

            const active =
              pathname === group.href || childActive;

            return (
              <section
                className="nav-group"
                key={group.number}
              >
                <div
                  className={`nav-group-heading ${
                    active ? "contains-active" : ""
                  }`}
                >
                  <Link
                    href={group.href}
                    onClick={() => setOpen(false)}
                    className={`nav-group-title-link ${
                      active ? "active" : ""
                    }`}
                    aria-current={active ? "page" : undefined}
                    title={group.title}
                  >
                    <span className="nav-group-number">
                      {group.number}
                    </span>

                    <span className="nav-group-main-icon">
                      <SidebarIcon label={group.icon} />
                    </span>

                    <span className="nav-group-label">
                      {group.title}
                    </span>
                  </Link>
                </div>
              </section>
            );
          })}
        </nav>

        {/* SYSTEM STATUS */}
        <div className="sidebar-status">
          <i />

          <div>
            <strong>System Active</strong>
            <span>All services running</span>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="admin-main">
        {/* TOP HEADER */}
        <header className="admin-header">
          <div className="header-left">
            <button
              type="button"
              className="menu-button"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
            >
              <svg
                className="menu-button-icon"
                viewBox="0 0 24 24"
                width="23"
                height="23"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 7H20M4 12H20M4 17H20"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
                <circle
                  cx="7"
                  cy="7"
                  r="1"
                  fill="currentColor"
                />
              </svg>
            </button>

            <div>
              <div className="crumb">
                Dashboard{" "}

                {pathname !== "/admin" && (
                  <>
                    / <b>{title}</b>
                  </>
                )}
              </div>

              <h1>{title}</h1>
            </div>
          </div>

          <div className="header-right">
            <BulkImportCenter />

            {/* GLOBAL SEARCH */}
            <form
              className="global-search"
              onSubmit={doSearch}
            >
              <input
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search students, admission no..."
                aria-label="Search students"
              />

              <button
                type="submit"
                aria-label="Search"
              >
                ⌕
              </button>
            </form>

            {/* THEME TOGGLE */}
            <button
              type="button"
              className="header-icon theme-toggle"
              onClick={toggleTheme}
              aria-label={
                darkMode
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
              title={
                darkMode
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
              aria-pressed={darkMode}
            >
              {darkMode ? (
                <svg
                  width="21"
                  height="21"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2" />
                  <path d="M12 20v2" />
                  <path d="m4.93 4.93 1.42 1.42" />
                  <path d="m17.65 17.65 1.42 1.42" />
                  <path d="M2 12h2" />
                  <path d="M20 12h2" />
                  <path d="m6.35 17.65-1.42 1.42" />
                  <path d="m19.07 4.93-1.42 1.42" />
                </svg>
              ) : (
                <svg
                  width="21"
                  height="21"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />
                </svg>
              )}
            </button>

            {/* NOTIFICATIONS */}
            <div className="notification-wrap">
              <button
                type="button"
                className="header-icon notification-trigger"
                onClick={() => {
                  setNotifications((value) => !value);
                  setProfile(false);
                }}
                aria-label={`Notifications: ${count} total`}
                aria-expanded={notifications}
                aria-haspopup="true"
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                  <path d="M10 21h4" />
                </svg>

                {count > 0 && (
                  <span className="notification-count">
                    {count > 99 ? "99+" : count}
                  </span>
                )}
              </button>

              {notifications && (
                <div className="dropdown notification-box">
                  <strong>Notifications</strong>

                  <p>
                    {count === 0
                      ? "No notifications found."
                      : `${count} notification${
                          count === 1 ? "" : "s"
                        } in your institute.`}
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      setNotifications(false);
                      router.push("/admin/notifications");
                    }}
                  >
                    Open notifications
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void refreshNotificationCount();
                    }}
                  >
                    ↻ Refresh count
                  </button>
                </div>
              )}
            </div>

            {/* PROFILE MENU */}
            <div className="profile-wrap">
              <button
                type="button"
                className="profile-btn"
                aria-haspopup="menu"
                aria-expanded={profile}
                onClick={() => {
                  setProfile((value) => !value);
                  setNotifications(false);
                }}
              >
                <div className="profile-avatar">
                  A
                </div>

                <div>
                  <strong>Admin</strong>
                  <span>Administrator</span>
                </div>

                <em>⌄</em>
              </button>

              {profile && (
                <div
                  className="dropdown profile-box"
                  role="menu"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfile(false);
                      router.push(
                        "/admin/system-administration/profile"
                      );
                    }}
                  >
                    ◎ My Profile
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfile(false);
                      router.push(
                        "/admin/system-administration/settings"
                      );
                    }}
                  >
                    ⚙ Settings
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={async () => {
                      setProfile(false);

                      const supabase = createClient();

                      const { error } =
                        await supabase.auth.signOut();

                      if (error) {
                        console.error(
                          "Logout failed:",
                          error.message
                        );

                        window.alert(
                          "Logout failed. Please try again."
                        );

                        return;
                      }

                      window.localStorage.removeItem(
                        "studentflow:session"
                      );

                      router.replace("/login");
                    }}
                  >
                    ↪ Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <main className="admin-content page-transition">
          {children}
        </main>

        {/* MOBILE FLOATING BOTTOM NAVIGATION */}
        <nav
          className="mobile-bottom-nav"
          aria-label="Primary mobile navigation"
        >
          {[
            {
              label: "Home",
              href: "/admin",
              icon: "home",
              active: pathname === "/admin",
            },
            {
              label: "Academic",
              href: "/admin/batches",
              icon: "academic",
              active: [
                "/admin/admissions",
                "/admin/enquiries",
                "/admin/students",
                "/admin/families",
                "/admin/courses",
                "/admin/batches",
                "/admin/classes",
                "/admin/attendance",
                "/admin/timetable",
                "/admin/classrooms",
                "/admin/study-material",
                "/admin/lms",
                "/admin/homework",
                "/admin/exams",
                "/admin/online-exams",
                "/admin/question-bank",
                "/admin/results",
                "/admin/performance",
              ].some(
                (route) =>
                  pathname === route ||
                  pathname.startsWith(`${route}/`)
              ),
            },
            {
              label: "Finance",
              href: "/admin/tuition-fees",
              icon: "finance",
              active: [
                "/admin/tuition-fees",
                "/admin/late-fine",
                "/admin/receipts",
                "/admin/refunds",
                "/admin/income-expense",
                "/admin/expenses",
                "/admin/accounting",
                "/admin/payroll",
              ].some(
                (route) =>
                  pathname === route ||
                  pathname.startsWith(`${route}/`)
              ),
            },
            {
              label: "Reports",
              href: "/admin/reports",
              icon: "reports",
              active:
                pathname === "/admin/reports" ||
                pathname.startsWith("/admin/reports/"),
            },
            {
              label: "Profile",
              href: "/admin/system-administration/profile",
              icon: "profile",
              active: pathname.startsWith(
                "/admin/system-administration/profile"
              ),
            },
          ].map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={`mobile-bottom-nav-item ${
                item.active ? "active" : ""
              }`}
              aria-current={
                item.active ? "page" : undefined
              }
              onClick={() => {
                setOpen(false);
                setNotifications(false);
                setProfile(false);
              }}
            >
              <span className="mobile-bottom-nav-icon">
                <MobileNavIcon name={item.icon} />
              </span>

              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <style jsx global>{`
          .admin-header .menu-button {
            width: 44px;
            height: 44px;
            min-width: 44px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border: 1px solid #dce5f7;
            border-radius: 14px;
            color: #5267d9;
            background: linear-gradient(145deg, #ffffff 0%, #f2f5ff 100%);
            box-shadow:
              0 4px 12px rgba(67, 88, 160, .09),
              inset 0 1px 0 rgba(255, 255, 255, .95);
            cursor: pointer;
            transition:
              transform .18s ease,
              color .18s ease,
              border-color .18s ease,
              box-shadow .18s ease,
              background .18s ease;
            -webkit-tap-highlight-color: transparent;
          }

          .admin-header .menu-button:hover {
            color: #ffffff;
            border-color: transparent;
            background: linear-gradient(135deg, #526be8, #7650d8);
            box-shadow: 0 7px 17px rgba(87, 91, 207, .23);
            transform: translateY(-1px);
          }

          .admin-header .menu-button:active {
            transform: scale(.94);
          }

          .admin-header .menu-button-icon {
            display: block;
            overflow: visible;
          }

          .admin-header .menu-button:focus-visible {
            outline: 3px solid rgba(93, 111, 235, .25);
            outline-offset: 3px;
          }

          .mobile-bottom-nav {
            display: none;
          }

          @media (max-width: 768px) {
            .admin-main {
              padding-bottom: calc(94px + env(safe-area-inset-bottom, 0px)) !important;
            }

            .mobile-bottom-nav {
              position: fixed;
              z-index: 1200;
              left: 12px;
              right: 12px;
              bottom: calc(10px + env(safe-area-inset-bottom, 0px));
              min-height: 68px;
              padding: 7px;
              display: grid;
              grid-template-columns: repeat(5, minmax(0, 1fr));
              align-items: stretch;
              gap: 3px;
              border: 1px solid #e5eaf5;
              border-radius: 22px;
              background: rgba(255, 255, 255, .96);
              box-shadow:
                0 14px 34px rgba(31, 48, 89, .14),
                0 3px 10px rgba(31, 48, 89, .06),
                inset 0 1px 0 rgba(255, 255, 255, .98);
              backdrop-filter: blur(18px);
              -webkit-backdrop-filter: blur(18px);
            }

            .mobile-bottom-nav-item {
              min-width: 0;
              min-height: 54px;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              gap: 3px;
              padding: 5px 2px;
              border-radius: 16px;
              color: #66738f;
              text-decoration: none;
              font-size: 10px;
              line-height: 1.15;
              font-weight: 700;
              letter-spacing: -.01em;
              transition:
                color .18s ease,
                background .18s ease,
                transform .18s ease,
                box-shadow .18s ease;
              -webkit-tap-highlight-color: transparent;
              touch-action: manipulation;
            }

            .mobile-bottom-nav-item:active {
              transform: scale(.94);
            }

            .mobile-bottom-nav-icon {
              width: 29px;
              height: 27px;
              display: grid;
              place-items: center;
              transition: transform .18s ease;
            }

            .mobile-bottom-nav-item.active {
              color: #ffffff;
              background: linear-gradient(145deg, #5267e8 0%, #6748d8 100%);
              box-shadow:
                0 6px 15px rgba(82, 91, 211, .27),
                inset 0 1px 0 rgba(255, 255, 255, .22);
            }

            .mobile-bottom-nav-item.active .mobile-bottom-nav-icon {
              transform: translateY(-1px);
            }

            .mobile-bottom-nav-item.active .mobile-bottom-nav-icon svg {
              stroke-width: 2.2;
            }

            .mobile-bottom-nav-item:not(.active):hover {
              color: #4657bd;
              background: #f3f5ff;
            }

            .mobile-bottom-nav-item:not(.active) .mobile-bottom-nav-icon {
              color: #7180a2;
            }

            .mobile-bottom-nav-item.active .mobile-bottom-nav-icon {
              color: #ffffff;
            }

            .admin-header .menu-button {
              display: inline-flex !important;
            }

            .admin-sidebar {
              z-index: 1300 !important;
            }

            .mobile-overlay {
              z-index: 1250 !important;
            }

            .admin-content {
              padding-bottom: 12px !important;
              scroll-padding-bottom: 110px;
            }
          }

          @media (max-width: 360px) {
            .mobile-bottom-nav {
              left: 8px;
              right: 8px;
              padding: 6px 4px;
              border-radius: 19px;
            }

            .mobile-bottom-nav-item {
              font-size: 9px;
            }

            .mobile-bottom-nav-icon {
              width: 26px;
            }
          }

          @media (prefers-reduced-motion: reduce) {
            .mobile-bottom-nav-item,
            .mobile-bottom-nav-icon,
            .admin-header .menu-button {
              transition: none !important;
            }
          }
        `}</style>
      </div>
    </div>
  );
}
