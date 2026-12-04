"use client";

import React, { useMemo, useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileText,
  IndianRupee,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  ActionButton,
  AdaptiveSheet,
  AdminLoadingSkeleton,
  AdminTabPanel,
  AdminWorkspace,
  EmptyState,
  FilterBar,
  KpiStrip,
  PageToolbar,
  SA_EASE,
  SegmentedTabs,
  StatusIndicator,
  UnderlineTabs,
  useAdminConfirm,
  useAdminToast,
} from "@/components/admin/ui";
import type { KpiItem, TabOption } from "@/components/admin/ui";

type Tab = "overview" | "fees" | "late-fines" | "income-expenses" | "accounting";
type FeeFilter = "all" | "pending" | "paid";
type TxFilter = "all" | "income" | "expense";
type AcctFilter = "all" | "debit" | "credit";

type FeeRecord = {
  id: string;
  studentName: string;
  admissionNo: string;
  batch: string;
  feeTitle: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  finePerDay: number;
  graceDays: number;
  createdAt: string;
};

type Transaction = {
  id: string;
  type: "income" | "expense";
  category: string;
  description: string;
  amount: number;
  date: string;
  method: string;
  reference: string;
  source: "fee" | "manual";
  createdAt: string;
};

type AccountEntry = {
  id: string;
  date: string;
  account: string;
  description: string;
  type: "debit" | "credit";
  amount: number;
  reference: string;
  createdAt: string;
};

const STORAGE = {
  fees: "study_arena_finance_fees_v1",
  transactions: "study_arena_finance_transactions_v1",
  accounts: "study_arena_finance_accounts_v1",
};

const INCOME_CATEGORIES = [
  "Other Income",
  "Admission Fee",
  "Donation",
  "Event Income",
  "Miscellaneous Income",
];

const EXPENSE_CATEGORIES = [
  "Office Expense",
  "Salary",
  "Rent",
  "Electricity",
  "Internet",
  "Stationery",
  "Maintenance",
  "Marketing",
  "Travel",
  "Equipment",
  "Miscellaneous Expense",
];

const ACCOUNT_OPTIONS = [
  "Cash",
  "Bank",
  "UPI Clearing",
  "Tuition Fee Income",
  "Other Income",
  "Operating Expense",
  "Salary Expense",
  "Rent Expense",
  "Accounts Receivable",
  "Accounts Payable",
];

const PAYMENT_METHODS = [
  "Cash",
  "UPI",
  "Bank Transfer",
  "Card",
  "Cheque",
  "Gateway (Test)",
];

const MANUAL_TX_METHODS = ["Cash", "UPI", "Bank Transfer", "Card", "Cheque"];

const INPUT_CLASS =
  "h-[42px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]";

const LABEL_CLASS =
  "mb-1.5 block text-[12px] font-medium text-[var(--sa-text-secondary)]";

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value || 0);

const today = () => new Date().toISOString().slice(0, 10);

const makeId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function readStore<T>(key: string): T[] {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : [];
  } catch {
    return [];
  }
}

function saveStore<T>(key: string, value: T[]) {
  localStorage.setItem(key, JSON.stringify(value));
}

function monthKey(date: string) {
  return date.slice(0, 7);
}

