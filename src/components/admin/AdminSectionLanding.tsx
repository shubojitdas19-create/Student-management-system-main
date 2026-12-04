import Link from "next/link";
import { DEFAULT_INSTITUTE_NAME } from "@/lib/brand-settings";
import styles from "./admin-section-landing.module.css";

type ModuleLink = {
  title: string;
  description: string;
  href: string;
  icon: string;
};

const sections = {
  academic: {
    number: "02",
    title: "Academic Management",
    eyebrow: "STUDENT LIFECYCLE",
    description: "Manage admissions, student records and family relationships from one academic workspace.",
    modules: [
      { title: "Admissions", description: "Review applications, manage admission records and continue the enrolment workflow.", href: "/admin/admissions", icon: "＋" },
      { title: "Students List", description: "Open student profiles, academic details, batch assignments and student records.", href: "/admin/students", icon: "♙" },
      { title: "Families & Parents", description: "Manage parent and guardian details and linked student relationships.", href: "/admin/families", icon: "⌂" }
    ]
  },
  enquiry: {
    number: "03",
    title: "Enquiry Manager",
    eyebrow: "LEAD INTAKE & FOLLOW-UP",
    description: "Centralize admission enquiries, contact history and follow-up activity.",
    modules: [
      { title: "Enquiries & Follow-ups", description: "Review enquiries, update their status and manage the existing enquiry workflow.", href: "/admin/enquiries", icon: "?" }
    ]
  },
  courses: {
    number: "04",
    title: "Courses & Learning Management",
    eyebrow: "ACADEMIC CONTENT",
    description: "Organize courses, learning resources, lessons, homework and library operations.",
    modules: [
      { title: "Course Management", description: "Manage course information, categories, syllabus and course records.", href: "/admin/courses", icon: "▤" },
      { title: "Study Material", description: "Manage learning resources and uploaded study material.", href: "/admin/study-material", icon: "▥" },
      { title: "LMS", description: "Open the learning management workspace.", href: "/admin/lms", icon: "◫" },
      { title: "Homework", description: "Manage homework tasks and related student work.", href: "/admin/homework", icon: "✎" },
      { title: "Library", description: "Manage library books and borrowing records.", href: "/admin/library", icon: "▧" }
    ]
  },
  batches: {
    number: "05",
    title: "Batches & Classroom Management",
    eyebrow: "CLASS OPERATIONS",
    description: "Coordinate batches, classes, attendance, timetables, classrooms and batch fee setup.",
    modules: [
      { title: "Batch Management", description: "Create and manage batches, teachers, schedules and capacity.", href: "/admin/batches", icon: "▦" },
      { title: "Classes", description: "Manage scheduled classes and their academic assignments.", href: "/admin/classes", icon: "▣" },
      { title: "Attendance", description: "Record and review student attendance.", href: "/admin/attendance", icon: "✓" },
      { title: "Timetable", description: "Review class schedules and timetable records.", href: "/admin/timetable", icon: "◷" },
      { title: "Classrooms", description: "Manage classroom details and availability.", href: "/admin/classrooms", icon: "▤" },
      { title: "Batch-wise Fees", description: "Open the shared tuition-fee workspace for batch fee setup and student dues.", href: "/admin/batch-fees", icon: "₹" }
    ]
  },
  exams: {
    number: "06",
    title: "Examination & Results",
    eyebrow: "ASSESSMENT WORKSPACE",
    description: "Manage examinations, online assessments, question banks, results and student performance.",
    modules: [
      { title: "Manage Exams", description: "Create and manage examination records and schedules.", href: "/admin/exams", icon: "▣" },
      { title: "Online Exams", description: "Open online examination management.", href: "/admin/online-exams", icon: "◫" },
      { title: "Question Bank", description: "Manage questions and assessment content.", href: "/admin/question-bank", icon: "☷" },
      { title: "Results & Report Cards", description: "Review student results and report-card records.", href: "/admin/results", icon: "★" },
      { title: "Performance", description: "Review student academic performance.", href: "/admin/performance", icon: "↗" }
    ]
  },
  finance: {
    number: "07",
    title: "Finance & Accounting",
    eyebrow: "FINANCIAL OPERATIONS",
    description: "Manage fees, receipts, refunds, income, expenses and accounting records.",
    modules: [
      { title: "Tuition Fees", description: "Manage student fees, payment status and outstanding balances.", href: "/admin/tuition-fees", icon: "₹" },
      { title: "Late Fine", description: "Review late fine records and fee-related penalties.", href: "/admin/late-fine", icon: "◷" },
      { title: "Fee Receipts", description: "Open fee receipt records.", href: "/admin/receipts", icon: "▤" },
      { title: "Refunds", description: "Manage fee refund requests and records.", href: "/admin/refunds", icon: "↩" },
      { title: "Income / Expense", description: "Review recorded income and expense transactions.", href: "/admin/income-expense", icon: "↔" },
      { title: "Expense Management", description: "Manage expense records and categories.", href: "/admin/expenses", icon: "↘" },
      { title: "Accounting", description: "Open the accounting and financial ledger workspace.", href: "/admin/accounting", icon: "▥" }
    ]
  },
  staff: {
    number: "08",
    title: "Staff & HR Management",
    eyebrow: "PEOPLE OPERATIONS",
    description: "Manage staff profiles, attendance, leave and payroll workflows.",
    modules: [
      { title: "Staff Manager", description: "Manage staff profiles and employment information.", href: "/admin/staff", icon: "♟" },
      { title: "Staff Attendance", description: "Record and review staff attendance.", href: "/admin/staff-attendance", icon: "◷" },
      { title: "Leave Manager", description: "Review leave requests and leave records.", href: "/admin/leave-manager", icon: "◴" },
      { title: "Payroll", description: "Open payroll and salary management.", href: "/admin/payroll", icon: "₹" }
    ]
  },
  resources: {
    number: "09",
    title: "Resources & Assets",
    eyebrow: "INSTITUTE RESOURCES",
    description: "Track consumable inventory, equipment and institutional assets.",
    modules: [
      { title: "Inventory", description: "Manage stock items, quantities and inventory records.", href: "/admin/inventory", icon: "▣" },
      { title: "Assets", description: "Manage institutional assets and their assignment details.", href: "/admin/assets", icon: "◇" }
    ]
  },
  documents: {
    number: "10",
    title: "Documents & Achievements",
    eyebrow: "IDENTITY & RECOGNITION",
    description: "Manage student and staff identity cards, certificates, galleries and achievements.",
    modules: [
      { title: "ID Cards", description: "Open ID card creation and management.", href: "/admin/id-cards", icon: "▣" },
      { title: "Certificates", description: "Manage certificate templates and certificate records.", href: "/admin/certificates", icon: "▤" },
      { title: "Gallery & Achievements", description: "Manage institute galleries and achievement records.", href: "/admin/gallery", icon: "▧" }
    ]
  },
  communication: {
    number: "11",
    title: "Communication",
    eyebrow: "INSTITUTE ENGAGEMENT",
    description: "Coordinate notices, notifications, communications, events, support and feedback.",
    modules: [
      { title: "Notice Board", description: "Create and manage institutional notices.", href: "/admin/notice-board", icon: "▤" },
      { title: "Notifications", description: "Review notification records and delivery status.", href: "/admin/notifications", icon: "◉" },
      { title: "Communications", description: "Manage communication records.", href: "/admin/communications", icon: "✉" },
      { title: "Events", description: "Manage institute events and participant information.", href: "/admin/events", icon: "□" },
      { title: "Helpdesk & Support", description: "Open support tickets and resolution management.", href: "/admin/helpdesk", icon: "◌" },
      { title: "Surveys & Feedback", description: "Manage surveys and feedback responses.", href: "/admin/surveys", icon: "☷" }
    ]
  },
  operations: {
    number: "12",
    title: "Schedule & Operations",
    eyebrow: "INSTITUTION CONTROL",
    description: "Coordinate academic calendars, leads, institution details, branches and public website content.",
    modules: [
      { title: "Calendar", description: "Review institute events and calendar entries.", href: "/admin/calendar", icon: "□" },
      { title: "CRM & Leads", description: "Manage leads and follow-up records.", href: "/admin/crm", icon: "◎" },
      { title: "Institution & Website", description: "Manage academy identity and institution information.", href: "/admin/academy-profile", icon: "◉" },
      { title: "Multi-Branch Management", description: "Open branch management and branch information.", href: "/admin/multi-branch", icon: "⌘" },
      { title: "Website Builder", description: "Manage website pages and content publishing.", href: "/admin/website-builder", icon: "▧" }
    ]
  },
  advanced: {
    number: "13",
    title: "Advanced Tools",
    eyebrow: "WORKFLOW AUTOMATION",
    description: "Access advanced workflow tools and automation management.",
    modules: [
      { title: "Automation", description: "Open automation rules and execution management.", href: "/admin/automation", icon: "⚡" }
    ]
  },
  system: {
    number: "15",
    title: "System Administration",
    eyebrow: "ACCESS & CONFIGURATION",
    description: "Control administrator accounts, role permissions, system settings and audit history.",
    modules: [
      { title: "Users", description: "Manage system user accounts.", href: "/admin/users", icon: "◎" },
      { title: "Roles & Permissions", description: "Configure roles and module permissions.", href: "/admin/roles-permissions", icon: "◇" },
      { title: "Settings", description: "Manage application and institution settings.", href: "/admin/settings", icon: "⚙" },
      { title: "Audit Logs", description: "Review recorded administrative activity.", href: "/admin/audit-logs", icon: "⌁" }
    ]
  }
} satisfies Record<string, { number: string; title: string; eyebrow: string; description: string; modules: ModuleLink[] }>;

