export const MODULES = [
  { key: "dashboard", label: "Dashboard" },

  { key: "admissions", label: "Admissions" },
  { key: "students", label: "Students" },
  { key: "families", label: "Families / Parents" },
  { key: "enquiries", label: "Enquiry Manager" },

  { key: "courses", label: "Course Management" },
  { key: "study-material", label: "Study Material" },
  { key: "lms", label: "LMS" },
  { key: "homework", label: "Homework" },
  { key: "library", label: "Library" },

  { key: "batches", label: "Batch Management" },
  { key: "classes", label: "Classes" },
  { key: "attendance", label: "Attendance" },
  { key: "timetable", label: "Timetable" },
  { key: "classrooms", label: "Classrooms" },

  { key: "exams", label: "Manage Exams" },
  { key: "online-exams", label: "Online Exams" },
  { key: "question-bank", label: "Question Bank" },
  { key: "results", label: "Results & Report Cards" },
  { key: "performance", label: "Performance" },

  { key: "tuition-fees", label: "Tuition Fees & Batch Fees" },
  { key: "late-fine", label: "Late Fine" },
  { key: "receipts", label: "Fee Receipts" },
  { key: "refunds", label: "Refunds" },
  { key: "income-expense", label: "Income / Expense" },
  { key: "expenses", label: "Expense Management" },
  { key: "accounting", label: "Accounting" },

  { key: "staff", label: "Staff Manager" },
  { key: "staff-attendance", label: "Staff Attendance" },
  { key: "leave-manager", label: "Leave Manager" },
  { key: "payroll", label: "Payroll" },

  { key: "inventory", label: "Inventory" },
  { key: "assets", label: "Assets" },

  { key: "id-cards", label: "ID Cards" },
  { key: "certificates", label: "Certificates" },
  { key: "gallery", label: "Gallery & Achievements" },

  { key: "notice-board", label: "Notice Board" },
  { key: "notifications", label: "Notifications" },
  { key: "communications", label: "Communications" },
  { key: "events", label: "Events" },
  { key: "helpdesk", label: "Helpdesk & Support" },
  { key: "surveys", label: "Surveys & Feedback" },

  { key: "calendar", label: "Calendar" },
  { key: "crm", label: "CRM & Leads" },
  { key: "academy-profile", label: "Institution & Academy Profile" },
  { key: "multi-branch", label: "Multi-Branch Management" },
  { key: "website-builder", label: "Website Builder" },

  { key: "automation", label: "Automation" },
  { key: "reports", label: "Reports" },

  { key: "users", label: "Users" },
  { key: "roles-permissions", label: "Roles & Permissions" },
  { key: "settings", label: "Settings" },
  { key: "audit-logs", label: "Audit Logs" },
] as const;

export type ModuleKey = (typeof MODULES)[number]["key"];

export type PermissionAction = "view" | "add" | "edit" | "delete";