function monthName(key: string) {
  if (!key) return "All months";
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

function daysLate(dueDate: string, graceDays: number) {
  const due = new Date(`${dueDate}T00:00:00`);
  due.setDate(due.getDate() + graceDays);

  const now = new Date(`${today()}T00:00:00`);
  return Math.max(
    0,
    Math.floor((now.getTime() - due.getTime()) / 86400000)
  );
}

function lateFine(fee: FeeRecord) {
  const outstanding = Math.max(0, fee.totalAmount - fee.paidAmount);
  if (outstanding <= 0) return 0;
  return daysLate(fee.dueDate, fee.graceDays) * fee.finePerDay;
}

function downloadCSV(filename: string, rows: string[][]) {
  const csv = rows
    .map((row) =>
      row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")
    )
    .join("\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function FinanceAccountingPage() {
  const toast = useAdminToast();
  const confirmAction = useAdminConfirm();

  const [tab, setTab] = useState<Tab>("overview");
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<AccountEntry[]>([]);
  const [ready, setReady] = useState(false);

  const [month, setMonth] = useState("");
  const [search, setSearch] = useState("");
  const [feeFilter, setFeeFilter] = useState<FeeFilter>("all");
  const [txFilter, setTxFilter] = useState<TxFilter>("all");
  const [acctFilter, setAcctFilter] = useState<AcctFilter>("all");

  const [feeModal, setFeeModal] = useState(false);
  const [paymentModal, setPaymentModal] = useState<FeeRecord | null>(null);
  const [transactionModal, setTransactionModal] = useState(false);
  const [accountModal, setAccountModal] = useState(false);
  const [editingFee, setEditingFee] = useState<FeeRecord | null>(null);
  const [formError, setFormError] = useState("");
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const [feeForm, setFeeForm] = useState({
    studentName: "",
    admissionNo: "",
    batch: "",
    feeTitle: "Monthly Tuition Fee",
    totalAmount: "",
    dueDate: today(),
    finePerDay: "10",
    graceDays: "0",
  });

  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    date: today(),
    method: "Cash",
    reference: "",
  });

  const [transactionForm, setTransactionForm] = useState({
    type: "expense" as "income" | "expense",
    category: "Office Expense",
    description: "",
    amount: "",
    date: today(),
    method: "Cash",
    reference: "",
  });

  const [accountForm, setAccountForm] = useState({
    date: today(),
    account: "Cash",
    description: "",
    type: "debit" as "debit" | "credit",
    amount: "",
    reference: "",
  });

  async function loadAllStores() {
    try {
      const res = await fetch("/api/admin/fees?all=1", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "Failed to load finance data.");
      }

      const mappedFees: FeeRecord[] = (data.fees || []).map(
        (f: Record<string, unknown>) => ({
          id: String(f.id),
          studentName: String(f.student_name || "Student"),
          admissionNo: String(f.admission_no || ""),
          batch: String(f.batch_name || ""),
          feeTitle: String(f.title || "Tuition Fee"),
          totalAmount: Number(f.amount || 0),
          paidAmount: Number(f.paid_amount || 0),
          dueDate: f.due_date ? String(f.due_date).slice(0, 10) : today(),
          finePerDay: Number(f.fine_per_day || 0),
          graceDays: Number(f.grace_days || 0),
          createdAt: String(f.created_at || new Date().toISOString()),
        })
      );

      const mappedTransactions: Transaction[] = (data.transactions || []).map(
        (t: Record<string, unknown>) => ({
          id: String(t.id),
          type: t.type === "income" ? "income" : "expense",
          category: String(t.category || "General"),
          description: String(t.description || ""),
          amount: Number(t.amount || 0),
          date: t.tx_date ? String(t.tx_date).slice(0, 10) : today(),
          method: String(t.method || "Cash"),
          reference: String(t.reference || ""),
          source: t.source === "fee" ? "fee" : "manual",
          createdAt: String(t.created_at || new Date().toISOString()),
        })
      );

      const mappedAccounts: AccountEntry[] = (data.accounts || []).map(
        (a: Record<string, unknown>) => ({
          id: String(a.id),
          date: a.entry_date ? String(a.entry_date).slice(0, 10) : today(),
          account: String(a.account_name || "Cash"),
          description: String(a.description || ""),
          type: a.entry_type === "credit" ? "credit" : "debit",
          amount: Number(a.amount || 0),
          reference: String(a.reference || ""),
          createdAt: String(a.created_at || new Date().toISOString()),
        })
      );

      setFees(mappedFees);
      setTransactions(mappedTransactions);
      setAccounts(mappedAccounts);
      saveStore(STORAGE.fees, mappedFees);
      saveStore(STORAGE.transactions, mappedTransactions);
      saveStore(STORAGE.accounts, mappedAccounts);
    } catch {
      setFees(readStore<FeeRecord>(STORAGE.fees));
      setTransactions(readStore<Transaction>(STORAGE.transactions));
      setAccounts(readStore<AccountEntry>(STORAGE.accounts));
    }
  }

  useEffect(() => {
    void loadAllStores().then(() => setReady(true));
  }, []);

  const totalIncome = useMemo(
    () =>
      transactions
        .filter((t) => t.type === "income")
        .reduce((sum, t) => sum + t.amount, 0),
    [transactions]
  );

  const totalExpense = useMemo(
    () =>
      transactions
        .filter((t) => t.type === "expense")
        .reduce((sum, t) => sum + t.amount, 0),
    [transactions]
  );

  const totalFeeValue = useMemo(
    () => fees.reduce((sum, f) => sum + f.totalAmount, 0),
    [fees]
  );

  const totalFeePaid = useMemo(
    () => fees.reduce((sum, f) => sum + f.paidAmount, 0),
    [fees]
  );

  const outstandingFees = useMemo(
    () =>
      fees.reduce(
        (sum, f) => sum + Math.max(0, f.totalAmount - f.paidAmount),
        0
      ),
    [fees]
  );

  const outstandingFine = useMemo(
    () => fees.reduce((sum, f) => sum + lateFine(f), 0),
    [fees]
  );

  const netBalance = totalIncome - totalExpense;

  const overdueFees = useMemo(
    () =>
      fees.filter(
        (f) =>
          f.totalAmount > f.paidAmount &&
          daysLate(f.dueDate, f.graceDays) > 0
      ),
    [fees]
  );

  const filteredOverdueFees = useMemo(() => {
    const query = search.trim().toLowerCase();
    return overdueFees.filter((f) => {
      const matchesMonth = !month || monthKey(f.dueDate) === month;
      const matchesSearch =
        !query ||
        [f.studentName, f.admissionNo, f.batch, f.feeTitle].some((v) =>
          v.toLowerCase().includes(query)
        );
      return matchesMonth && matchesSearch;
    });
  }, [overdueFees, month, search]);

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return transactions.filter((t) => {
      const matchesMonth = !month || monthKey(t.date) === month;
      const matchesType = txFilter === "all" || t.type === txFilter;
      const matchesSearch =
        !query ||
        [t.description, t.category, t.reference, t.method].some((v) =>
          v.toLowerCase().includes(query)
        );
      return matchesMonth && matchesType && matchesSearch;
    });
  }, [transactions, month, txFilter, search]);

  const filteredFees = useMemo(() => {
    const query = search.trim().toLowerCase();
    return fees.filter((f) => {
      const matchesMonth = !month || monthKey(f.dueDate) === month;
      const isPaid = f.paidAmount >= f.totalAmount;
      const matchesStatus =
        feeFilter === "all" ||
        (feeFilter === "paid" ? isPaid : !isPaid);
      const matchesSearch =
        !query ||
        [f.studentName, f.admissionNo, f.batch, f.feeTitle].some((v) =>
          v.toLowerCase().includes(query)
        );
      return matchesMonth && matchesStatus && matchesSearch;
    });
  }, [fees, month, feeFilter, search]);

  const filteredAccounts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return accounts.filter((a) => {
      const matchesMonth = !month || monthKey(a.date) === month;
      const matchesType = acctFilter === "all" || a.type === acctFilter;
      const matchesSearch =
        !query ||
        [a.account, a.description, a.reference].some((v) =>
          v.toLowerCase().includes(query)
        );
      return matchesMonth && matchesType && matchesSearch;
    });
  }, [accounts, month, acctFilter, search]);

  const months = useMemo(() => {
    const allDates = [
      ...transactions.map((t) => t.date),
      ...fees.map((f) => f.dueDate),
      ...accounts.map((a) => a.date),
      today(),
    ];

    return [...new Set(allDates.map(monthKey))]
      .filter(Boolean)
      .sort()
      .reverse();
  }, [transactions, fees, accounts]);

  const monthlyData = useMemo(() => {
    return months
      .slice()
      .reverse()
      .map((key) => {
        const income = transactions
          .filter((t) => t.type === "income" && monthKey(t.date) === key)
          .reduce((sum, t) => sum + t.amount, 0);

        const expense = transactions
          .filter((t) => t.type === "expense" && monthKey(t.date) === key)
          .reduce((sum, t) => sum + t.amount, 0);

        return {
          key,
          label: new Date(`${key}-01T00:00:00`).toLocaleDateString("en-IN", {
            month: "short",
            year: "2-digit",
          }),
          fullLabel: monthName(key),
          income,
          expense,
          net: income - expense,
        };
      });
  }, [months, transactions]);

  const maxChart = Math.max(
    1,
    ...monthlyData.flatMap((m) => [m.income, m.expense])
  );

  const monthIncome = useMemo(
    () =>
      transactions
        .filter(
          (t) =>
            t.type === "income" && (!month || monthKey(t.date) === month)
        )
        .reduce((sum, t) => sum + t.amount, 0),
    [transactions, month]
  );

  const monthExpense = useMemo(
    () =>
      transactions
        .filter(
          (t) =>
            t.type === "expense" && (!month || monthKey(t.date) === month)
        )
        .reduce((sum, t) => sum + t.amount, 0),
    [transactions, month]
  );

  const collectionPct = totalFeeValue
    ? Math.min(100, (totalFeePaid / totalFeeValue) * 100)
    : 0;

  const activeHoveredMonth = useMemo(
    () => monthlyData.find((m) => m.key === hoveredMonth) || null,
    [monthlyData, hoveredMonth]
  );

  function resetFeeForm() {
    setFeeForm({
      studentName: "",
      admissionNo: "",
      batch: "",
      feeTitle: "Monthly Tuition Fee",
      totalAmount: "",
      dueDate: today(),
      finePerDay: "10",
      graceDays: "0",
    });
    setEditingFee(null);
    setFormError("");
  }

  function openAddFee() {
    resetFeeForm();
    setFeeModal(true);
  }

  function openPaymentSheet(fee: FeeRecord) {
    const due = Math.max(0, fee.totalAmount - fee.paidAmount);
    setFormError("");
    setPaymentModal(fee);
    setPaymentForm({
      amount: String(due),
      date: today(),
      method: "Cash",
      reference: "",
    });
  }

  function openTransactionSheet() {
    setFormError("");
    setTransactionForm({
      type: "expense",
      category: "Office Expense",
      description: "",
      amount: "",
      date: today(),
      method: "Cash",
      reference: "",
    });
    setTransactionModal(true);
  }

  function openAccountSheet() {
    setFormError("");
    setAccountForm({
      date: today(),
      account: "Cash",
      description: "",
      type: "debit",
      amount: "",
      reference: "",
    });
    setAccountModal(true);
  }

  async function saveFee(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    const amount = Number(feeForm.totalAmount);
    const fine = Number(feeForm.finePerDay);
    const grace = Number(feeForm.graceDays);

    if (
      !feeForm.studentName.trim() ||
      !feeForm.batch.trim() ||
      amount <= 0 ||
      fine < 0 ||
      grace < 0
    ) {
      setFormError("Please enter valid student, batch, and fee details.");
      return;
    }

    try {
      const payload = {
        kind: "fee",
        id: editingFee?.id,
        studentName: feeForm.studentName.trim(),
        admissionNo: feeForm.admissionNo.trim(),
        batch: feeForm.batch.trim(),
        feeTitle: feeForm.feeTitle.trim(),
        totalAmount: amount,
        dueDate: feeForm.dueDate,
        finePerDay: fine,
        graceDays: grace,
      };
      const res = await fetch("/api/admin/fees", {
        method: editingFee ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Unable to save fee record.");
      }

      setFeeModal(false);
      resetFeeForm();
      toast.success(
        editingFee ? "Fee record updated" : "Fee record created",
        `${feeForm.studentName.trim()} · ${money(amount)}`
      );
      await loadAllStores();
      window.dispatchEvent(new Event("studentflow-data"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save fee.";
      setFormError(msg);
      toast.error("Save failed", msg);
    }
  }

  function editFee(fee: FeeRecord) {
    setFormError("");
    setEditingFee(fee);
    setFeeForm({
      studentName: fee.studentName,
      admissionNo: fee.admissionNo,
      batch: fee.batch,
      feeTitle: fee.feeTitle,
      totalAmount: String(fee.totalAmount),
      dueDate: fee.dueDate,
      finePerDay: String(fee.finePerDay),
      graceDays: String(fee.graceDays),
    });
    setFeeModal(true);
  }

  async function recordPayment(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!paymentModal) return;

    const amount = Number(paymentForm.amount);
    const due = paymentModal.totalAmount - paymentModal.paidAmount;

    if (amount <= 0 || amount > due) {
      setFormError(`Enter an amount between ₹1 and ${money(due)}.`);
      return;
    }

    try {
      const studentLabel = paymentModal.studentName;
      const res = await fetch("/api/admin/fees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "payment",
          invoice_id: Number(paymentModal.id) || null,
          admissionNo: paymentModal.admissionNo,
          studentName: paymentModal.studentName,
          feeTitle: paymentModal.feeTitle,
          amount,
          payment_date: paymentForm.date,
          payment_method: paymentForm.method,
          reference: paymentForm.reference,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Unable to record fee payment.");
      }

      setPaymentModal(null);
      setPaymentForm({
        amount: "",
        date: today(),
        method: "Cash",
        reference: "",
      });
      toast.success(
        "Payment recorded",
        `${money(amount)} received from ${studentLabel} (${data?.receiptNo || "Saved"})`
      );
      await loadAllStores();
      window.dispatchEvent(new Event("studentflow-data"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Payment failed.";
      setFormError(msg);
      toast.error("Payment failed", msg);
    }
  }

  async function saveTransaction(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    const amount = Number(transactionForm.amount);

    if (!transactionForm.description.trim() || amount <= 0) {
      setFormError("Enter a valid description and positive amount.");
      return;
    }

    try {
      const res = await fetch("/api/admin/fees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "transaction",
          ...transactionForm,
          description: transactionForm.description.trim(),
          amount,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Unable to save transaction.");
      }

      const txType = transactionForm.type;
      const txCategory = transactionForm.category;
      setTransactionModal(false);
      setTransactionForm({
        type: "expense",
        category: "Office Expense",
        description: "",
        amount: "",
        date: today(),
        method: "Cash",
        reference: "",
      });
      toast.success(
        txType === "income" ? "Income recorded" : "Expense recorded",
        `${txCategory} · ${money(amount)}`
      );
      await loadAllStores();
      window.dispatchEvent(new Event("studentflow-data"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Transaction failed.";
      setFormError(msg);
      toast.error("Save failed", msg);
    }
  }

  async function saveAccountEntry(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    const amount = Number(accountForm.amount);

    if (!accountForm.description.trim() || amount <= 0) {
      setFormError("Enter a valid description and positive amount.");
      return;
    }

    try {
      const res = await fetch("/api/admin/fees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "account",
          ...accountForm,
          description: accountForm.description.trim(),
          amount,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Unable to add ledger entry.");
      }

      const acctName = accountForm.account;
      const acctType = accountForm.type;
      setAccountModal(false);
      setAccountForm({
        date: today(),
        account: "Cash",
        description: "",
        type: "debit",
        amount: "",
        reference: "",
      });
      toast.success(
        "Ledger entry added",
        `${acctName} (${acctType === "debit" ? "Dr" : "Cr"}) · ${money(amount)}`
      );
      await loadAllStores();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to add ledger entry.";
      setFormError(msg);
      toast.error("Save failed", msg);
    }
  }

  async function deleteTransaction(transaction: Transaction) {
    if (transaction.source === "fee") {
      toast.info(
        "Managed under Tuition Fees",
        "Fee payment transactions cannot be deleted here."
      );
      return;
    }

    const ok = await confirmAction({
      title: "Delete transaction?",
      description: `Remove "${transaction.description}" (${money(transaction.amount)}) from your finance history?`,
      confirmLabel: "Delete transaction",
      tone: "danger",
    });
    if (!ok) return;

    const res = await fetch(
      `/api/admin/fees?kind=transaction&id=${encodeURIComponent(transaction.id)}`,
      { method: "DELETE" }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Delete failed", data?.error || "Unable to delete transaction.");
      return;
    }
    toast.success("Transaction deleted");
    await loadAllStores();
    window.dispatchEvent(new Event("studentflow-data"));
  }

  async function deleteFee(fee: FeeRecord) {
    if (fee.paidAmount > 0) {
      toast.info(
        "Cannot delete paid record",
        "A fee record with recorded payments cannot be deleted."
      );
      return;
    }

    const ok = await confirmAction({
      title: "Delete fee record?",
      description: `Remove ${fee.feeTitle} for ${fee.studentName} (${money(fee.totalAmount)})?`,
      confirmLabel: "Delete fee",
      tone: "danger",
    });
    if (!ok) return;

    const res = await fetch(
      `/api/admin/fees?kind=fee&id=${encodeURIComponent(fee.id)}`,
      { method: "DELETE" }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Delete failed", data?.error || "Unable to delete fee record.");
      return;
    }
    toast.success("Fee record deleted");
    await loadAllStores();
    window.dispatchEvent(new Event("studentflow-data"));
  }

  async function deleteAccount(entry: AccountEntry) {
    const ok = await confirmAction({
      title: "Delete accounting entry?",
      description: `Remove "${entry.description}" from ${entry.account} (${money(entry.amount)})?`,
      confirmLabel: "Delete entry",
      tone: "danger",
    });
    if (!ok) return;

    const res = await fetch(
      `/api/admin/fees?kind=account&id=${encodeURIComponent(entry.id)}`,
      { method: "DELETE" }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error("Delete failed", data?.error || "Unable to delete entry.");
      return;
    }
    toast.success("Accounting entry deleted");
    await loadAllStores();
  }

  function exportTransactions() {
    downloadCSV("study-arena-finance-transactions.csv", [
      [
        "Date",
        "Type",
        "Category",
        "Description",
        "Amount",
        "Method",
        "Reference",
      ],
      ...filteredTransactions.map((t) => [
        t.date,
        t.type,
        t.category,
        t.description,
        String(t.amount),
        t.method,
        t.reference,
      ]),
    ]);
    toast.success(
      "Transactions exported",
      `${filteredTransactions.length} rows saved to CSV`
    );
  }

  function exportFees() {
    downloadCSV("study-arena-tuition-fees.csv", [
      [
        "Student",
        "Registration No",
        "Batch",
        "Fee",
        "Total",
        "Paid",
        "Due",
        "Due Date",
        "Late Fine",
      ],
      ...filteredFees.map((f) => [
        f.studentName,
        f.admissionNo,
        f.batch,
        f.feeTitle,
        String(f.totalAmount),
        String(f.paidAmount),
        String(f.totalAmount - f.paidAmount),
        f.dueDate,
        String(lateFine(f)),
      ]),
    ]);
    toast.success(
      "Tuition fees exported",
      `${filteredFees.length} rows saved to CSV`
    );
  }

  function handleRefresh() {
    loadAllStores();
    toast.info("Finance ledger synced");
  }

  function handleClearFilters() {
    setMonth("");
    setSearch("");
    setFeeFilter("all");
    setTxFilter("all");
    setAcctFilter("all");
  }

  const hasActiveFilters =
    Boolean(month) ||
    Boolean(search.trim()) ||
    (tab === "fees" && feeFilter !== "all") ||
    (tab === "income-expenses" && txFilter !== "all") ||
    (tab === "accounting" && acctFilter !== "all");

  const kpiItems: KpiItem[] = [
    {
      id: "income",
      label: "Total income",
      value: money(totalIncome),
      hint: `Fees collected: ${money(totalFeePaid)}`,
      icon: <TrendingUp className="h-4 w-4" />,
      tone: "success",
    },
    {
      id: "expenses",
      label: "Total expenses",
      value: money(totalExpense),
      hint: `${transactions.filter((t) => t.type === "expense").length} expense entries`,
      icon: <TrendingDown className="h-4 w-4" />,
      tone: "danger",
    },
    {
      id: "outstanding",
      label: "Outstanding fees",
      value: money(outstandingFees),
      hint: `${overdueFees.length} overdue · ${money(outstandingFine)} fine`,
      icon: <Clock className="h-4 w-4" />,
      tone: "warning",
    },
    {
      id: "balance",
      label: "Net balance",
      value: money(netBalance),
      hint: `Demand ${money(totalFeeValue)} · ${accounts.length} ledger`,
      icon: <Wallet className="h-4 w-4" />,
      tone: "accent",
    },
  ];

  const tabs: TabOption<Tab>[] = [
    {
      id: "overview",
      label: "Overview",
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      id: "fees",
      label: "Tuition Fees",
      count: fees.length,
      icon: <Receipt className="h-4 w-4" />,
    },
    {
      id: "late-fines",
      label: "Late Fines",
      count: overdueFees.length,
      icon: <AlertTriangle className="h-4 w-4" />,
    },
    {
      id: "income-expenses",
      label: "Income & Expenses",
      count: transactions.length,
      icon: <ArrowLeftRight className="h-4 w-4" />,
    },
    {
      id: "accounting",
      label: "Accounting",
      count: accounts.length,
      icon: <BookOpen className="h-4 w-4" />,
    },
  ];

  if (!ready) {
    return <AdminLoadingSkeleton variant="table" />;
  }

  return (
    <AdminWorkspace>
      {/* Top Flush Toolbar */}
      <PageToolbar
        title="Finance & Accounting"
        subtitle="Manage tuition fee demands, collections, expenses, and accounting ledger entries"
        actions={
          <>
            <ActionButton
              variant="secondary"
              onClick={handleRefresh}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              aria-label="Refresh Finance and Accounting"
            >
              <span className="hidden sm:inline">Refresh</span>
            </ActionButton>
            {tab === "income-expenses" ? (
              <ActionButton
                variant="primary"
                onClick={openTransactionSheet}
                icon={<Plus className="h-4 w-4" />}
              >
                Add transaction
              </ActionButton>
            ) : tab === "accounting" ? (
              <ActionButton
                variant="primary"
                onClick={openAccountSheet}
                icon={<Plus className="h-4 w-4" />}
              >
                Add entry
              </ActionButton>
            ) : (
              <ActionButton
                variant="primary"
                onClick={openAddFee}
                icon={<Plus className="h-4 w-4" />}
              >
                Add fee
              </ActionButton>
            )}
          </>
        }
      />

      {/* Flush 4-Metric Financial KPI Strip */}
      <KpiStrip items={kpiItems} columns={4} />

      {/* Animated 5-Tab Workspace Navigation */}
      <UnderlineTabs
        tabs={tabs}
        active={tab}
        layoutId="finance-workspace-tabs"
        onChange={(next) => {
          setTab(next);
          setSearch("");
        }}
      />

      {/* Flush Filter & Action Bar */}
      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={
          tab === "fees" || tab === "late-fines"
            ? "Search student, registration no., batch, or fee..."
            : tab === "accounting"
              ? "Search account, description, or reference..."
              : "Search description, category, method, or reference..."
        }
        filters={
          <>
            <div className="relative inline-flex items-center">
              <CalendarDays className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--sa-text-muted)]" />
              <select
                aria-label="Filter by month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="h-[40px] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] pl-8 pr-7 text-[13px] text-[var(--sa-text)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] md:h-[36px]"
              >
                <option value="">All months</option>
                {months.map((m) => (
                  <option key={m} value={m}>
                    {monthName(m)}
                  </option>
                ))}
              </select>
            </div>

            {tab === "fees" && (
              <SegmentedTabs
                layoutId="finance-fee-filter"
                value={feeFilter}
                onChange={setFeeFilter}
                options={[
                  { id: "all", label: "All", count: fees.length },
                  {
                    id: "pending",
                    label: "Pending",
                    count: fees.filter((f) => f.paidAmount < f.totalAmount)
                      .length,
                  },
                  {
                    id: "paid",
                    label: "Paid",
                    count: fees.filter((f) => f.paidAmount >= f.totalAmount)
                      .length,
                  },
                ]}
              />
            )}

            {tab === "income-expenses" && (
              <SegmentedTabs
                layoutId="finance-tx-filter"
                value={txFilter}
                onChange={setTxFilter}
                options={[
                  { id: "all", label: "All", count: transactions.length },
                  {
                    id: "income",
                    label: "Income",
                    count: transactions.filter((t) => t.type === "income")
                      .length,
                  },
                  {
                    id: "expense",
                    label: "Expense",
                    count: transactions.filter((t) => t.type === "expense")
                      .length,
                  },
                ]}
              />
            )}

            {tab === "accounting" && (
              <SegmentedTabs
                layoutId="finance-acct-filter"
                value={acctFilter}
                onChange={setAcctFilter}
                options={[
                  { id: "all", label: "All", count: accounts.length },
                  {
                    id: "debit",
                    label: "Debit",
                    count: accounts.filter((a) => a.type === "debit").length,
                  },
                  {
                    id: "credit",
                    label: "Credit",
                    count: accounts.filter((a) => a.type === "credit").length,
                  },
                ]}
              />
            )}

            {hasActiveFilters && (
              <ActionButton
                variant="ghost"
                onClick={handleClearFilters}
                icon={<X className="h-3.5 w-3.5" />}
              >
                Clear
              </ActionButton>
            )}
          </>
        }
        rightSlot={
          <>
            {tab === "fees" && (
              <ActionButton
                variant="secondary"
                onClick={exportFees}
                icon={<Download className="h-3.5 w-3.5" />}
              >
                Export CSV
              </ActionButton>
            )}
            {tab === "income-expenses" && (
              <ActionButton
                variant="secondary"
                onClick={exportTransactions}
                icon={<Download className="h-3.5 w-3.5" />}
              >
                Export CSV
              </ActionButton>
            )}
            {tab === "overview" && (
              <span className="sa-num text-[12px] font-medium text-[var(--sa-text-muted)]">
                {monthName(month)}
              </span>
            )}
          </>
        }
      />

      {/* Animated Tab Body */}
      <AdminTabPanel tabKey={tab} className="flex flex-1 flex-col">
        {/* ================================================================
            TAB 1: OVERVIEW
            ================================================================ */}
        {tab === "overview" && (
          <div className="flex flex-1 flex-col divide-y divide-[var(--sa-border)]">
            {/* Cashflow Chart + Fee Collection & Overdue Split */}
            <div className="grid grid-cols-1 divide-y divide-[var(--sa-border)] bg-[var(--sa-surface)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              {/* Left 8 cols: Monthly Cashflow Comparison */}
              <section className="flex flex-col justify-between p-4 md:p-5 lg:col-span-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[var(--sa-text)]">
                      Monthly cashflow
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-[var(--sa-text-muted)]">
                      Income vs. expenses from recorded ledger transactions
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-[12px] text-[var(--sa-text-secondary)]">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: "var(--sa-success)" }}
                      />
                      Income
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: "var(--sa-danger)" }}
                      />
                      Expenses
                    </span>
                  </div>
                </div>

                {/* Selected Period / Hovered Month Summary Strip */}
                <div className="mt-4 grid grid-cols-3 divide-x divide-[var(--sa-border)] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/60">
                  <div className="px-3.5 py-2.5">
                    <div className="text-[11.5px] text-[var(--sa-text-muted)]">
                      {activeHoveredMonth
                        ? `${activeHoveredMonth.fullLabel} income`
                        : "Period income"}
                    </div>
                    <div
                      className="sa-num mt-0.5 text-[15px] font-semibold md:text-[16px]"
                      style={{ color: "var(--sa-success)" }}
                    >
                      {money(
                        activeHoveredMonth
                          ? activeHoveredMonth.income
                          : monthIncome
                      )}
                    </div>
                  </div>
                  <div className="px-3.5 py-2.5">
                    <div className="text-[11.5px] text-[var(--sa-text-muted)]">
                      {activeHoveredMonth
                        ? `${activeHoveredMonth.fullLabel} expenses`
                        : "Period expenses"}
                    </div>
                    <div
                      className="sa-num mt-0.5 text-[15px] font-semibold md:text-[16px]"
                      style={{ color: "var(--sa-danger)" }}
                    >
                      {money(
                        activeHoveredMonth
                          ? activeHoveredMonth.expense
                          : monthExpense
                      )}
                    </div>
                  </div>
                  <div className="px-3.5 py-2.5">
                    <div className="text-[11.5px] text-[var(--sa-text-muted)]">
                      Net cashflow
                    </div>
                    <div className="sa-num mt-0.5 text-[15px] font-semibold text-[var(--sa-text)] md:text-[16px]">
                      {money(
                        activeHoveredMonth
                          ? activeHoveredMonth.net
                          : monthIncome - monthExpense
                      )}
                    </div>
                  </div>
                </div>

                {/* Bar Chart */}
                {monthlyData.length > 0 && transactions.length > 0 ? (
                  <div className="sa-no-scrollbar mt-5 overflow-x-auto pb-1">
                    <div className="relative flex h-[210px] min-w-[320px] items-end gap-3 border-b border-[var(--sa-border)] px-2 pt-4">
                      {/* Hairline Guide Lines */}
                      <div className="pointer-events-none absolute inset-x-0 top-4 border-t border-dashed border-[var(--sa-border)]/70" />
                      <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-[var(--sa-border)]/70" />

                      {monthlyData.map((m, idx) => {
                        const incHeight = Math.max(
                          3,
                          Math.round((m.income / maxChart) * 168)
                        );
                        const expHeight = Math.max(
                          3,
                          Math.round((m.expense / maxChart) * 168)
                        );
                        const isSelected = month === m.key;
                        return (
                          <button
                            key={m.key}
                            type="button"
                            onClick={() =>
                              setMonth(month === m.key ? "" : m.key)
                            }
                            onMouseEnter={() => setHoveredMonth(m.key)}
                            onMouseLeave={() => setHoveredMonth(null)}
                            className={`group flex flex-1 min-w-[48px] flex-col items-center justify-end gap-2 rounded-t-lg border-0 bg-transparent px-1 pb-2 pt-1 transition-colors hover:bg-[var(--sa-surface-hover)] ${
                              isSelected ? "bg-[var(--sa-accent-soft)]" : ""
                            }`}
                            title={`${m.fullLabel} — Income: ${money(m.income)} · Expenses: ${money(m.expense)}`}
                          >
                            <div className="flex h-[170px] items-end gap-1.5">
                              <motion.div
                                initial={{ height: 0 }}
                                animate={{ height: incHeight }}
                                transition={{
                                  duration: 0.35,
                                  delay: idx * 0.03,
                                  ease: SA_EASE,
                                }}
                                className="w-3.5 rounded-t-sm md:w-4"
                                style={{
                                  backgroundColor: "var(--sa-success)",
                                  opacity: m.income > 0 ? 0.92 : 0.2,
                                }}
                              />
                              <motion.div
                                initial={{ height: 0 }}
                                animate={{ height: expHeight }}
                                transition={{
                                  duration: 0.35,
                                  delay: idx * 0.03 + 0.04,
                                  ease: SA_EASE,
                                }}
                                className="w-3.5 rounded-t-sm md:w-4"
                                style={{
                                  backgroundColor: "var(--sa-danger)",
                                  opacity: m.expense > 0 ? 0.88 : 0.2,
                                }}
                              />
                            </div>
                            <span
                              className={`sa-num text-[11px] font-medium ${
                                isSelected
                                  ? "text-[var(--sa-accent)]"
                                  : "text-[var(--sa-text-muted)]"
                              }`}
                            >
                              {m.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 rounded-lg border border-dashed border-[var(--sa-border)]">
                    <EmptyState
                      icon={<BarChart3 className="h-5 w-5" />}
                      title="No cashflow data yet"
                      description="Record a tuition payment or manual transaction to populate monthly income and expense comparisons."
                      action={
                        <ActionButton
                          variant="secondary"
                          onClick={openTransactionSheet}
                          icon={<Plus className="h-3.5 w-3.5" />}
                        >
                          Record transaction
                        </ActionButton>
                      }
                    />
                  </div>
                )}
              </section>

              {/* Right 4 cols: Fee Collection + Overdue Alerts */}
              <div className="flex flex-col divide-y divide-[var(--sa-border)] lg:col-span-4">
                {/* Fee Collection Progress */}
                <section className="p-4 md:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-[15px] font-semibold text-[var(--sa-text)]">
                        Fee collection
                      </h2>
                      <p className="mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                        Recovery across all tuition demands
                      </p>
                    </div>
                    <span className="sa-num text-[18px] font-bold text-[var(--sa-text)]">
                      {collectionPct.toFixed(1)}%
                    </span>
                  </div>

                  <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-[var(--sa-surface-subtle)]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${collectionPct}%` }}
                      transition={{ duration: 0.45, ease: SA_EASE }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: "var(--sa-accent)" }}
                    />
                  </div>

                  <dl className="mt-4 space-y-2.5 text-[13px]">
                    <div className="flex items-center justify-between">
                      <dt className="text-[var(--sa-text-muted)]">
                        Total fee demand
                      </dt>
                      <dd className="sa-num font-semibold text-[var(--sa-text)]">
                        {money(totalFeeValue)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-[var(--sa-text-muted)]">
                        Collected fees
                      </dt>
                      <dd
                        className="sa-num font-semibold"
                        style={{ color: "var(--sa-success)" }}
                      >
                        {money(totalFeePaid)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-[var(--sa-text-muted)]">
                        Pending balance
                      </dt>
                      <dd
                        className="sa-num font-semibold"
                        style={{ color: "var(--sa-warning)" }}
                      >
                        {money(outstandingFees)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between border-t border-[var(--sa-border)] pt-2">
                      <dt className="text-[var(--sa-text-muted)]">
                        Calculated late fines
                      </dt>
                      <dd
                        className="sa-num font-semibold"
                        style={{ color: "var(--sa-danger)" }}
                      >
                        {money(outstandingFine)}
                      </dd>
                    </div>
                  </dl>
                </section>

                {/* Overdue Alerts */}
                <section className="flex flex-1 flex-col p-4 md:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-[15px] font-semibold text-[var(--sa-text)]">
                        Overdue alerts
                      </h2>
                      <p className="mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                        Past due date &amp; grace period
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("late-fines")}
                      className="inline-flex min-h-[32px] items-center gap-1 border-0 bg-transparent px-1.5 text-[12.5px] font-medium text-[var(--sa-text-secondary)] transition-colors hover:text-[var(--sa-accent)]"
                    >
                      <span>View all</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {overdueFees.length > 0 ? (
                    <div className="mt-3 divide-y divide-[var(--sa-border)]">
                      {overdueFees.slice(0, 5).map((f) => {
                        const due = Math.max(0, f.totalAmount - f.paidAmount);
                        return (
                          <div
                            key={f.id}
                            className="flex items-center justify-between gap-3 py-2.5 first:pt-1"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-[13.5px] font-medium text-[var(--sa-text)]">
                                {f.studentName}
                              </div>
                              <div className="truncate text-[12px] text-[var(--sa-text-muted)]">
                                {f.batch} · {daysLate(f.dueDate, f.graceDays)}{" "}
                                days late
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <span
                                className="sa-num text-[13px] font-semibold"
                                style={{ color: "var(--sa-danger)" }}
                              >
                                {money(due)}
                              </span>
                              <button
                                type="button"
                                onClick={() => openPaymentSheet(f)}
                                className="inline-flex h-8 items-center rounded-md border border-[var(--sa-border)] bg-[var(--sa-surface)] px-2 text-[12px] font-medium text-[var(--sa-text)] transition-colors hover:bg-[var(--sa-surface-hover)]"
                              >
                                Collect
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mt-2 flex flex-1 items-center">
                      <EmptyState
                        icon={<CheckCircle2 className="h-5 w-5" />}
                        title="No overdue fees"
                        description="All active student tuition records are within due dates."
                      />
                    </div>
                  )}
                </section>
              </div>
            </div>

            {/* Recent Transactions Section */}
            <section className="flex flex-1 flex-col bg-[var(--sa-surface)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sa-border)] px-4 py-3 md:px-5">
                <div>
                  <h2 className="text-[15px] font-semibold text-[var(--sa-text)]">
                    Recent transactions
                  </h2>
                  <p className="text-[12px] text-[var(--sa-text-muted)]">
                    Latest tuition collections and manual cashflow entries
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <ActionButton
                    variant="secondary"
                    onClick={openTransactionSheet}
                    icon={<Plus className="h-3.5 w-3.5" />}
                  >
                    Add entry
                  </ActionButton>
                  <ActionButton
                    variant="ghost"
                    onClick={() => setTab("income-expenses")}
                    icon={<ArrowUpRight className="h-3.5 w-3.5" />}
                  >
                    Full ledger
                  </ActionButton>
                </div>
              </div>

              <TransactionLedger
                transactions={filteredTransactions.slice(0, 8)}
                onDelete={deleteTransaction}
                onAdd={openTransactionSheet}
              />
            </section>
          </div>
        )}

        {/* ================================================================
            TAB 2: TUITION FEES
            ================================================================ */}
        {tab === "fees" && (
          <div className="flex flex-1 flex-col bg-[var(--sa-surface)]">
            <SummaryRow
              items={[
                { label: "Filtered records", value: String(filteredFees.length) },
                {
                  label: "Paid in full",
                  value: String(
                    filteredFees.filter((f) => f.paidAmount >= f.totalAmount)
                      .length
                  ),
                  tone: "success",
                },
                {
                  label: "Partial / Pending",
                  value: String(
                    filteredFees.filter((f) => f.paidAmount < f.totalAmount)
                      .length
                  ),
                  tone: "warning",
                },
                {
                  label: "Filtered due",
                  value: money(
                    filteredFees.reduce(
                      (s, f) => s + Math.max(0, f.totalAmount - f.paidAmount),
                      0
                    )
                  ),
                  tone: "danger",
                },
              ]}
            />

            {filteredFees.length === 0 ? (
              <EmptyState
                icon={<Receipt className="h-5 w-5" />}
                title="No fee records found"
                description={
                  hasActiveFilters
                    ? "Try clearing your search or month filter to view all tuition demands."
                    : "Create your first student tuition fee demand to start tracking collections."
                }
                action={
                  hasActiveFilters ? (
                    <ActionButton variant="secondary" onClick={handleClearFilters}>
                      Clear filters
                    </ActionButton>
                  ) : (
                    <ActionButton
                      variant="primary"
                      onClick={openAddFee}
                      icon={<Plus className="h-4 w-4" />}
                    >
                      Add tuition fee
                    </ActionButton>
                  )
                }
              />
            ) : (
              <>
                {/* Desktop Full-Width Ledger Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                        <th className="px-5 py-3">Student</th>
                        <th className="px-4 py-3">Batch</th>
                        <th className="px-4 py-3">Fee title</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3 text-right">Paid</th>
                        <th className="px-4 py-3 text-right">Due</th>
                        <th className="px-4 py-3">Due date</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--sa-border)] text-[13.5px]">
                      {filteredFees.map((f) => {
                        const due = Math.max(0, f.totalAmount - f.paidAmount);
                        const statusLabel =
                          due === 0
                            ? "Paid"
                            : f.paidAmount > 0
                              ? "Partial"
                              : "Pending";
                        const statusTone =
                          due === 0
                            ? "success"
                            : f.paidAmount > 0
                              ? "info"
                              : "warning";

                        return (
                          <tr
                            key={f.id}
                            className="transition-colors hover:bg-[var(--sa-surface-hover)]"
                          >
                            <td className="px-5 py-3">
                              <div className="font-medium text-[var(--sa-text)]">
                                {f.studentName}
                              </div>
                              <div className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                                {f.admissionNo || "No registration no."}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-[var(--sa-text-secondary)]">
                              {f.batch}
                            </td>
                            <td className="px-4 py-3 text-[var(--sa-text)]">
                              {f.feeTitle}
                            </td>
                            <td className="sa-num px-4 py-3 text-right font-medium text-[var(--sa-text)]">
                              {money(f.totalAmount)}
                            </td>
                            <td
                              className="sa-num px-4 py-3 text-right font-medium"
                              style={{ color: "var(--sa-success)" }}
                            >
                              {money(f.paidAmount)}
                            </td>
                            <td
                              className="sa-num px-4 py-3 text-right font-semibold"
                              style={{
                                color:
                                  due > 0
                                    ? "var(--sa-warning)"
                                    : "var(--sa-text-muted)",
                              }}
                            >
                              {money(due)}
                            </td>
                            <td className="sa-num px-4 py-3 text-[12.5px] text-[var(--sa-text-secondary)]">
                              {f.dueDate}
                            </td>
                            <td className="px-4 py-3">
                              <StatusIndicator
                                label={statusLabel}
                                tone={statusTone}
                              />
                            </td>
                            <td className="px-5 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                {due > 0 && (
                                  <ActionButton
                                    variant="secondary"
                                    onClick={() => openPaymentSheet(f)}
                                    icon={<IndianRupee className="h-3.5 w-3.5" />}
                                    className="px-2.5 text-[12px]"
                                  >
                                    Collect
                                  </ActionButton>
                                )}
                                <button
                                  type="button"
                                  onClick={() => editFee(f)}
                                  title="Edit fee"
                                  aria-label={`Edit ${f.studentName} fee`}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteFee(f)}
                                  title="Delete fee"
                                  aria-label={`Delete ${f.studentName} fee`}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Full-Bleed Record Cards */}
                <div className="divide-y divide-[var(--sa-border)] md:hidden">
                  {filteredFees.map((f) => {
                    const due = Math.max(0, f.totalAmount - f.paidAmount);
                    const statusLabel =
                      due === 0
                        ? "Paid"
                        : f.paidAmount > 0
                          ? "Partial"
                          : "Pending";
                    const statusTone =
                      due === 0
                        ? "success"
                        : f.paidAmount > 0
                          ? "info"
                          : "warning";

                    return (
                      <article key={f.id} className="space-y-3 px-4 py-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                              {f.studentName}
                            </h3>
                            <p className="mt-0.5 truncate text-[12px] text-[var(--sa-text-muted)]">
                              {f.batch} · {f.feeTitle}
                              {f.admissionNo ? ` · ${f.admissionNo}` : ""}
                            </p>
                          </div>
                          <StatusIndicator
                            label={statusLabel}
                            tone={statusTone}
                          />
                        </div>

                        <div className="grid grid-cols-3 divide-x divide-[var(--sa-border)] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/60">
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Total
                            </div>
                            <div className="sa-num text-[13px] font-semibold text-[var(--sa-text)]">
                              {money(f.totalAmount)}
                            </div>
                          </div>
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Paid
                            </div>
                            <div
                              className="sa-num text-[13px] font-semibold"
                              style={{ color: "var(--sa-success)" }}
                            >
                              {money(f.paidAmount)}
                            </div>
                          </div>
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Due
                            </div>
                            <div
                              className="sa-num text-[13px] font-semibold"
                              style={{
                                color:
                                  due > 0
                                    ? "var(--sa-warning)"
                                    : "var(--sa-text-muted)",
                              }}
                            >
                              {money(due)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="sa-num text-[12px] text-[var(--sa-text-muted)]">
                            Due {f.dueDate}
                          </span>
                          <div className="flex items-center gap-2">
                            {due > 0 && (
                              <ActionButton
                                variant="primary"
                                onClick={() => openPaymentSheet(f)}
                                icon={<IndianRupee className="h-3.5 w-3.5" />}
                                className="min-h-[44px] px-3"
                              >
                                Collect
                              </ActionButton>
                            )}
                            <ActionButton
                              variant="secondary"
                              onClick={() => editFee(f)}
                              aria-label={`Edit ${f.studentName} fee`}
                              className="min-h-[44px] min-w-[44px] px-0"
                            >
                              <Pencil className="h-4 w-4" />
                            </ActionButton>
                            <ActionButton
                              variant="secondary"
                              onClick={() => deleteFee(f)}
                              aria-label={`Delete ${f.studentName} fee`}
                              className="min-h-[44px] min-w-[44px] px-0 text-[var(--sa-danger)]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </ActionButton>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* ================================================================
            TAB 3: LATE FINES
            ================================================================ */}
        {tab === "late-fines" && (
          <div className="flex flex-1 flex-col bg-[var(--sa-surface)]">
            <SummaryRow
              items={[
                {
                  label: "Overdue students",
                  value: String(filteredOverdueFees.length),
                  tone: "warning",
                },
                {
                  label: "Pending fee principal",
                  value: money(
                    filteredOverdueFees.reduce(
                      (s, f) => s + Math.max(0, f.totalAmount - f.paidAmount),
                      0
                    )
                  ),
                },
                {
                  label: "Calculated late fines",
                  value: money(
                    filteredOverdueFees.reduce((s, f) => s + lateFine(f), 0)
                  ),
                  tone: "danger",
                },
              ]}
            />

            {filteredOverdueFees.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="No overdue late fines"
                description="Overdue tuition records past their due date and grace period will appear here automatically."
              />
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                        <th className="px-5 py-3">Student</th>
                        <th className="px-4 py-3">Registration no.</th>
                        <th className="px-4 py-3">Batch</th>
                        <th className="px-4 py-3">Due date</th>
                        <th className="px-4 py-3">Late days</th>
                        <th className="px-4 py-3 text-right">Pending fee</th>
                        <th className="px-4 py-3 text-right">Fine / day</th>
                        <th className="px-4 py-3 text-right">Total fine</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--sa-border)] text-[13.5px]">
                      {filteredOverdueFees.map((f) => {
                        const lateCount = daysLate(f.dueDate, f.graceDays);
                        const pending = Math.max(
                          0,
                          f.totalAmount - f.paidAmount
                        );
                        return (
                          <tr
                            key={f.id}
                            className="transition-colors hover:bg-[var(--sa-surface-hover)]"
                          >
                            <td className="px-5 py-3">
                              <div className="font-medium text-[var(--sa-text)]">
                                {f.studentName}
                              </div>
                              <div className="text-[12px] text-[var(--sa-text-muted)]">
                                {f.feeTitle}
                              </div>
                            </td>
                            <td className="sa-num px-4 py-3 text-[12.5px] text-[var(--sa-text-secondary)]">
                              {f.admissionNo || "—"}
                            </td>
                            <td className="px-4 py-3 text-[var(--sa-text-secondary)]">
                              {f.batch}
                            </td>
                            <td className="sa-num px-4 py-3 text-[12.5px] text-[var(--sa-text-secondary)]">
                              {f.dueDate}
                            </td>
                            <td className="px-4 py-3">
                              <StatusIndicator
                                label={`${lateCount} days`}
                                tone="danger"
                              />
                            </td>
                            <td className="sa-num px-4 py-3 text-right font-medium text-[var(--sa-text)]">
                              {money(pending)}
                            </td>
                            <td className="sa-num px-4 py-3 text-right text-[var(--sa-text-secondary)]">
                              {money(f.finePerDay)}
                            </td>
                            <td
                              className="sa-num px-4 py-3 text-right font-semibold"
                              style={{ color: "var(--sa-danger)" }}
                            >
                              {money(lateFine(f))}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <ActionButton
                                variant="secondary"
                                onClick={() => openPaymentSheet(f)}
                                icon={<IndianRupee className="h-3.5 w-3.5" />}
                                className="px-2.5 text-[12px]"
                              >
                                Collect
                              </ActionButton>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Overdue Cards */}
                <div className="divide-y divide-[var(--sa-border)] md:hidden">
                  {filteredOverdueFees.map((f) => {
                    const lateCount = daysLate(f.dueDate, f.graceDays);
                    const pending = Math.max(0, f.totalAmount - f.paidAmount);
                    return (
                      <article key={f.id} className="space-y-3 px-4 py-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                              {f.studentName}
                            </h3>
                            <p className="mt-0.5 truncate text-[12px] text-[var(--sa-text-muted)]">
                              {f.batch} · {f.feeTitle}
                            </p>
                          </div>
                          <StatusIndicator
                            label={`${lateCount} days late`}
                            tone="danger"
                          />
                        </div>

                        <div className="grid grid-cols-3 divide-x divide-[var(--sa-border)] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/60">
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Pending
                            </div>
                            <div className="sa-num text-[13px] font-semibold text-[var(--sa-text)]">
                              {money(pending)}
                            </div>
                          </div>
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Fine / day
                            </div>
                            <div className="sa-num text-[13px] font-medium text-[var(--sa-text-secondary)]">
                              {money(f.finePerDay)}
                            </div>
                          </div>
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Total fine
                            </div>
                            <div
                              className="sa-num text-[13px] font-semibold"
                              style={{ color: "var(--sa-danger)" }}
                            >
                              {money(lateFine(f))}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="sa-num text-[12px] text-[var(--sa-text-muted)]">
                            Due {f.dueDate}
                          </span>
                          <ActionButton
                            variant="primary"
                            onClick={() => openPaymentSheet(f)}
                            icon={<IndianRupee className="h-3.5 w-3.5" />}
                            className="min-h-[44px] px-3"
                          >
                            Collect fee
                          </ActionButton>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}

            <div className="mt-auto border-t border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/50 px-4 py-3 text-[12px] text-[var(--sa-text-muted)] md:px-5">
              Fine is calculated as days after due date and grace period × daily
              fine. This view displays calculated fines; fine payments are not
              collected separately yet.
            </div>
          </div>
        )}

        {/* ================================================================
            TAB 4: INCOME & EXPENSES
            ================================================================ */}
        {tab === "income-expenses" && (
          <div className="flex flex-1 flex-col bg-[var(--sa-surface)]">
            <SummaryRow
              items={[
                {
                  label: "Filtered income",
                  value: money(
                    filteredTransactions
                      .filter((t) => t.type === "income")
                      .reduce((s, t) => s + t.amount, 0)
                  ),
                  tone: "success",
                },
                {
                  label: "Filtered expense",
                  value: money(
                    filteredTransactions
                      .filter((t) => t.type === "expense")
                      .reduce((s, t) => s + t.amount, 0)
                  ),
                  tone: "danger",
                },
                {
                  label: "Net cashflow",
                  value: money(
                    filteredTransactions.reduce(
                      (s, t) =>
                        s + (t.type === "income" ? t.amount : -t.amount),
                      0
                    )
                  ),
                },
                {
                  label: "Transactions",
                  value: String(filteredTransactions.length),
                },
              ]}
            />

            <TransactionLedger
              transactions={filteredTransactions}
              onDelete={deleteTransaction}
              onAdd={openTransactionSheet}
              hasFilters={hasActiveFilters}
              onClearFilters={handleClearFilters}
            />
          </div>
        )}

        {/* ================================================================
            TAB 5: ACCOUNTING LEDGER
            ================================================================ */}
        {tab === "accounting" && (
          <div className="flex flex-1 flex-col bg-[var(--sa-surface)]">
            <SummaryRow
              items={[
                {
                  label: "Total debit",
                  value: money(
                    filteredAccounts
                      .filter((a) => a.type === "debit")
                      .reduce((s, a) => s + a.amount, 0)
                  ),
                  tone: "danger",
                },
                {
                  label: "Total credit",
                  value: money(
                    filteredAccounts
                      .filter((a) => a.type === "credit")
                      .reduce((s, a) => s + a.amount, 0)
                  ),
                  tone: "success",
                },
                {
                  label: "Net movement",
                  value: money(
                    filteredAccounts.reduce(
                      (s, a) =>
                        s + (a.type === "credit" ? a.amount : -a.amount),
                      0
                    )
                  ),
                },
                {
                  label: "Entries",
                  value: String(filteredAccounts.length),
                },
              ]}
            />

            {filteredAccounts.length === 0 ? (
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="No accounting entries found"
                description={
                  hasActiveFilters
                    ? "No ledger entries match the current filter."
                    : "Record your first manual debit or credit ledger entry."
                }
                action={
                  hasActiveFilters ? (
                    <ActionButton variant="secondary" onClick={handleClearFilters}>
                      Clear filters
                    </ActionButton>
                  ) : (
                    <ActionButton
                      variant="primary"
                      onClick={openAccountSheet}
                      icon={<Plus className="h-4 w-4" />}
                    >
                      Add ledger entry
                    </ActionButton>
                  )
                }
              />
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                        <th className="px-5 py-3">Date</th>
                        <th className="px-4 py-3">Account</th>
                        <th className="px-4 py-3">Description</th>
                        <th className="px-4 py-3">Reference</th>
                        <th className="px-4 py-3 text-right">Debit</th>
                        <th className="px-4 py-3 text-right">Credit</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--sa-border)] text-[13.5px]">
                      {filteredAccounts.map((a) => (
                        <tr
                          key={a.id}
                          className="transition-colors hover:bg-[var(--sa-surface-hover)]"
                        >
                          <td className="sa-num px-5 py-3 text-[12.5px] text-[var(--sa-text-secondary)]">
                            {a.date}
                          </td>
                          <td className="px-4 py-3 font-medium text-[var(--sa-text)]">
                            {a.account}
                          </td>
                          <td className="px-4 py-3 text-[var(--sa-text-secondary)]">
                            {a.description}
                          </td>
                          <td className="sa-num px-4 py-3 text-[12.5px] text-[var(--sa-text-muted)]">
                            {a.reference || "—"}
                          </td>
                          <td
                            className="sa-num px-4 py-3 text-right font-semibold"
                            style={{
                              color:
                                a.type === "debit"
                                  ? "var(--sa-danger)"
                                  : "var(--sa-text-muted)",
                            }}
                          >
                            {a.type === "debit" ? money(a.amount) : "—"}
                          </td>
                          <td
                            className="sa-num px-4 py-3 text-right font-semibold"
                            style={{
                              color:
                                a.type === "credit"
                                  ? "var(--sa-success)"
                                  : "var(--sa-text-muted)",
                            }}
                          >
                            {a.type === "credit" ? money(a.amount) : "—"}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => deleteAccount(a)}
                              title="Delete entry"
                              aria-label={`Delete ${a.account} entry`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Ledger Cards */}
                <div className="divide-y divide-[var(--sa-border)] md:hidden">
                  {filteredAccounts.map((a) => (
                    <article key={a.id} className="space-y-2.5 px-4 py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-[14px] font-semibold text-[var(--sa-text)]">
                            {a.account}
                          </h3>
                          <p className="mt-0.5 text-[12.5px] text-[var(--sa-text-secondary)]">
                            {a.description}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <div
                            className="sa-num text-[14px] font-semibold"
                            style={{
                              color:
                                a.type === "credit"
                                  ? "var(--sa-success)"
                                  : "var(--sa-danger)",
                            }}
                          >
                            {a.type === "credit" ? "Cr " : "Dr "}
                            {money(a.amount)}
                          </div>
                          <div className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                            {a.date}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="sa-num text-[12px] text-[var(--sa-text-muted)]">
                          {a.reference ? `Ref: ${a.reference}` : "Manual entry"}
                        </span>
                        <ActionButton
                          variant="secondary"
                          onClick={() => deleteAccount(a)}
                          aria-label={`Delete ${a.account} entry`}
                          className="min-h-[44px] min-w-[44px] px-0 text-[var(--sa-danger)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </ActionButton>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}

            <div className="mt-auto border-t border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/50 px-4 py-3 text-[12px] text-[var(--sa-text-muted)] md:px-5">
              Ledger entries are manual and are not automatically posted from
              fee payments or expenses, keeping manual bookkeeping separate and
              preventing duplicate posting.
            </div>
          </div>
        )}
      </AdminTabPanel>

      {/* ==================================================================
          SHEET 1: ADD / EDIT TUITION FEE
          ================================================================== */}
      <AdaptiveSheet
        open={feeModal}
        onClose={() => setFeeModal(false)}
        title={editingFee ? "Edit fee record" : "Add tuition fee"}
        subtitle={
          editingFee
            ? `Updating fee demand for ${editingFee.studentName}`
            : "Create a student tuition demand with optional daily late fine rules"
        }
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => setFeeModal(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="finance-fee-form"
              variant="primary"
            >
              {editingFee ? "Save changes" : "Save fee record"}
            </ActionButton>
          </div>
        }
      >
        <form id="finance-fee-form" onSubmit={saveFee} className="space-y-4">
          {formError && <FormErrorBanner message={formError} />}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Student name *</label>
              <input
                required
                className={INPUT_CLASS}
                value={feeForm.studentName}
                onChange={(e) =>
                  setFeeForm({ ...feeForm, studentName: e.target.value })
                }
                placeholder="Student full name"
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Registration number</label>
              <input
                className={`${INPUT_CLASS} sa-num`}
                value={feeForm.admissionNo}
                onChange={(e) =>
                  setFeeForm({ ...feeForm, admissionNo: e.target.value })
                }
                placeholder="Optional ID"
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Batch / Class *</label>
              <input
                required
                className={INPUT_CLASS}
                value={feeForm.batch}
                onChange={(e) =>
                  setFeeForm({ ...feeForm, batch: e.target.value })
                }
                placeholder="e.g. Primary III"
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Fee title *</label>
              <input
                required
                className={INPUT_CLASS}
                value={feeForm.feeTitle}
                onChange={(e) =>
                  setFeeForm({ ...feeForm, feeTitle: e.target.value })
                }
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Total fee amount (₹) *</label>
              <input
                required
                type="number"
                min="1"
                step="0.01"
                className={`${INPUT_CLASS} sa-num`}
                value={feeForm.totalAmount}
                onChange={(e) =>
                  setFeeForm({ ...feeForm, totalAmount: e.target.value })
                }
                placeholder="0.00"
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Due date *</label>
              <input
                required
                type="date"
                className={`${INPUT_CLASS} sa-num`}
                value={feeForm.dueDate}
                onChange={(e) =>
                  setFeeForm({ ...feeForm, dueDate: e.target.value })
                }
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Late fine per day (₹)</label>
              <input
                type="number"
                min="0"
                className={`${INPUT_CLASS} sa-num`}
                value={feeForm.finePerDay}
                onChange={(e) =>
                  setFeeForm({ ...feeForm, finePerDay: e.target.value })
                }
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Grace period (days)</label>
              <input
                type="number"
                min="0"
                className={`${INPUT_CLASS} sa-num`}
                value={feeForm.graceDays}
                onChange={(e) =>
                  setFeeForm({ ...feeForm, graceDays: e.target.value })
                }
              />
            </div>
          </div>
        </form>
      </AdaptiveSheet>

      {/* ==================================================================
          SHEET 2: RECORD FEE PAYMENT
          ================================================================== */}
      <AdaptiveSheet
        open={Boolean(paymentModal)}
        onClose={() => setPaymentModal(null)}
        title="Record fee payment"
        subtitle={
          paymentModal
            ? `${paymentModal.studentName} · ${paymentModal.feeTitle}`
            : undefined
        }
        width="sm"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => setPaymentModal(null)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="finance-payment-form"
              variant="primary"
              icon={<CheckCircle2 className="h-4 w-4" />}
            >
              Save payment
            </ActionButton>
          </div>
        }
      >
        {paymentModal && (() => {
          const due = Math.max(
            0,
            paymentModal.totalAmount - paymentModal.paidAmount
          );
          return (
            <form
              id="finance-payment-form"
              onSubmit={recordPayment}
              className="space-y-4"
            >
              {formError && <FormErrorBanner message={formError} />}

              <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] p-3.5">
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-semibold text-[var(--sa-text)]">
                    {paymentModal.studentName}
                  </div>
                  <div className="text-[12px] text-[var(--sa-text-muted)]">
                    {paymentModal.batch} · Paid {money(paymentModal.paidAmount)}{" "}
                    of {money(paymentModal.totalAmount)}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-[11px] text-[var(--sa-text-muted)]">
                    Outstanding
                  </div>
                  <div
                    className="sa-num text-[16px] font-bold"
                    style={{ color: "var(--sa-warning)" }}
                  >
                    {money(due)}
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-[12px] font-medium text-[var(--sa-text-secondary)]">
                    Payment amount (₹) *
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setPaymentForm({
                          ...paymentForm,
                          amount: String(Math.max(1, Math.round(due / 2))),
                        })
                      }
                      className="rounded border border-[var(--sa-border)] bg-[var(--sa-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)]"
                    >
                      50%
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPaymentForm({ ...paymentForm, amount: String(due) })
                      }
                      className="rounded border border-[var(--sa-border)] bg-[var(--sa-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--sa-text-secondary)] hover:bg-[var(--sa-surface-hover)]"
                    >
                      Full due
                    </button>
                  </div>
                </div>
                <input
                  required
                  type="number"
                  min="1"
                  max={due}
                  step="0.01"
                  className={`${INPUT_CLASS} sa-num`}
                  value={paymentForm.amount}
                  onChange={(e) =>
                    setPaymentForm({ ...paymentForm, amount: e.target.value })
                  }
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS}>Payment date *</label>
                  <input
                    required
                    type="date"
                    className={`${INPUT_CLASS} sa-num`}
                    value={paymentForm.date}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, date: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Payment method</label>
                  <select
                    className={INPUT_CLASS}
                    value={paymentForm.method}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, method: e.target.value })
                    }
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>
                  Reference / Transaction ID
                </label>
                <input
                  className={`${INPUT_CLASS} sa-num`}
                  value={paymentForm.reference}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      reference: e.target.value,
                    })
                  }
                  placeholder="Optional receipt or UPI reference"
                />
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 p-3 text-[12px] leading-relaxed text-[var(--sa-text-muted)]">
                <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sa-text-secondary)]" />
                <span>
                  Gateway mode is a placeholder. No live payment is processed
                  until a payment provider is integrated.
                </span>
              </div>
            </form>
          );
        })()}
      </AdaptiveSheet>

      {/* ==================================================================
          SHEET 3: ADD INCOME / EXPENSE TRANSACTION
          ================================================================== */}
      <AdaptiveSheet
        open={transactionModal}
        onClose={() => setTransactionModal(false)}
        title="Add income / expense"
        subtitle="Record a manual cashflow transaction"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => setTransactionModal(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="finance-tx-form"
              variant="primary"
            >
              Save transaction
            </ActionButton>
          </div>
        }
      >
        <form
          id="finance-tx-form"
          onSubmit={saveTransaction}
          className="space-y-4"
        >
          {formError && <FormErrorBanner message={formError} />}

          <div>
            <label className={LABEL_CLASS}>Transaction type</label>
            <SegmentedTabs
              layoutId="finance-tx-modal-type"
              value={transactionForm.type}
              onChange={(nextType) =>
                setTransactionForm({
                  ...transactionForm,
                  type: nextType,
                  category:
                    nextType === "income" ? "Other Income" : "Office Expense",
                })
              }
              options={[
                {
                  id: "income",
                  label: "Income",
                  icon: <TrendingUp className="h-3.5 w-3.5" />,
                },
                {
                  id: "expense",
                  label: "Expense",
                  icon: <TrendingDown className="h-3.5 w-3.5" />,
                },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Category</label>
              <select
                className={INPUT_CLASS}
                value={transactionForm.category}
                onChange={(e) =>
                  setTransactionForm({
                    ...transactionForm,
                    category: e.target.value,
                  })
                }
              >
                {(transactionForm.type === "income"
                  ? INCOME_CATEGORIES
                  : EXPENSE_CATEGORIES
                ).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Amount (₹) *</label>
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                className={`${INPUT_CLASS} sa-num`}
                value={transactionForm.amount}
                onChange={(e) =>
                  setTransactionForm({
                    ...transactionForm,
                    amount: e.target.value,
                  })
                }
                placeholder="0.00"
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Date *</label>
              <input
                required
                type="date"
                className={`${INPUT_CLASS} sa-num`}
                value={transactionForm.date}
                onChange={(e) =>
                  setTransactionForm({
                    ...transactionForm,
                    date: e.target.value,
                  })
                }
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Payment method</label>
              <select
                className={INPUT_CLASS}
                value={transactionForm.method}
                onChange={(e) =>
                  setTransactionForm({
                    ...transactionForm,
                    method: e.target.value,
                  })
                }
              >
                {MANUAL_TX_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Description *</label>
            <input
              required
              className={INPUT_CLASS}
              value={transactionForm.description}
              onChange={(e) =>
                setTransactionForm({
                  ...transactionForm,
                  description: e.target.value,
                })
              }
              placeholder="Enter transaction details"
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>Reference number</label>
            <input
              className={`${INPUT_CLASS} sa-num`}
              value={transactionForm.reference}
              onChange={(e) =>
                setTransactionForm({
                  ...transactionForm,
                  reference: e.target.value,
                })
              }
              placeholder="Optional voucher or bill no."
            />
          </div>
        </form>
      </AdaptiveSheet>

      {/* ==================================================================
          SHEET 4: ADD ACCOUNTING ENTRY
          ================================================================== */}
      <AdaptiveSheet
        open={accountModal}
        onClose={() => setAccountModal(false)}
        title="Add accounting entry"
        subtitle="Record a manual debit or credit journal entry"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => setAccountModal(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="finance-account-form"
              variant="primary"
            >
              Save entry
            </ActionButton>
          </div>
        }
      >
        <form
          id="finance-account-form"
          onSubmit={saveAccountEntry}
          className="space-y-4"
        >
          {formError && <FormErrorBanner message={formError} />}

          <div>
            <label className={LABEL_CLASS}>Entry type</label>
            <SegmentedTabs
              layoutId="finance-acct-modal-type"
              value={accountForm.type}
              onChange={(nextType) =>
                setAccountForm({ ...accountForm, type: nextType })
              }
              options={[
                { id: "debit", label: "Debit (Dr)" },
                { id: "credit", label: "Credit (Cr)" },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Date *</label>
              <input
                required
                type="date"
                className={`${INPUT_CLASS} sa-num`}
                value={accountForm.date}
                onChange={(e) =>
                  setAccountForm({ ...accountForm, date: e.target.value })
                }
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Account</label>
              <select
                className={INPUT_CLASS}
                value={accountForm.account}
                onChange={(e) =>
                  setAccountForm({ ...accountForm, account: e.target.value })
                }
              >
                {ACCOUNT_OPTIONS.map((acct) => (
                  <option key={acct} value={acct}>
                    {acct}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Amount (₹) *</label>
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                className={`${INPUT_CLASS} sa-num`}
                value={accountForm.amount}
                onChange={(e) =>
                  setAccountForm({ ...accountForm, amount: e.target.value })
                }
                placeholder="0.00"
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Description *</label>
            <input
              required
              className={INPUT_CLASS}
              value={accountForm.description}
              onChange={(e) =>
                setAccountForm({ ...accountForm, description: e.target.value })
              }
              placeholder="Ledger narration or note"
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>Reference</label>
            <input
              className={`${INPUT_CLASS} sa-num`}
              value={accountForm.reference}
              onChange={(e) =>
                setAccountForm({ ...accountForm, reference: e.target.value })
              }
              placeholder="Optional journal reference"
            />
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 p-3 text-[12px] leading-relaxed text-[var(--sa-text-muted)]">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sa-text-secondary)]" />
            <span>
              Manual ledger entry. Debit and credit entries are tracked
              separately from automated tuition fee transactions.
            </span>
          </div>
        </form>
      </AdaptiveSheet>
    </AdminWorkspace>
  );
}

/* ============================================================================
   SUB-COMPONENTS
   ============================================================================ */

function SummaryRow({
  items,
}: {
  items: {
    label: string;
    value: string;
    tone?: "default" | "success" | "warning" | "danger";
  }[];
}) {
  const colsClass =
    items.length === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2 md:grid-cols-4";

  const colorMap = {
    default: "var(--sa-text)",
    success: "var(--sa-success)",
    warning: "var(--sa-warning)",
    danger: "var(--sa-danger)",
  };

  return (
    <div
      className={`grid w-full border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/40 ${colsClass}`}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className="flex items-baseline justify-between gap-2 border-b border-r border-[var(--sa-border)] px-4 py-2.5 last:border-r-0 md:border-b-0 md:px-5"
        >
          <span className="truncate text-[12px] text-[var(--sa-text-muted)]">
            {item.label}
          </span>
          <span
            className="sa-num shrink-0 text-[13.5px] font-semibold"
            style={{ color: colorMap[item.tone || "default"] }}
          >
            {item.value}
          </span>
        </div>
      ))}
    </div>
  );
}

function FormErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-center gap-2 rounded-lg border border-[var(--sa-danger)]/30 bg-[var(--sa-danger-soft)] px-3 py-2.5 text-[12.5px] font-medium text-[var(--sa-danger)]"
    >
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function TransactionLedger({
  transactions,
  onDelete,
  onAdd,
  hasFilters = false,
  onClearFilters,
}: {
  transactions: Transaction[];
  onDelete: (transaction: Transaction) => void;
  onAdd: () => void;
  hasFilters?: boolean;
  onClearFilters?: () => void;
}) {
  if (transactions.length === 0) {
    return (
      <EmptyState
        icon={<ArrowLeftRight className="h-5 w-5" />}
        title="No transactions found"
        description={
          hasFilters
            ? "No cashflow records match your current search or month filter."
            : "Fee payments and manual income or expense records will appear here."
        }
        action={
          hasFilters && onClearFilters ? (
            <ActionButton variant="secondary" onClick={onClearFilters}>
              Clear filters
            </ActionButton>
          ) : (
            <ActionButton
              variant="primary"
              onClick={onAdd}
              icon={<Plus className="h-4 w-4" />}
            >
              Add transaction
            </ActionButton>
          )
        }
      />
    );
  }

  return (
    <>
      {/* Desktop Table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
              <th className="px-5 py-3">Date</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Description</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--sa-border)] text-[13.5px]">
            {transactions.map((t) => (
              <tr
                key={t.id}
                className="transition-colors hover:bg-[var(--sa-surface-hover)]"
              >
                <td className="sa-num px-5 py-3 text-[12.5px] text-[var(--sa-text-secondary)]">
                  {t.date}
                </td>
                <td className="px-4 py-3">
                  <StatusIndicator
                    label={t.type === "income" ? "Income" : "Expense"}
                    tone={t.type === "income" ? "success" : "danger"}
                  />
                </td>
                <td className="px-4 py-3 text-[var(--sa-text-secondary)]">
                  {t.category}
                </td>
                <td className="px-4 py-3">
                  <div className="font-medium text-[var(--sa-text)]">
                    {t.description}
                  </div>
                  {t.reference && (
                    <div className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                      {t.reference}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-[var(--sa-text-secondary)]">
                  {t.method}
                </td>
                <td
                  className="sa-num px-4 py-3 text-right font-semibold"
                  style={{
                    color:
                      t.type === "income"
                        ? "var(--sa-success)"
                        : "var(--sa-danger)",
                  }}
                >
                  {t.type === "income" ? "+" : "-"}
                  {money(t.amount)}
                </td>
                <td className="px-5 py-3 text-right">
                  {t.source === "manual" ? (
                    <button
                      type="button"
                      onClick={() => onDelete(t)}
                      title="Delete transaction"
                      aria-label={`Delete ${t.description}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : (
                    <span className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                      Auto · Fee
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Record Cards */}
      <div className="divide-y divide-[var(--sa-border)] md:hidden">
        {transactions.map((t) => (
          <article key={t.id} className="space-y-2 px-4 py-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-[14px] font-medium text-[var(--sa-text)]">
                  {t.description}
                </h3>
                <p className="mt-0.5 text-[12px] text-[var(--sa-text-muted)]">
                  {t.category} · {t.method}
                  {t.reference ? ` · ${t.reference}` : ""}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <div
                  className="sa-num text-[14px] font-semibold"
                  style={{
                    color:
                      t.type === "income"
                        ? "var(--sa-success)"
                        : "var(--sa-danger)",
                  }}
                >
                  {t.type === "income" ? "+" : "-"}
                  {money(t.amount)}
                </div>
                <div className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                  {t.date}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <StatusIndicator
                label={t.type === "income" ? "Income" : "Expense"}
                tone={t.type === "income" ? "success" : "danger"}
              />
              {t.source === "manual" ? (
                <ActionButton
                  variant="secondary"
                  onClick={() => onDelete(t)}
                  aria-label={`Delete ${t.description}`}
                  className="min-h-[44px] min-w-[44px] px-0 text-[var(--sa-danger)]"
                >
                  <Trash2 className="h-4 w-4" />
                </ActionButton>
              ) : (
                <span className="text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                  Auto · Fee
                </span>
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