type SectionKey = keyof typeof sections;

export default function AdminSectionLanding({ section }: { section: SectionKey }) {
  const data = sections[section];
  return (
    <main className={styles.page}>
      <div className={styles.breadcrumb}>{DEFAULT_INSTITUTE_NAME.toUpperCase()} <span>/</span> ADMIN <span>/</span> {data.title.toUpperCase()}</div>
      <header className={styles.header}>
        <div>
          <div className={styles.eyebrow}>{data.eyebrow} <span>SECTION {data.number}</span></div>
          <h1>{data.title}</h1>
          <p>{data.description}</p>
        </div>
        <div className={styles.count}><strong>{String(data.modules.length).padStart(2, "0")}</strong><span>SUBMODULES</span></div>
      </header>
      <section className={styles.sectionHead}>
        <div><span>WORKSPACE</span><h2>Choose a management area</h2></div>
        <p>Open a module to continue working with its existing records and workflows.</p>
      </section>
      <div className={styles.grid}>
        {data.modules.map((module, index) => (
          <Link href={module.href} className={styles.card} key={module.href}>
            <div className={styles.cardTop}>
              <span className={styles.icon}>{module.icon}</span>
              <span className={styles.index}>{String(index + 1).padStart(2, "0")}</span>
            </div>
            <h3>{module.title}</h3>
            <p>{module.description}</p>
            <span className={styles.open}>Open module <b>↗</b></span>
          </Link>
        ))}
      </div>
    </main>
  );
}
