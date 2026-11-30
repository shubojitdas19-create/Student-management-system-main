"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarRange,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  GraduationCap,
  HardDrive,
  Home,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Sun,
  UserPlus,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import BulkImportCenter from "@/components/BulkImportCenter";
import {
  readBrandSettings,
  fetchBrandSettings,
  BRAND_UPDATED_EVENT,
  type BrandSettings,
} from "@/lib/brand-settings";
import { syncFromDatabase } from "@/lib/store";
import {
  AdminCommandPalette,
  SA_EASE,
  SA_SPRING,
  SA_SPRING_SHEET,
  useAdminTheme,
  useAdminToast,
  type CommandNavEntry,
} from "@/components/admin/ui";

type NavGroupItem = {
  number: string;
  label: string;
  href: string;
  domain: "Overview" | "Academics" | "Operations & Finance" | "Engagement & System";
  icon: React.ComponentType<{ className?: string }>;
  items: [string, string][];
};

const NAV_GROUPS: NavGroupItem[] = [
  {
    number: "01",
    label: "Dashboard",
    href: "/admin",
    domain: "Overview",
    icon: LayoutDashboard,
    items: [],
  },
  {
    number: "02",
    label: "Academic Management",
    href: "/admin/academic-management",
    domain: "Academics",
    icon: GraduationCap,
    items: [
      ["Admissions", "/admin/admissions"],
      ["Students List", "/admin/students"],
      ["Families & Parents", "/admin/families"],
    ],
  },
  {
    number: "03",
    label: "Enquiry Manager",
    href: "/admin/enquiry-manager",
    domain: "Academics",
    icon: UserPlus,
    items: [["Enquiries & Follow-ups", "/admin/enquiries"]],
  },
  {
    number: "04",
    label: "Courses & Learning",
    href: "/admin/courses-learning",
    domain: "Academics",
    icon: BookOpen,
    items: [
      ["Course Management", "/admin/courses"],
      ["Study Material", "/admin/study-material"],
      ["LMS", "/admin/lms"],
      ["Homework", "/admin/homework"],
      ["Library", "/admin/library"],
    ],
  },
  {
    number: "05",
    label: "Batches & Classrooms",
    href: "/admin/batches-classrooms",
    domain: "Academics",
    icon: Layers,
    items: [
      ["Batch Management", "/admin/batches"],
      ["Classes", "/admin/classes"],
      ["Attendance", "/admin/attendance"],
      ["Timetable", "/admin/timetable"],
      ["Classrooms", "/admin/classrooms"],
      ["Batch-wise Fees", "/admin/batch-fees"],
    ],
  },
  {
    number: "06",
    label: "Examination & Results",
    href: "/admin/examination-results",
    domain: "Academics",
    icon: ClipboardCheck,
    items: [
      ["Manage Exams", "/admin/exams"],
      ["Online Exams", "/admin/online-exams"],
      ["Question Bank", "/admin/question-bank"],
      ["Results & Report Cards", "/admin/results"],
      ["Performance", "/admin/performance"],
    ],
  },
  {
    number: "07",
    label: "Finance & Accounting",
    href: "/admin/finance-accounting",
    domain: "Operations & Finance",
    icon: Wallet,
    items: [
      ["Tuition Fees", "/admin/tuition-fees"],
      ["Late Fine", "/admin/late-fine"],
      ["Fee Receipts", "/admin/receipts"],
      ["Refunds", "/admin/refunds"],
      ["Income & Expense", "/admin/income-expense"],
      ["Expense Management", "/admin/expenses"],
      ["Accounting", "/admin/accounting"],
    ],
  },
  {
    number: "08",
    label: "Staff & HR",
    href: "/admin/staff-hr",
    domain: "Operations & Finance",
    icon: Users,
    items: [
      ["Staff Manager", "/admin/staff"],
      ["Staff Attendance", "/admin/staff-attendance"],
      ["Leave Manager", "/admin/leave-manager"],
      ["Payroll", "/admin/payroll"],
    ],
  },
  {
    number: "09",
    label: "Schedule & Operations",
    href: "/admin/schedule-operations",
    domain: "Operations & Finance",
    icon: CalendarRange,
    items: [
      ["Calendar", "/admin/calendar"],
      ["CRM & Leads", "/admin/crm"],
      ["Institution & Website", "/admin/academy-profile"],
      ["Multi-Branch Management", "/admin/multi-branch"],
      ["Website Builder", "/admin/website-builder"],
    ],
  },
  {
    number: "10",
    label: "Resources & Assets",
    href: "/admin/resources-assets",
    domain: "Operations & Finance",
    icon: Package,
    items: [
      ["Inventory", "/admin/inventory"],
      ["Assets", "/admin/assets"],
    ],
  },
  {
    number: "11",
    label: "Communication",
    href: "/admin/communication",
    domain: "Engagement & System",
    icon: Megaphone,
    items: [
      ["Notice Board", "/admin/notice-board"],
      ["Notifications", "/admin/notifications"],
      ["Communications", "/admin/communications"],
      ["Events", "/admin/events"],
      ["Helpdesk & Support", "/admin/helpdesk"],
      ["Surveys & Feedback", "/admin/surveys"],
    ],
  },
  {
    number: "12",
    label: "Documents & Awards",
    href: "/admin/documents-achievements",
    domain: "Engagement & System",
    icon: Award,
    items: [
      ["ID Cards", "/admin/id-cards"],
      ["Certificates", "/admin/certificates"],
      ["Gallery & Achievements", "/admin/gallery"],
    ],
  },
  {
    number: "13",
    label: "Reports & Analytics",
    href: "/admin/reports",
    domain: "Engagement & System",
    icon: BarChart3,
    items: [],
  },
  {
    number: "14",
    label: "Advanced Tools",
    href: "/admin/advanced-tools",
    domain: "Engagement & System",
    icon: HardDrive,
    items: [["Automation", "/admin/automation"]],
  },
  {
    number: "15",
    label: "System Administration",
    href: "/admin/system-administration",
    domain: "Engagement & System",
    icon: Settings,
    items: [
      ["Profile", "/admin/system-administration/profile"],
      ["Settings", "/admin/system-administration/settings"],
    ],
  },
];

