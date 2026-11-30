
"use client";

import { useMemo, useRef, useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import * as XLSX from "xlsx";
import { usePathname } from "next/navigation";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Info,
  RotateCcw,
  Upload,
  UploadCloud,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ActionButton, AdaptiveSheet } from "@/components/admin/ui/AdminPrimitives";
import { useAdminToast } from "@/components/admin/ui/AdminFeedback";

type Column = {
  key: string;
  aliases?: string[];
  required?: boolean;
  type?: "number" | "date" | "boolean";
};

type ImportConfig = {
  label: string;
  table: string;
  columns: Column[];
  unique?: string[];
  createdBy?: boolean;
};

type ImportRow = Record<string, unknown>;

const C = (
  key: string,
  aliases: string[] = [],
  required = false,
  type?: Column["type"]
): Column => ({ key, aliases, required, type });

const CONFIGS: Record<string, ImportConfig> = {
  "/admin/students": {
    label: "Students",
    table: "students",
    unique: ["admission_number"],
    columns: [
      C("admission_number", ["admission no", "admission number", "student id", "roll no"], true),
      C("first_name", ["first name", "firstname", "student name", "name"], true),
      C("middle_name", ["middle name"]),
      C("last_name", ["last name", "surname"]),
      C("phone", ["mobile", "mobile number", "contact"]),
      C("email", ["email address"]),
      C("gender"),
      C("date_of_birth", ["dob", "birth date"], false, "date"),
      C("address"),
      C("status"),
      C("batch_id", ["batch id", "batch name", "batch", "class", "class name"]),
      C("family_id", ["family id", "guardian id"]),
    ],
  },

  "/admin/staff": {
    label: "Staff",
    table: "staff",
    unique: ["employee_id"],
    columns: [
      C("employee_id", ["employee id", "employee no", "staff id"]),
      C("first_name", ["first name", "firstname", "staff name", "name"], true),
      C("last_name", ["last name", "surname"]),
      C("designation", ["role", "position"]),
      C("department"),
      C("phone", ["mobile", "mobile number"]),
      C("email", ["email address"]),
      C("joining_date", ["joining date", "date of joining"], false, "date"),
      C("salary", ["basic salary"], false, "number"),
      C("address"),
      C("status"),
    ],
  },

  "/admin/batches": {
    label: "Batches / Classes",
    table: "batches",
    unique: ["name"],
    columns: [
      C("name", ["batch name", "class", "class name"], true),
      C("description"),
      C("course_name", ["course", "course name"]),
      C("subject"),
      C("teacher_id", ["teacher id"]),
      C("room", ["room no"]),
      C("start_date", ["start date"], false, "date"),
      C("end_date", ["end date"], false, "date"),
      C("start_time", ["start time"]),
      C("end_time", ["end time"]),
      C("capacity", [], false, "number"),
      C("status"),
    ],
  },

  "/admin/families": {
    label: "Families / Parents",
    table: "families",
    unique: ["phone"],
    columns: [
      C("father_name", ["father name"]),
      C("mother_name", ["mother name"]),
      C("guardian_name", ["guardian", "guardian name", "parent name", "name"]),
      C("phone", ["mobile", "mobile number", "contact"]),
      C("alternate_phone", ["alternate phone", "secondary phone"]),
      C("email", ["email address"]),
      C("address"),
      C("city"),
      C("state"),
      C("pincode", ["pin code", "postal code"]),
    ],
  },

  "/admin/attendance": {
    label: "Student Attendance",
    table: "attendance",
    unique: ["student_id", "attendance_date"],
    createdBy: true,
    columns: [
      C("student_id", ["student id", "admission number", "student", "student name"], true),
      C("batch_id", ["batch id", "batch name", "batch", "class", "class name"]),
      C("attendance_date", ["date", "attendance date"], true, "date"),
      C("status", ["attendance status"], true),
      C("remarks", ["note", "notes"]),
    ],
  },

  "/admin/tuition-fees": {
    label: "Tuition Fees & Payments",
    table: "tuition_fees",
    columns: [
      C("student_id", ["student id", "admission number", "student", "student name"], true),
      C("fee_name", ["fee", "fee name", "description"]),
      C("batch_id", ["batch id", "batch name", "batch", "class", "class name"]),
      C("amount", ["fee amount", "total amount"], true, "number"),
      C("discount", [], false, "number"),
      C("paid_amount", ["paid", "paid amount", "amount paid"], false, "number"),
      C("due_date", ["due date"], false, "date"),
      C("status", ["payment status"]),
      C("academic_year", ["academic year", "session"]),
    ],
  },

  "/admin/exams": {
    label: "Exams & Marks",
    table: "exams",
    unique: ["name", "exam_date"],
    columns: [
      C("name", ["exam name", "title"], true),
      C("class_name", ["class", "batch", "course"]),
      C("exam_date", ["date", "exam date"], false, "date"),
      C("status"),
      C("max_marks", ["maximum marks", "total marks"], false, "number"),
    ],
  },

  "/admin/enquiries": {
    label: "Enquiries",
    table: "enquiries",
    columns: [
      C("name", ["prospect name", "student name"], true),
      C("phone", ["mobile", "mobile number", "contact"]),
      C("course", ["class", "batch", "course name"], true),
      C("enquiry_date", ["date", "enquiry date"], false, "date"),
      C("status"),
      C("source"),
      C("notes", ["remarks", "description"]),
    ],
  },

  "/admin/income-expense": {
    label: "Income / Expenses",
    table: "income",
    columns: [
      C("type", ["transaction type", "income or expense"], true),
      C("title", ["name", "particulars", "description"], true),
      C("category"),
      C("amount", ["value"], true, "number"),
      C("income_date", ["date", "transaction date"], false, "date"),
      C("payment_method", ["method", "payment method"]),
      C("reference_number", ["reference", "reference no"]),
      C("description", ["note", "notes"]),
    ],
  },

  "/admin/study-material": {
    label: "Study Material",
    table: "study_material",
    columns: [
      C("title", ["material title", "name"], true),
      C("description", ["details"]),
      C("subject"),
      C("material_type", ["type", "file type"]),
      C("file_url", ["url", "resource url", "link"], true),
    ],
  },

  "/admin/staff-attendance": {
    label: "Staff Attendance",
    table: "staff_attendance",
    unique: ["staff_id", "attendance_date"],
    createdBy: true,
    columns: [
      C("staff_id", ["staff id", "employee id", "staff", "staff name", "teacher", "teacher name"], true),
      C("attendance_date", ["date", "attendance date"], true, "date"),
      C("status", ["attendance status"], true),
      C("remarks", ["notes", "note"]),
    ],
  },

  "/admin/homework": {
    label: "Homework",
    table: "homework",
    columns: [
      C("title", ["homework title", "name"], true),
      C("description", ["details", "instructions"]),
      C("batch_id", ["batch id", "batch name", "batch", "class", "class name"]),
      C("subject"),
      C("assigned_date", ["assigned date"], false, "date"),
      C("due_date", ["deadline", "due date"], false, "date"),
      C("attachment_url", ["attachment", "attachment url", "url"]),
      C("status"),
    ],
  },

  "/admin/timetable": {
    label: "Timetable",
    table: "timetable_entries",
    columns: [
      C("batch_id", ["batch id", "batch name", "batch", "class", "class name"]),
      C("staff_id", ["staff id", "teacher id", "staff", "staff name", "teacher", "teacher name"]),
      C("subject", [], true),
      C("day_of_week", ["day", "weekday"], true, "number"),
      C("start_time", ["start time"], true),
      C("end_time", ["end time"]),
      C("room", ["room no"]),
      C("entry_type", ["type"]),
      C("notes", ["remarks", "description"]),
      C("status"),
    ],
  },

  "/admin/payroll": {
    label: "Payroll",
    table: "payroll",
    columns: [
      C("staff_name", ["staff", "employee", "name"], true),
      C("pay_period", ["month", "pay month"], true),
      C("base_salary", ["basic", "basic salary"], false, "number"),
      C("bonus", ["allowance"], false, "number"),
      C("deductions", ["deduction"], false, "number"),
      C("net_amount", ["net salary", "net pay"], false, "number"),
      C("status"),
    ],
  },

  "/admin/library": {
    label: "Library Books",
    table: "library_books",
    unique: ["isbn"],
    columns: [
      C("book_id", ["book id", "book code"]),
      C("title", ["book title", "name"], true),
      C("author"),
      C("isbn"),
      C("category"),
      C("total_copies", ["copies", "quantity", "number of copies"], false, "number"),
      C("available_copies", ["available copies"], false, "number"),
      C("fine_per_day", ["fine per day"], false, "number"),
    ],
  },

  "/admin/inventory": {
    label: "Inventory",
    table: "inventory_items",
    unique: ["name"],
    columns: [
      C("item_id", ["item id", "item code", "sku"]),
      C("name", ["item name", "product"], true),
      C("category"),
      C("description", ["details"]),
      C("unit", ["unit of measure"]),
      C("quantity", ["stock"], false, "number"),
      C("minimum_stock", ["minimum stock", "min stock", "reorder level"], false, "number"),
      C("purchase_price", ["price", "purchase price"], false, "number"),
      C("supplier"),
      C("location"),
    ],
  },

  "/admin/calendar": {
    label: "Calendar Events",
    table: "calendar_events",
    columns: [
      C("title", ["event title", "name"], true),
      C("start_at", ["date", "event date", "start date"], true, "date"),
      C("end_at", ["end date"], false, "date"),
      C("event_type", ["type"]),
      C("all_day", ["all day"], false, "boolean"),
      C("location"),
      C("description", ["notes", "details"]),
      C("audience_type", ["audience"]),
      C("audience_id", ["audience id", "batch id"]),
      C("status"),
    ],
  },

  "/admin/communications": {
    label: "Communications",
    table: "communications",
    columns: [
      C("title", ["subject"], true),
      C("message", ["content", "body"], true),
      C("communication_type", ["type"]),
      C("channel"),
      C("audience_type", ["audience"]),
      C("audience_id", ["audience id", "batch id", "student id"]),
      C("status"),
      C("scheduled_at", ["scheduled at", "schedule date"], false, "date"),
      C("attachment_url", ["attachment", "attachment url", "url"]),
    ],
  },

  "/admin/online-exams": {
    label: "Online Exams",
    table: "online_exams",
    columns: [
      C("title", ["exam name", "name"], true),
      C("subject"),
      C("class_name", ["class", "batch", "course"]),
      C("exam_date", ["date", "exam date"], false, "date"),
      C("duration", ["duration minutes"], false, "number"),
      C("questions", ["question count"], false, "number"),
      C("status"),
    ],
  },

  "/admin/leave-manager": {
    label: "Leave Requests",
    table: "leaves",
    columns: [
      C("staff_id", ["staff id", "employee id", "staff", "staff name", "teacher", "teacher name"], true),
      C("start_date", ["from", "from date", "start date"], true, "date"),
      C("end_date", ["to", "to date", "end date"], true, "date"),
      C("reason", ["notes", "description"], true),
      C("status"),
    ],
  },

  "/admin/notice-board": {
    label: "Notice Board",
    table: "notices",
    columns: [
      C("title", ["notice title", "name"], true),
      C("content", ["message", "description", "details"], true),
      C("audience"),
      C("status"),
      C("publish_at", ["publish date", "publish at", "date"], false, "date"),
    ],
  },

  "/admin/performance": {
    label: "Student Performance",
    table: "student_performance",
    columns: [
      C("student_id", ["student id", "admission number"], true),
      C("marks", ["score", "obtained marks"], true, "number"),
      C("total_marks", ["maximum marks", "max marks", "total marks"], true, "number"),
    ],
  },

  "/admin/id-cards": {
    label: "ID Cards",
    table: "id_cards",
    columns: [
      C("student_id", ["student id", "admission number"], true),
      C("card_number", ["id number", "card no"]),
      C("issue_date", ["issue date"], false, "date"),
      C("valid_until", ["validity", "valid until", "expiry date"], false, "date"),
      C("status"),
      C("notes", ["remarks"]),
    ],
  },
};

function norm(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function toDate(value: unknown): string | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }

  if (typeof value === "number" && value > 20000 && value < 80000) {
    const date = XLSX.SSF.parse_date_code(value);

    if (date) {
      return `${date.y}-${String(date.m).padStart(2, "0")}-${String(
        date.d
      ).padStart(2, "0")}`;
    }
  }

  const raw = String(value).trim();

  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return raw.slice(0, 10);
  }

  const match = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);

  if (match) {
    const year = match[3].length === 2 ? `20${match[3]}` : match[3];
    return `${year}-${match[2].padStart(2, "0")}-${match[1].padStart(
      2,
      "0"
    )}`;
  }

  const parsed = new Date(raw);

  return Number.isNaN(parsed.getTime())
    ? null
    : parsed.toISOString().slice(0, 10);
}

export default function BulkImportCenter() {
  const pathname = usePathname();
  const toast = useAdminToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);

  const config = useMemo(() => CONFIGS[pathname] || null, [pathname]);

  const sampleHeaders =
    config?.columns.map((column) => column.key).join(",") || "";

  const reset = () => {
    setFile(null);
    setRows([]);
    setErrors([]);
    setMessage("");
    setBusy(false);
    setDragging(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const parseSelectedFile = async (selected: File | undefined) => {
    setFile(null);
    setRows([]);
    setErrors([]);
    setMessage("");

    if (!selected) return;

    if (!/\.(csv|xlsx|xls)$/i.test(selected.name)) {
      setErrors(["Choose a .csv, .xlsx or .xls file."]);
      return;
    }

    setFile(selected);

    try {
      const bytes = await selected.arrayBuffer();

      const workbook = XLSX.read(bytes, {
        type: "array",
        cellDates: true,
      });

      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      if (!sheet) {
        throw new Error("The file does not contain a worksheet.");
      }

      const parsed = XLSX.utils.sheet_to_json<ImportRow>(sheet, {
        defval: "",
        raw: true,
        blankrows: false,
      });

      if (!parsed.length) {
        throw new Error("The selected file has no data rows.");
      }

      if (parsed.length > 5000) {
        throw new Error("Please import no more than 5,000 rows per file.");
      }

      setRows(parsed);
      setMessage(`${parsed.length} row(s) ready to validate.`);
    } catch (error) {
      setErrors([
        error instanceof Error
          ? error.message
          : "Unable to read this file.",
      ]);
    }
  };

  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
    await parseSelectedFile(event.target.files?.[0]);
  };

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (busy) return;
    const dropped = event.dataTransfer.files?.[0];
    await parseSelectedFile(dropped);
  };

  const handleCopyHeaders = async () => {
    if (!sampleHeaders) return;
    try {
      await navigator.clipboard.writeText(sampleHeaders);
      setCopied(true);
      toast.success("Template headers copied", "Paste into row 1 of your spreadsheet.");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Copy failed", "Select and copy the headers manually.");
    }
  };

  const handleDownloadTemplate = () => {
    if (!config) return;
    const blob = new Blob([sampleHeaders + "\n"], {
      type: "text/csv;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = `${config.table}-import-template.csv`;
    anchor.click();

    URL.revokeObjectURL(url);
    toast.success("Template downloaded", `${config.table}-import-template.csv`);
  };

  const importRows = async () => {
    if (!config || !rows.length || busy) return;

    setBusy(true);
    setErrors([]);
    setMessage("");

    try {
      const supabase = createClient();

      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (authError || !auth.user) {
        throw new Error("Please sign in again before importing.");
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("institute_id")
        .eq("id", auth.user.id)
        .single();

      if (profileError || !profile?.institute_id) {
        throw new Error("Could not identify the institute for this account.");
      }

      const headers = Object.keys(rows[0] || {});
      const columnLookup = new Map<string, string>();

      for (const column of config.columns) {
        for (const alias of [column.key, ...(column.aliases || [])]) {
          columnLookup.set(norm(alias), column.key);
        }
      }

      const headerMap = new Map<string, string>();

      for (const header of headers) {
        const key = columnLookup.get(norm(header));
        if (key) headerMap.set(header, key);
      }

      const mappedKeys = new Set(headerMap.values());

      const missingHeaders = config.columns
        .filter((column) => column.required && !mappedKeys.has(column.key))
        .map((column) => column.key);

      if (missingHeaders.length) {
        throw new Error(
          `Required column(s) missing: ${missingHeaders.join(
            ", "
          )}. Expected headers: ${sampleHeaders}`
        );
      }

      const problems: string[] = [];
      const prepared: ImportRow[] = [];

      const relationKeys = new Set(
        [...headerMap.values()].filter((key) =>
          ["student_id", "batch_id", "staff_id", "teacher_id"].includes(key)
        )
      );

      const batchIdsByName = new Map<string, string>();
      const studentIdsByName = new Map<string, string>();
      const studentIdsByAdmission = new Map<string, string>();
      const staffIdsByName = new Map<string, string>();
      const staffIdsByEmployee = new Map<string, string>();

      if (relationKeys.has("batch_id")) {
        const { data, error } = await supabase
          .from("batches")
          .select("id,name")
          .eq("institute_id", profile.institute_id);

        if (error) {
          throw new Error(`Unable to match batch names: ${error.message}`);
        }

        for (const item of data || []) {
          const record = item as unknown as ImportRow;
          batchIdsByName.set(norm(record.name), String(record.id));
        }
      }

      if (relationKeys.has("student_id")) {
        const { data, error } = await supabase
          .from("students")
          .select("id,admission_number,first_name,middle_name,last_name")
          .eq("institute_id", profile.institute_id);

        if (error) {
          throw new Error(`Unable to match student records: ${error.message}`);
        }

        for (const item of data || []) {
          const record = item as unknown as ImportRow;
          const id = String(record.id);

          if (record.admission_number) {
            studentIdsByAdmission.set(norm(record.admission_number), id);
          }

          studentIdsByName.set(
            norm(
              [
                record.first_name,
                record.middle_name,
                record.last_name,
              ]
                .filter(Boolean)
                .join(" ")
            ),
            id
          );
        }
      }

      if (relationKeys.has("staff_id") || relationKeys.has("teacher_id")) {
        const { data, error } = await supabase
          .from("staff")
          .select("id,employee_id,first_name,last_name")
          .eq("institute_id", profile.institute_id);

        if (error) {
          throw new Error(`Unable to match staff records: ${error.message}`);
        }

        for (const item of data || []) {
          const record = item as unknown as ImportRow;
          const id = String(record.id);

          if (record.employee_id) {
            staffIdsByEmployee.set(norm(record.employee_id), id);
          }

          staffIdsByName.set(
            norm([record.first_name, record.last_name].filter(Boolean).join(" ")),
            id
          );
        }
      }

      rows.forEach((row, index) => {
        const payload: ImportRow = {
          institute_id: profile.institute_id,
        };

        if (config.createdBy) {
          payload.marked_by = auth.user.id;
        }

        if (
          [
            "study_material",
            "homework",
            "communications",
            "id_cards",
            "calendar_events",
            "income",
            "expenses",
          ].includes(config.table)
        ) {
          payload.created_by = auth.user.id;
        }

        for (const [header, key] of headerMap.entries()) {
          const column = config.columns.find((item) => item.key === key);

          if (!column) continue;

          const raw = row[header];

          if (raw === "" || raw === null || raw === undefined) {
            if (column.required) {
              problems.push(`Row ${index + 2}: ${key} is required.`);
            }
            continue;
          }

          if (column.type === "boolean") {
            const value = String(raw).trim().toLowerCase();

            payload[key] = ["true", "yes", "1", "y"].includes(value);
          } else if (column.type === "number") {
            const number = Number(raw);

            if (!Number.isFinite(number)) {
              problems.push(`Row ${index + 2}: ${key} must be a number.`);
              continue;
            }

            payload[key] = number;
          } else if (column.type === "date") {
            const date = toDate(raw);

            if (!date) {
              problems.push(`Row ${index + 2}: ${key} is not a valid date.`);
              continue;
            }

            payload[key] = date;
          } else {
            const textValue = String(raw).trim();

            if (key === "batch_id") {
              payload[key] =
                batchIdsByName.get(norm(textValue)) || textValue;
            } else if (key === "student_id") {
              payload[key] =
                studentIdsByAdmission.get(norm(textValue)) ||
                studentIdsByName.get(norm(textValue)) ||
                textValue;
            } else if (key === "staff_id" || key === "teacher_id") {
              payload[key] =
                staffIdsByEmployee.get(norm(textValue)) ||
                staffIdsByName.get(norm(textValue)) ||
                textValue;
            } else {
              payload[key] = textValue;
            }
          }
        }

        if (config.table === "income") {
          const type = String(payload.type || "income").toLowerCase();

          if (["expense", "expenses", "outgoing"].includes(type)) {
            payload.expense_date =
              payload.income_date || new Date().toISOString().slice(0, 10);

            delete payload.income_date;
            delete payload.type;
            payload.__target = "expenses";
          } else {
            payload.income_date =
              payload.income_date || new Date().toISOString().slice(0, 10);

            delete payload.type;
            payload.__target = "income";
          }
        }

        if (config.table === "staff" && !payload.employee_id) {
          payload.employee_id =
            `IMP-${Date.now().toString(36).toUpperCase()}-${index + 1}`;
        }

        if (config.table === "library_books") {
          if (!payload.book_id) {
            payload.book_id =
              `BOOK-${Date.now().toString(36).toUpperCase()}-${index + 1}`;
          }

          if (payload.total_copies === undefined) payload.total_copies = 1;
          if (payload.available_copies === undefined) {
            payload.available_copies = payload.total_copies;
          }
          if (payload.fine_per_day === undefined) payload.fine_per_day = 0;
        }

        if (config.table === "inventory_items") {
          if (!payload.item_id) {
            payload.item_id =
              `ITEM-${Date.now().toString(36).toUpperCase()}-${index + 1}`;
          }

          if (payload.unit === undefined) payload.unit = "pcs";
          if (payload.minimum_stock === undefined) payload.minimum_stock = 0;
          if (payload.purchase_price === undefined) payload.purchase_price = 0;
          if (!payload.status) payload.status = "Active";
        }

        if (config.table === "calendar_events") {
          if (!payload.event_type) payload.event_type = "Event";
          if (payload.all_day === undefined) payload.all_day = true;
          if (!payload.audience_type) payload.audience_type = "All";
        }

        if (config.table === "notices") {
          if (!payload.audience) payload.audience = "All";
          if (!payload.status) payload.status = "Draft";
        }

        if (config.table === "communications") {
          if (!payload.communication_type) {
            payload.communication_type = "Announcement";
          }
          if (!payload.channel) payload.channel = "In-app";
          if (!payload.audience_type) payload.audience_type = "All";
          if (!payload.status) payload.status = "Draft";
        }

        if (config.table === "online_exams" && !payload.status) {
          payload.status = "Draft";
        }

        if (config.table === "homework" && !payload.status) {
          payload.status = "Draft";
        }

        if (config.table === "payroll" && !payload.status) {
          payload.status = "Draft";
        }

        if (config.table === "calendar_events" && !payload.status) {
          payload.status = "Scheduled";
        }

        if (config.table === "enquiries" && !payload.enquiry_date) {
          payload.enquiry_date = new Date().toISOString().slice(0, 10);
        }

        if (config.table === "homework" && !payload.assigned_date) {
          payload.assigned_date = new Date().toISOString().slice(0, 10);
        }

        if (config.table === "tuition_fees") {
          if (!payload.fee_name) payload.fee_name = "Tuition Fee";
          if (payload.paid_amount === undefined) payload.paid_amount = 0;

          if (!payload.status) {
            const amount = Number(payload.amount || 0);
            const paid = Number(payload.paid_amount || 0);
            const discount = Number(payload.discount || 0);
            const due = Math.max(amount - discount, 0);

            payload.status =
              paid >= due ? "paid" : paid > 0 ? "partial" : "pending";
          }
        }

        if (config.table === "id_cards") {
          if (!payload.card_number) {
            payload.card_number =
              `ID-${Date.now().toString(36).toUpperCase()}-${index + 1}`;
          }

          if (!payload.issue_date) {
            payload.issue_date = new Date().toISOString().slice(0, 10);
          }

          if (!payload.status) payload.status = "active";
          payload.qr_value = `studentflow:${String(payload.student_id || "")}`;
        }

        if (config.table === "students" && !payload.status) {
          payload.status = "active";
        }

        if (config.table === "staff") {
          payload.status = String(payload.status || "active").toLowerCase();
        }

        if (
          config.table === "attendance" ||
          config.table === "staff_attendance"
        ) {
          payload.status = String(payload.status || "present").toLowerCase();
        }

        if (config.table === "batches" && !payload.status) {
          payload.status = "active";
        }

        if (
          Object.keys(payload).some(
            (key) =>
              key !== "institute_id" &&
              key !== "marked_by" &&
              key !== "__target"
          )
        ) {
          prepared.push(payload);
        }
      });

      if (problems.length) {
        throw new Error(
          `Fix these row errors before importing:\n${problems
            .slice(0, 20)
            .join("\n")}${
            problems.length > 20
              ? `\n…and ${problems.length - 20} more.`
              : ""
          }`
        );
      }

      if (!prepared.length) {
        throw new Error("No valid data rows were found.");
      }

      if (config.unique?.length) {
        const keyColumns = config.unique;

        const hasKeys = prepared.some((row) =>
          keyColumns.every(
            (key) =>
              row[key] !== undefined &&
              row[key] !== null &&
              row[key] !== ""
          )
        );

        if (hasKeys) {
          const { data: existing, error: duplicateCheckError } =
            await supabase
              .from(config.table)
              .select(keyColumns.join(","))
              .eq("institute_id", profile.institute_id);

          if (duplicateCheckError) {
            throw new Error(
              `Could not safely check duplicates: ${duplicateCheckError.message}`
            );
          }

          const compositeKey = (row: ImportRow) =>
            keyColumns
              .map((key) => String(row[key] ?? "").trim().toLowerCase())
              .join("::");

          const existingRows = (existing ?? []) as unknown as ImportRow[];

          const existingSet = new Set(
            existingRows.map((row) => compositeKey(row))
          );

          const fileSet = new Set<string>();
          const duplicateRows: string[] = [];

          prepared.forEach((row, index) => {
            if (
              !keyColumns.every(
                (key) =>
                  row[key] !== undefined &&
                  row[key] !== null &&
                  row[key] !== ""
              )
            ) {
              return;
            }

            const key = compositeKey(row);

            if (existingSet.has(key) || fileSet.has(key)) {
              duplicateRows.push(
                `Row ${index + 2}: duplicate ${keyColumns.join(" + ")} ` +
                  `(${keyColumns.map((key) => String(row[key])).join(" / ")}).`
              );
            }

            fileSet.add(key);
          });

          if (duplicateRows.length) {
            throw new Error(
              `Duplicates detected. Nothing was imported.\n${duplicateRows
                .slice(0, 15)
                .join("\n")}${
                duplicateRows.length > 15
                  ? "\nMore duplicate rows exist."
                  : ""
              }`
            );
          }
        }
      }

      const grouped = new Map<string, ImportRow[]>();

      for (const row of prepared) {
        const target = String(row.__target || config.table);
        const clean = { ...row };

        delete clean.__target;

        const group = grouped.get(target) || [];
        group.push(clean);
        grouped.set(target, group);
      }

      if (grouped.size > 1) {
        throw new Error(
          "This file contains both income and expenses. Import income and expenses as separate files."
        );
      }

      const firstGroup = [...grouped.entries()][0];

      if (!firstGroup) {
        throw new Error("No records are available to import.");
      }

      const [target, targetRows] = firstGroup;

      const response = await fetch("/api/admin/bulk-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          table: target,
          rows: targetRows,
        }),
      });

      const result: unknown = await response.json().catch(() => null);

      const responseResult =
        result && typeof result === "object"
          ? (result as { ok?: boolean; imported?: number; error?: string })
          : null;

      if (!response.ok || !responseResult?.ok) {
        throw new Error(
          responseResult?.error || "The database did not accept this import."
        );
      }

      const inserted = Number(responseResult.imported || targetRows.length);

      setMessage(`Successfully imported ${inserted} record(s) into ${target}.`);
      setRows([]);
      setFile(null);
    } catch (error) {
      setErrors(
        (error instanceof Error ? error.message : "Import failed.").split("\n")
      );
    } finally {
      setBusy(false);
    }
  };

  if (!config) return null;

  const isSuccess = message.startsWith("Successfully imported");

  return (
    <>
      <button
        type="button"
        onClick={() => {
          reset();
          setOpen(true);
        }}
        aria-label={`Import ${config.label}`}
        title={`Bulk import ${config.label}`}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-secondary)] transition-all duration-150 hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)] active:scale-95 sm:h-[34px] sm:w-auto sm:gap-1.5 sm:border sm:border-[var(--sa-border)] sm:bg-[var(--sa-surface)] sm:px-3 sm:hover:border-[var(--sa-border-strong)] sm:hover:shadow-[var(--sa-shadow-sm)]"
      >
        <Upload className="h-[17px] w-[17px] text-[var(--sa-accent)] sm:h-3.5 sm:w-3.5" />
        <span className="hidden text-[12.5px] font-medium text-[var(--sa-text)] sm:inline">
          Import
        </span>
      </button>

      <AdaptiveSheet
        open={open}
        onClose={() => {
          if (!busy) setOpen(false);
        }}
        title={`Import ${config.label}`}
        subtitle="Upload CSV or Excel. Data is saved exclusively to your signed-in institute."
        width="lg"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <ActionButton
              type="button"
              variant="secondary"
              disabled={busy}
              icon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => {
                if (isSuccess) {
                  window.location.reload();
                } else {
                  reset();
                }
              }}
            >
              {isSuccess ? "Close & refresh section" : "Reset"}
            </ActionButton>

            <ActionButton
              type="button"
              variant="primary"
              loading={busy}
              disabled={busy || rows.length === 0}
              icon={<Upload className="h-3.5 w-3.5" />}
              onClick={importRows}
            >
              {busy ? "Importing..." : `Import ${rows.length} row(s)`}
            </ActionButton>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Step 1: Template Headers */}
          <section className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[13px] font-semibold text-[var(--sa-text)]">
                  1. Template columns
                </h3>
                <p className="mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                  Required columns:{" "}
                  <span className="font-medium text-[var(--sa-text-secondary)]">
                    {config.columns
                      .filter((c) => c.required)
                      .map((c) => c.key)
                      .join(", ") || "None"}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <ActionButton
                  type="button"
                  variant="ghost"
                  icon={
                    copied ? (
                      <Check className="h-3.5 w-3.5 text-[var(--sa-success)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )
                  }
                  onClick={() => void handleCopyHeaders()}
                >
                  {copied ? "Copied" : "Copy headers"}
                </ActionButton>
                <ActionButton
                  type="button"
                  variant="secondary"
                  icon={<Download className="h-3.5 w-3.5" />}
                  onClick={handleDownloadTemplate}
                >
                  CSV template
                </ActionButton>
              </div>
            </div>

            <div className="sa-num mt-3 overflow-x-auto rounded-lg border border-[var(--sa-border-subtle)] bg-[var(--sa-surface-subtle)] px-3 py-2.5 text-[11.5px] leading-relaxed text-[var(--sa-text-secondary)]">
              {sampleHeaders}
            </div>
          </section>

          {/* Step 2: Interactive Dropzone */}
          <section className="space-y-2.5">
            <h3 className="text-[13px] font-semibold text-[var(--sa-text)]">
              2. Upload spreadsheet
            </h3>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!busy) setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => void handleDrop(e)}
              onClick={() => {
                if (!busy) fileInputRef.current?.click();
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && !busy) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-7 text-center transition-all duration-150 ${
                dragging
                  ? "border-[var(--sa-accent)] bg-[var(--sa-accent-soft)]"
                  : "border-[var(--sa-border-strong)] bg-[var(--sa-surface)] hover:border-[var(--sa-accent)] hover:bg-[var(--sa-surface-hover)]"
              } ${busy ? "pointer-events-none opacity-60" : ""}`}
            >
              <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] text-[var(--sa-accent)] transition-transform duration-150 group-hover:scale-105">
                <UploadCloud className="h-5 w-5" />
              </div>
              <p className="text-[13.5px] font-semibold text-[var(--sa-text)]">
                Drop your file here, or click to browse
              </p>
              <p className="mt-1 text-[12px] text-[var(--sa-text-muted)]">
                Supports .csv, .xlsx, and .xls files up to 5,000 rows
              </p>

              <input
                ref={fileInputRef}
                id="studentflow-import-file"
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={readFile}
                disabled={busy}
                className="sr-only"
              />
            </div>

            {file && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)] px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--sa-accent-soft)] text-[var(--sa-accent)]">
                    <FileSpreadsheet className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-[var(--sa-text)]">
                      {file.name}
                    </div>
                    <div className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                      {(file.size / 1024).toFixed(1)} KB
                      {rows.length > 0 ? ` · ${rows.length} rows detected` : ""}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={reset}
                  aria-label="Clear selected file"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </section>

          {/* Status & Validation Messages */}
          {message && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--sa-success)]/30 bg-[var(--sa-success-soft)] px-3.5 py-3 text-[13px] font-medium text-[var(--sa-success)]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {errors.length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--sa-danger)]/30 bg-[var(--sa-danger-soft)] px-3.5 py-3 text-[12.5px] text-[var(--sa-danger)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="whitespace-pre-wrap leading-relaxed">
                {errors.join("\n")}
              </div>
            </div>
          )}

          {/* Step 3: 5-Row Tabular Preview */}
          {rows.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[13px] font-semibold text-[var(--sa-text)]">
                  3. Data preview
                </h3>
                <span className="sa-num text-[12px] text-[var(--sa-text-muted)]">
                  Showing first {Math.min(5, rows.length)} of {rows.length} rows
                </span>
              </div>

              <div className="sa-scroll overflow-x-auto rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface)]">
                <table className="w-full border-collapse text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]">
                      <th className="sa-num w-10 px-3 py-2 font-semibold text-[var(--sa-text-muted)]">
                        #
                      </th>
                      {Object.keys(rows[0]).map((key) => (
                        <th
                          key={key}
                          className="whitespace-nowrap px-3 py-2 font-semibold text-[var(--sa-text-secondary)]"
                        >
                          {key}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--sa-border-subtle)]">
                    {rows.slice(0, 5).map((row, index) => (
                      <tr
                        key={index}
                        className="hover:bg-[var(--sa-surface-hover)]"
                      >
                        <td className="sa-num px-3 py-2 text-[var(--sa-text-muted)]">
                          {index + 1}
                        </td>
                        {Object.keys(rows[0]).map((key) => (
                          <td
                            key={key}
                            className="max-w-[200px] truncate whitespace-nowrap px-3 py-2 text-[var(--sa-text)]"
                          >
                            {String(row[key] ?? "") || "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Safety Guidance */}
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 px-3.5 py-3 text-[12px] leading-relaxed text-[var(--sa-text-secondary)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sa-text-muted)]" />
            <p>
              Imports never intentionally overwrite existing records. Use matching
              IDs or names (such as{" "}
              <span className="sa-num font-medium text-[var(--sa-text)]">
                student_id
              </span>{" "}
              or{" "}
              <span className="sa-num font-medium text-[var(--sa-text)]">
                batch_id
              </span>
              ) where linked records are required. Database constraints and Row
              Level Security remain enforced.
            </p>
          </div>
        </div>
      </AdaptiveSheet>
    </>
  );
}