const DOMAINS: NavGroupItem["domain"][] = [
  "Overview",
  "Academics",
  "Operations & Finance",
  "Engagement & System",
];

const SIDEBAR_COLLAPSE_KEY = "sa-admin-sidebar-collapsed";

export default function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { isDark, toggleTheme } = useAdminTheme();
  const toast = useAdminToast();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [refreshingCount, setRefreshingCount] = useState(false);
  const [brandSettings, setBrandSettings] = useState<BrandSettings>({});

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Restore desktop sidebar collapse preference
  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1");
    } catch {
      // ignore
    }
  }, []);

  // Remember the current /admin route so preview reloads return right where you left off
  useEffect(() => {
    if (!pathname || !pathname.startsWith("/admin")) return;
    try {
      window.localStorage.setItem("studentflow:lastAdminPath", pathname);
      const secureFlag =
        window.location.protocol === "https:" ? "; SameSite=None; Secure" : "; SameSite=Lax";
      document.cookie = `sa_last_admin_path=${encodeURIComponent(pathname)}; path=/; max-age=2592000${secureFlag}`;
    } catch {
      // ignore
    }
  }, [pathname]);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Global Cmd/Ctrl + K command palette shortcut
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setNotificationsOpen(false);
        setProfileOpen(false);
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close popovers on outside click or Escape
  useEffect(() => {
    if (!notificationsOpen && !profileOpen) return;
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNotificationsOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [notificationsOpen, profileOpen]);

  // Existing Brand & Database Sync Logic (100% preserved)
  useEffect(() => {
    const syncBrand = () => {
      setBrandSettings(readBrandSettings());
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

    return () => {
      window.removeEventListener(BRAND_UPDATED_EVENT, syncBrand);
      window.removeEventListener("storage", syncBrand);
    };
  }, []);

  // Active page title & parent breadcrumb resolution (100% preserved)
  const { activeGroup, activeTitle } = useMemo(() => {
    const exactParent = NAV_GROUPS.find(
      (group) =>
        pathname === group.href ||
        (group.href !== "/admin" && pathname.startsWith(`${group.href}/`))
    );

    const exactChild = NAV_GROUPS.flatMap((group) =>
      group.items.map(([label, href]) => ({ group, label, href }))
    ).find(
      (entry) => pathname === entry.href || pathname.startsWith(`${entry.href}/`)
    );

    if (exactChild) {
      return {
        activeGroup: exactChild.group,
        activeTitle: exactChild.label,
      };
    }

    if (exactParent) {
      return {
        activeGroup: exactParent,
        activeTitle: exactParent.label,
      };
    }

    return {
      activeGroup: NAV_GROUPS[0],
      activeTitle: "Dashboard",
    };
  }, [pathname]);

  // Existing Supabase Notification Count Logic (100% preserved)
  const refreshNotificationCount = useCallback(async () => {
    const supabase = createClient();
    setRefreshingCount(true);

    try {
      const { data: sessionData, error: authError } =
        await supabase.auth.getSession();

      if (authError) throw authError;

      const currentUser = sessionData.session?.user;

      if (!currentUser) {
        setCount(0);
        return;
      }

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("institute_id")
        .eq("id", currentUser.id)
        .single();

      if (profileError) throw profileError;

      if (!profileData?.institute_id) {
        setCount(0);
        return;
      }

      const { count: total, error: countError } = await supabase
        .from("notifications")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("institute_id", profileData.institute_id);

      if (countError) throw countError;

      setCount(total ?? 0);
    } catch (error) {
      console.warn("Notification count is temporarily unavailable:", error);
      setCount(0);
    } finally {
      setRefreshingCount(false);
    }
  }, []);

  // Existing Realtime Notification Subscription Logic (100% preserved)
  useEffect(() => {
    let cancelled = false;
    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null =
      null;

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

        const { data: profileData, error: profileError } = await supabase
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
          const { count: total, error: countError } = await supabase
            .from("notifications")
            .select("id", {
              count: "exact",
              head: true,
            })
            .eq("institute_id", instituteId);

          if (countError) {
            console.error("Notification count query failed:", countError);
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
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (channel) {
        void createClient().removeChannel(channel);
      }
    };
  }, [refreshNotificationCount]);

  // Existing Global Student Search Handler (100% preserved)
  const handleStudentSearch = useCallback(
    (rawQuery: string) => {
      const query = rawQuery.trim();
      if (!query) return;
      router.push(`/admin/students?search=${encodeURIComponent(query)}`);
      setDrawerOpen(false);
    },
    [router]
  );

  // Existing Logout Handler (clears Supabase session, localStorage session, and auth cookies)
  const handleLogout = useCallback(async () => {
    setProfileOpen(false);
    setDrawerOpen(false);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.warn("Supabase signOut notice:", error.message);
      }
    } catch (err) {
      console.warn("Supabase signOut skipped:", err);
    }

    try {
      window.localStorage.removeItem("studentflow:session");
      window.localStorage.removeItem("studentflow:lastAdminPath");
      document.cookie = "auth_session=; path=/; max-age=0; SameSite=Lax";
      document.cookie = "auth_session=; path=/; max-age=0; SameSite=None; Secure";
      document.cookie = "sa_last_admin_path=; path=/; max-age=0; SameSite=Lax";
      document.cookie = "sa_last_admin_path=; path=/; max-age=0; SameSite=None; Secure";
    } catch {
      // ignore
    }

    toast.info("Signed out", "You have been signed out of the admin portal.");
    router.replace("/login");
  }, [router, toast]);

  // Command palette entries (all 15 primary modules + all child routes)
  const commandItems = useMemo<CommandNavEntry[]>(() => {
    const entries: CommandNavEntry[] = [];
    for (const group of NAV_GROUPS) {
      entries.push({
        id: `group-${group.href}`,
        label: group.label,
        section: group.domain,
        href: group.href,
        keywords: group.items.map(([l]) => l).join(" "),
        icon: group.icon,
      });
      for (const [childLabel, childHref] of group.items) {
        entries.push({
          id: `child-${childHref}`,
          label: childLabel,
          section: group.label,
          href: childHref,
          icon: group.icon,
        });
      }
    }
    return entries;
  }, []);

  const isGroupActive = useCallback(
    (group: NavGroupItem) => {
      if (group.href === "/admin") return pathname === "/admin";
      if (pathname === group.href || pathname.startsWith(`${group.href}/`)) {
        return true;
      }
      return group.items.some(
        ([, href]) => pathname === href || pathname.startsWith(`${href}/`)
      );
    },
    [pathname]
  );

  const instituteName = brandSettings.instituteName || "Study Arena";
  const principalName = brandSettings.principalName || "Administrator";
  const instituteInitial = instituteName.slice(0, 1).toUpperCase() || "S";

  const mobileTabs = useMemo(
    () => [
      {
        label: "Home",
        href: "/admin",
        icon: Home,
        active: pathname === "/admin",
      },
      {
        label: "Academic",
        href: "/admin/batches",
        icon: GraduationCap,
        active: [
          "/admin/academic-management",
          "/admin/enquiry-manager",
          "/admin/courses-learning",
          "/admin/batches-classrooms",
          "/admin/examination-results",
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
          (route) => pathname === route || pathname.startsWith(`${route}/`)
        ),
      },
      {
        label: "Finance",
        href: "/admin/tuition-fees",
        icon: Wallet,
        active: [
          "/admin/finance-accounting",
          "/admin/tuition-fees",
          "/admin/late-fine",
          "/admin/receipts",
          "/admin/refunds",
          "/admin/income-expense",
          "/admin/expenses",
          "/admin/accounting",
          "/admin/payroll",
        ].some(
          (route) => pathname === route || pathname.startsWith(`${route}/`)
        ),
      },
      {
        label: "Reports",
        href: "/admin/reports",
        icon: BarChart3,
        active:
          pathname === "/admin/reports" ||
          pathname.startsWith("/admin/reports/"),
      },
      {
        label: "Profile",
        href: "/admin/system-administration/profile",
        icon: UserRound,
        active: pathname.startsWith("/admin/system-administration"),
      },
    ],
    [pathname]
  );

  return (
    <div
      data-sa-ui="v2"
      className="sa-shell-root fixed inset-0 flex h-[100dvh] w-screen overflow-hidden bg-[var(--sa-canvas)] text-[var(--sa-text)]"
    >
      {/* ====================================================================
          DESKTOP COLLAPSIBLE SIDEBAR (FLUSH EDGE-TO-EDGE, ZERO OUTER MARGIN)
         ==================================================================== */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 64 : 248 }}
        transition={{ duration: 0.2, ease: SA_EASE }}
        className="sa-no-print hidden h-full shrink-0 flex-col border-r border-[var(--sa-border)] bg-[var(--sa-surface)] lg:flex"
      >
        {/* Brand Row (Flush 52px height aligned seamlessly with Top Header) */}
        <div
          className={`flex h-[52px] shrink-0 items-center border-b border-[var(--sa-border)] ${
            collapsed ? "justify-center px-2" : "justify-between gap-2 px-3.5"
          }`}
        >
          <Link
            href="/admin"
            className="flex min-w-0 items-center gap-2.5 no-underline"
            title={instituteName}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--sa-accent)] text-[13px] font-bold text-white shadow-[var(--sa-shadow-sm)]">
              {brandSettings.logoDataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={brandSettings.logoDataUrl}
                  alt="Institute logo"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{instituteInitial}</span>
              )}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-[13.5px] font-semibold leading-tight tracking-[-0.015em] text-[var(--sa-text)]">
                  {instituteName}
                </div>
                <div className="truncate text-[11px] leading-tight text-[var(--sa-text-muted)]">
                  {principalName}
                </div>
              </div>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Grouped Sidebar Navigation */}
        <nav
          aria-label="Admin workspaces"
          className="sa-scroll flex-1 overflow-y-auto overflow-x-hidden py-2"
        >
          {DOMAINS.map((domain, domainIdx) => {
            const domainItems = NAV_GROUPS.filter((g) => g.domain === domain);
            return (
              <div
                key={domain}
                className={domainIdx > 0 ? "mt-3" : ""}
              >
                {!collapsed ? (
                  <div className="px-3.5 pb-1 pt-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--sa-text-muted)]">
                    {domain}
                  </div>
                ) : (
                  domainIdx > 0 && (
                    <div className="mx-3 my-2 h-px bg-[var(--sa-border)]" />
                  )
                )}

                <div className="space-y-0.5 px-2">
                  {domainItems.map((group) => {
                    const active = isGroupActive(group);
                    const Icon = group.icon;
                    return (
                      <Link
                        key={group.href}
                        href={group.href}
                        aria-current={active ? "page" : undefined}
                        title={group.label}
                        className={`group relative flex min-h-[34px] items-center rounded-lg no-underline transition-colors ${
                          collapsed
                            ? "justify-center px-0"
                            : "gap-2.5 px-2.5"
                        } ${
                          active
                            ? "text-[var(--sa-accent)]"
                            : "text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="sa-sidebar-active"
                            transition={SA_SPRING}
                            className="absolute inset-0 rounded-lg bg-[var(--sa-accent-soft)]"
                          />
                        )}
                        {active && !collapsed && (
                          <motion.span
                            layoutId="sa-sidebar-bar"
                            transition={SA_SPRING}
                            className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[var(--sa-accent)]"
                          />
                        )}
                        <Icon
                          className={`relative z-10 h-[17px] w-[17px] shrink-0 transition-transform duration-150 group-active:scale-95 ${
                            active
                              ? "text-[var(--sa-accent)]"
                              : "text-[var(--sa-text-muted)] group-hover:text-[var(--sa-text)]"
                          }`}
                        />
                        {!collapsed && (
                          <span className="relative z-10 truncate text-[13px] font-medium">
                            {group.label}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Sidebar Footer (Expand button when collapsed / Quick Profile + Sign Out when expanded) */}
        <div className="shrink-0 border-t border-[var(--sa-border)] p-2">
          {collapsed ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="flex h-9 w-full items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex items-center justify-between gap-1">
              <Link
                href="/admin/system-administration/settings"
                className="flex min-h-[34px] flex-1 items-center gap-2 rounded-lg px-2.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)] no-underline transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[var(--sa-text-muted)]" />
                <span className="truncate">Settings</span>
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </motion.aside>

      {/* ====================================================================
          MOBILE SPRING SLIDE-OVER APP DRAWER (< 1024px)
         ==================================================================== */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="sa-no-print fixed inset-0 z-[75] flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 backdrop-blur-[2px]"
              style={{ backgroundColor: "var(--sa-backdrop)" }}
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={SA_SPRING_SHEET}
              className="relative z-10 flex h-full w-[292px] max-w-[85vw] flex-col border-r border-[var(--sa-border)] bg-[var(--sa-surface-elevated)] shadow-[var(--sa-shadow-lg)]"
            >
              {/* Drawer Brand Header */}
              <div className="flex h-[56px] shrink-0 items-center justify-between gap-2 border-b border-[var(--sa-border)] px-4">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--sa-accent)] text-[13px] font-bold text-white">
                    {brandSettings.logoDataUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={brandSettings.logoDataUrl}
                        alt="Institute logo"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>{instituteInitial}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-semibold text-[var(--sa-text)]">
                      {instituteName}
                    </div>
                    <div className="truncate text-[11.5px] text-[var(--sa-text-muted)]">
                      {principalName}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation drawer"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Drawer Navigation Items */}
              <nav className="sa-scroll flex-1 overflow-y-auto px-2.5 py-3">
                {DOMAINS.map((domain, idx) => {
                  const domainItems = NAV_GROUPS.filter(
                    (g) => g.domain === domain
                  );
                  return (
                    <div key={domain} className={idx > 0 ? "mt-4" : ""}>
                      <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--sa-text-muted)]">
                        {domain}
                      </div>
                      <div className="space-y-0.5">
                        {domainItems.map((group) => {
                          const active = isGroupActive(group);
                          const Icon = group.icon;
                          return (
                            <Link
                              key={group.href}
                              href={group.href}
                              onClick={() => setDrawerOpen(false)}
                              aria-current={active ? "page" : undefined}
                              className={`flex min-h-[44px] items-center justify-between gap-2.5 rounded-xl px-3 text-[14px] font-medium no-underline transition-colors active:scale-[0.985] ${
                                active
                                  ? "bg-[var(--sa-accent-soft)] text-[var(--sa-accent)]"
                                  : "text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-3">
                                <Icon className="h-[18px] w-[18px] shrink-0" />
                                <span className="truncate">{group.label}</span>
                              </span>
                              {active && (
                                <ChevronRight className="h-4 w-4 shrink-0 opacity-75" />
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </nav>

              {/* Drawer Footer (Theme + Logout) */}
              <div className="sa-pb-safe shrink-0 space-y-1.5 border-t border-[var(--sa-border)] p-3">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3.5 text-[13.5px] font-medium text-[var(--sa-text)] active:scale-[0.985]"
                >
                  <span className="flex items-center gap-2.5">
                    {isDark ? (
                      <Sun className="h-4 w-4 text-[var(--sa-warning)]" />
                    ) : (
                      <Moon className="h-4 w-4 text-[var(--sa-accent)]" />
                    )}
                    <span>{isDark ? "Light Mode" : "Dark Mode"}</span>
                  </span>
                  <span className="text-[11.5px] text-[var(--sa-text-muted)]">
                    Switch
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border-0 bg-[var(--sa-danger-soft)] px-3.5 text-[13.5px] font-semibold text-[var(--sa-danger)] active:scale-[0.985]"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  <span>Sign Out</span>
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* ====================================================================
          RIGHT COLUMN: FLUSH 52PX TOP BAR + FULL-SCREEN CONTENT PANE
         ==================================================================== */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Flush 52px Top Header */}
        <header className="sa-no-print z-30 flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-[var(--sa-border)] bg-[var(--sa-surface)]/95 px-2.5 backdrop-blur-md md:px-4">
          {/* Left: Mobile Drawer Trigger + Breadcrumb / Title */}
          <div className="flex min-w-0 items-center gap-1.5 md:gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text)] transition-colors hover:bg-[var(--sa-surface-hover)] active:scale-95 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex min-w-0 items-center gap-1.5 text-[13.5px]">
              {pathname !== "/admin" && (
                <>
                  <Link
                    href="/admin"
                    className="hidden shrink-0 font-medium text-[var(--sa-text-muted)] no-underline transition-colors hover:text-[var(--sa-text)] md:inline"
                  >
                    Dashboard
                  </Link>
                  <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[var(--sa-text-muted)] md:inline" />
                </>
              )}
              {pathname !== "/admin" &&
                activeGroup.label !== activeTitle && (
                  <>
                    <Link
                      href={activeGroup.href}
                      className="hidden shrink-0 font-medium text-[var(--sa-text-muted)] no-underline transition-colors hover:text-[var(--sa-text)] xl:inline"
                    >
                      {activeGroup.label}
                    </Link>
                    <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[var(--sa-text-muted)] xl:inline" />
                  </>
                )}
              <span className="truncate text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--sa-text)] md:text-[13.5px]">
                {activeTitle}
              </span>
            </div>
          </div>

          {/* Right: Bulk Import · Command Palette Search · Theme · Notifications · Profile */}
          <div className="flex shrink-0 items-center gap-1 md:gap-1.5">
            <BulkImportCenter />

            {/* Command Palette Trigger (Desktop Pill Bar / Mobile 44px Icon) */}
            <button
              type="button"
              onClick={() => {
                setNotificationsOpen(false);
                setProfileOpen(false);
                setPaletteOpen(true);
              }}
              aria-label="Search modules or students"
              className="flex h-11 w-11 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)] active:scale-95 md:h-[34px] md:w-auto md:gap-2.5 md:border md:border-[var(--sa-border)] md:bg-[var(--sa-surface-subtle)] md:px-3"
            >
              <Search className="h-[18px] w-[18px] shrink-0 text-[var(--sa-text-muted)] md:h-3.5 md:w-3.5" />
              <span className="hidden text-[12.5px] text-[var(--sa-text-muted)] md:inline">
                Search workspaces or students...
              </span>
              <kbd className="sa-num hidden rounded border border-[var(--sa-border)] bg-[var(--sa-surface)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--sa-text-muted)] lg:inline">
                ⌘K
              </kbd>
            </button>

            {/* Animated Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              aria-pressed={isDark}
              className="flex h-11 w-11 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)] active:scale-95 md:h-[34px] md:w-[34px]"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={isDark ? "sun" : "moon"}
                  initial={{ opacity: 0, rotate: -30, scale: 0.85 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 30, scale: 0.85 }}
                  transition={{ duration: 0.14, ease: SA_EASE }}
                  className="flex items-center justify-center"
                >
                  {isDark ? (
                    <Sun className="h-[18px] w-[18px] text-[var(--sa-warning)]" />
                  ) : (
                    <Moon className="h-[18px] w-[18px]" />
                  )}
                </motion.span>
              </AnimatePresence>
            </button>

            {/* Notifications Bell & Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                aria-label={`Notifications: ${count} total`}
                aria-expanded={notificationsOpen}
                aria-haspopup="true"
                className="relative flex h-11 w-11 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)] active:scale-95 md:h-[34px] md:w-[34px]"
              >
                <Bell className="h-[18px] w-[18px]" />
                {count > 0 && (
                  <span className="sa-num absolute right-1.5 top-1.5 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-[var(--sa-danger)] px-1 text-[10px] font-semibold leading-none text-white md:right-0.5 md:top-0.5">
                    {count > 99 ? "99+" : count}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notificationsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.15, ease: SA_EASE }}
                    className="absolute right-0 top-[calc(100%+6px)] z-50 w-[268px] overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-elevated)] p-3 shadow-[var(--sa-shadow-md)]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-semibold text-[var(--sa-text)]">
                        Notifications
                      </span>
                      <span className="sa-num text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                        {count} total
                      </span>
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--sa-text-secondary)]">
                      {count === 0
                        ? "No notifications found for your institute."
                        : `${count} notification${
                            count === 1 ? "" : "s"
                          } available in your institute feed.`}
                    </p>
                    <div className="mt-3 flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setNotificationsOpen(false);
                          router.push("/admin/notifications");
                        }}
                        className="sa-btn-primary flex min-h-[36px] w-full items-center justify-center rounded-lg border-0 bg-[var(--sa-accent)] px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-[var(--sa-accent-hover)]"
                      >
                        Open notifications
                      </button>
                      <button
                        type="button"
                        onClick={() => void refreshNotificationCount()}
                        className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3 text-[12.5px] font-medium text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${
                            refreshingCount ? "animate-spin" : ""
                          }`}
                        />
                        <span>Refresh count</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Profile Dropdown (Desktop / Tablet) */}
            <div ref={profileRef} className="relative hidden md:block">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotificationsOpen(false);
                }}
                className="flex h-[34px] items-center gap-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface)] pl-1.5 pr-2.5 text-left transition-colors hover:bg-[var(--sa-surface-hover)] active:scale-[0.98]"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--sa-accent-soft)] text-[11.5px] font-bold text-[var(--sa-accent)]">
                  A
                </span>
                <span className="hidden max-w-[96px] truncate text-[12.5px] font-medium text-[var(--sa-text)] xl:inline">
                  Admin
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[var(--sa-text-muted)] transition-transform duration-150 ${
                    profileOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.15, ease: SA_EASE }}
                    className="absolute right-0 top-[calc(100%+6px)] z-50 w-[212px] overflow-hidden rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-elevated)] p-1.5 shadow-[var(--sa-shadow-md)]"
                  >
                    <div className="border-b border-[var(--sa-border)] px-2.5 py-2">
                      <div className="truncate text-[12.5px] font-semibold text-[var(--sa-text)]">
                        {instituteName}
                      </div>
                      <div className="truncate text-[11.5px] text-[var(--sa-text-muted)]">
                        {principalName}
                      </div>
                    </div>
                    <div className="pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileOpen(false);
                          router.push("/admin/system-administration/profile");
                        }}
                        className="flex min-h-[34px] w-full items-center gap-2 rounded-lg border-0 bg-transparent px-2.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                      >
                        <UserRound className="h-3.5 w-3.5" />
                        <span>My Profile</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileOpen(false);
                          router.push("/admin/system-administration/settings");
                        }}
                        className="flex min-h-[34px] w-full items-center gap-2 rounded-lg border-0 bg-transparent px-2.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>Settings</span>
                      </button>
                      <div className="my-1 h-px bg-[var(--sa-border)]" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => void handleLogout()}
                        className="flex min-h-[34px] w-full items-center gap-2 rounded-lg border-0 bg-transparent px-2.5 text-[12.5px] font-medium text-[var(--sa-danger)] transition-colors hover:bg-[var(--sa-danger-soft)]"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Full-Screen Edge-to-Edge Scrollable Main Content Viewport (Zero Outer Padding on PC) */}
        <main className="sa-shell-main sa-scroll relative flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden bg-[var(--sa-canvas)] pb-[calc(62px+env(safe-area-inset-bottom,0px))] md:pb-0">
          {children}
        </main>
      </div>

      {/* ====================================================================
          MOBILE FIXED 5-TAB BOTTOM NAVIGATION (<= 15% AGGREGATE STICKY CAP)
         ==================================================================== */}
      <nav
        aria-label="Primary mobile navigation"
        className="sa-no-print sa-pb-safe fixed inset-x-0 bottom-0 z-40 grid h-[60px] grid-cols-5 border-t border-[var(--sa-border)] bg-[var(--sa-surface)]/95 backdrop-blur-md md:hidden"
      >
        {mobileTabs.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              onClick={() => {
                setDrawerOpen(false);
                setNotificationsOpen(false);
                setProfileOpen(false);
              }}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 no-underline transition-colors duration-150 active:scale-95 ${
                item.active
                  ? "text-[var(--sa-accent)]"
                  : "text-[var(--sa-text-muted)]"
              }`}
            >
              {item.active && (
                <motion.span
                  layoutId="sa-mobile-bottom-active"
                  transition={SA_SPRING}
                  className="absolute inset-x-3 top-0 h-[2.5px] rounded-b-full bg-[var(--sa-accent)]"
                />
              )}
              <span className="relative flex h-7 w-12 items-center justify-center">
                {item.active && (
                  <motion.span
                    layoutId="sa-mobile-bottom-pill"
                    transition={SA_SPRING}
                    className="absolute inset-0 rounded-full bg-[var(--sa-accent-soft)]"
                  />
                )}
                <Icon className="relative z-10 h-[19px] w-[19px]" />
              </span>
              <span className="text-[10.5px] font-medium leading-none tracking-[-0.01em]">
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Global Command Palette (Cmd/Ctrl + K) */}
      <AdminCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        items={commandItems}
        onNavigate={(href) => router.push(href)}
        onSearchStudents={handleStudentSearch}
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />
    </div>
  );
}
