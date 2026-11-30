
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Wallet, TrendingUp, TrendingDown, Clock, IndianRupee,
  Plus, Search, CalendarDays, Download, Trash2, Pencil,
  CreditCard, BookOpen, AlertTriangle, X,
  ArrowUpRight, RefreshCw, FileText, CheckCircle2
} from "lucide-react";
import styles from "./finance-accounting.module.css";

type Tab = "overview" | "fees" | "late-fines" | "income-expenses" | "accounting";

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

function readStore<T,>(key: string): T[] {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : [];
  } catch {
    return [];
  }
}

function saveStore<T,>(key: string, value: T[]) {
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
      row.map((cell) =>
        `"${String(cell ?? "").replace(/"/g, '""')}"`
      ).join(",")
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
  const [tab, setTab] = useState<Tab>("overview");
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<AccountEntry[]>([]);
  const [ready, setReady] = useState(false);

  const [month, setMonth] = useState("");
  const [search, setSearch] = useState("");
  const [feeModal, setFeeModal] = useState(false);
  const [paymentModal, setPaymentModal] = useState<FeeRecord | null>(null);
  const [transactionModal, setTransactionModal] = useState(false);
  const [accountModal, setAccountModal] = useState(false);
  const [editingFee, setEditingFee] = useState<FeeRecord | null>(null);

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

  useEffect(() => {
    setFees(readStore<FeeRecord>(STORAGE.fees));
    setTransactions(readStore<Transaction>(STORAGE.transactions));
    setAccounts(readStore<AccountEntry>(STORAGE.accounts));
    setReady(true);
  }, []);

  function updateFees(next: FeeRecord[]) {
    setFees(next);
    saveStore(STORAGE.fees, next);
  }

  function updateTransactions(next: Transaction[]) {
    setTransactions(next);
    saveStore(STORAGE.transactions, next);
  }

  function updateAccounts(next: AccountEntry[]) {
    setAccounts(next);
    saveStore(STORAGE.accounts, next);
  }

  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  const totalFeeValue = fees.reduce(
    (sum, f) => sum + f.totalAmount,
    0
  );

  const totalFeePaid = fees.reduce(
    (sum, f) => sum + f.paidAmount,
    0
  );

  const outstandingFees = fees.reduce(
    (sum, f) => sum + Math.max(0, f.totalAmount - f.paidAmount),
    0
  );

  const outstandingFine = fees.reduce(
    (sum, f) => sum + lateFine(f),
    0
  );

  const netBalance = totalIncome - totalExpense;

  const overdueFees = fees.filter(
    (f) =>
      f.totalAmount > f.paidAmount &&
      daysLate(f.dueDate, f.graceDays) > 0
  );

  const filteredTransactions = transactions.filter((t) => {
    const matchesMonth = !month || monthKey(t.date) === month;
    const query = search.toLowerCase();

    const matchesSearch =
      !query ||
      [t.description, t.category, t.reference, t.method]
        .some((v) => v.toLowerCase().includes(query));

    return matchesMonth && matchesSearch;
  });

  const filteredFees = fees.filter((f) => {
    const matchesMonth = !month || monthKey(f.dueDate) === month;
    const query = search.toLowerCase();

    return (
      matchesMonth &&
      (!query ||
        [f.studentName, f.admissionNo, f.batch, f.feeTitle]
          .some((v) => v.toLowerCase().includes(query)))
    );
  });

  const filteredAccounts = accounts.filter((a) => {
    const matchesMonth = !month || monthKey(a.date) === month;
    const query = search.toLowerCase();

    return (
      matchesMonth &&
      (!query ||
        [a.account, a.description, a.reference]
          .some((v) => v.toLowerCase().includes(query)))
    );
  });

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
          label: new Date(`${key}-01T00:00:00`).toLocaleDateString(
            "en-IN",
            { month: "short" }
          ),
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

  const monthIncome = transactions
    .filter(
      (t) =>
        t.type === "income" &&
        (!month || monthKey(t.date) === month)
    )
    .reduce((sum, t) => sum + t.amount, 0);

  const monthExpense = transactions
    .filter(
      (t) =>
        t.type === "expense" &&
        (!month || monthKey(t.date) === month)
    )
    .reduce((sum, t) => sum + t.amount, 0);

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
  }

  function saveFee(e: React.FormEvent) {
    e.preventDefault();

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
      alert("Please enter valid fee and student details.");
      return;
    }

    const record: FeeRecord = {
      id: editingFee?.id || makeId(),
      studentName: feeForm.studentName.trim(),
      admissionNo: feeForm.admissionNo.trim(),
      batch: feeForm.batch.trim(),
      feeTitle: feeForm.feeTitle.trim(),
      totalAmount: amount,
      paidAmount: editingFee?.paidAmount || 0,
      dueDate: feeForm.dueDate,
      finePerDay: fine,
      graceDays: grace,
      createdAt: editingFee?.createdAt || new Date().toISOString(),
    };

    updateFees(
      editingFee
        ? fees.map((f) => (f.id === record.id ? record : f))
        : [record, ...fees]
    );

    setFeeModal(false);
    resetFeeForm();
  }

  function editFee(fee: FeeRecord) {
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

  function recordPayment(e: React.FormEvent) {
    e.preventDefault();

    if (!paymentModal) return;

    const amount = Number(paymentForm.amount);
    const due = paymentModal.totalAmount - paymentModal.paidAmount;

    if (amount <= 0 || amount > due) {
      alert(`Enter an amount between ₹1 and ${money(due)}.`);
      return;
    }

    const nextPaid = paymentModal.paidAmount + amount;

    updateFees(
      fees.map((f) =>
        f.id === paymentModal.id
          ? { ...f, paidAmount: nextPaid }
          : f
      )
    );

    const income: Transaction = {
      id: makeId(),
      type: "income",
      category: "Tuition Fees",
      description: `Fee payment - ${paymentModal.studentName} - ${paymentModal.feeTitle}`,
      amount,
      date: paymentForm.date,
      method: paymentForm.method,
      reference: paymentForm.reference || `FEE-${Date.now()}`,
      source: "fee",
      createdAt: new Date().toISOString(),
    };

    updateTransactions([income, ...transactions]);

    setPaymentModal(null);
    setPaymentForm({
      amount: "",
      date: today(),
      method: "Cash",
      reference: "",
    });
  }

  function saveTransaction(e: React.FormEvent) {
    e.preventDefault();

    const amount = Number(transactionForm.amount);

    if (
      !transactionForm.description.trim() ||
      amount <= 0
    ) {
      alert("Enter a valid description and amount.");
      return;
    }

    const record: Transaction = {
      id: makeId(),
      ...transactionForm,
      amount,
      description: transactionForm.description.trim(),
      source: "manual",
      createdAt: new Date().toISOString(),
    };

    updateTransactions([record, ...transactions]);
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
  }

  function saveAccountEntry(e: React.FormEvent) {
    e.preventDefault();

    const amount = Number(accountForm.amount);

    if (!accountForm.description.trim() || amount <= 0) {
      alert("Enter a valid transaction description and amount.");
      return;
    }

    const entry: AccountEntry = {
      id: makeId(),
      ...accountForm,
      amount,
      description: accountForm.description.trim(),
      createdAt: new Date().toISOString(),
    };

    updateAccounts([entry, ...accounts]);
    setAccountModal(false);

    setAccountForm({
      date: today(),
      account: "Cash",
      description: "",
      type: "debit",
      amount: "",
      reference: "",
    });
  }

  function deleteTransaction(transaction: Transaction) {
    if (transaction.source === "fee") {
      alert(
        "Fee payment transactions cannot be deleted here. Manage the payment from Tuition Fees."
      );
      return;
    }

    if (!confirm("Delete this transaction?")) return;

    updateTransactions(
      transactions.filter((t) => t.id !== transaction.id)
    );
  }

  function deleteFee(fee: FeeRecord) {
    if (fee.paidAmount > 0) {
      alert("A fee record with payments cannot be deleted.");
      return;
    }

    if (!confirm("Delete this fee record?")) return;

    updateFees(fees.filter((f) => f.id !== fee.id));
  }

  function deleteAccount(entry: AccountEntry) {
    if (!confirm("Delete this accounting entry?")) return;

    updateAccounts(accounts.filter((a) => a.id !== entry.id));
  }

  function exportTransactions() {
    downloadCSV("study-arena-finance-transactions.csv", [
      ["Date", "Type", "Category", "Description", "Amount", "Method", "Reference"],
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
  }

  function exportFees() {
    downloadCSV("study-arena-tuition-fees.csv", [
      ["Student", "Admission No", "Batch", "Fee", "Total", "Paid", "Due", "Due Date", "Late Fine"],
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
  }

  if (!ready) {
    return <div className={styles.loading}>Loading Finance & Accounting...</div>;
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>STUDY ARENA / MANAGEMENT</span>
          <h1>FINANCE <span>&amp; ACCOUNTING</span></h1>
          <p>Manage tuition fees, collections, expenses and financial records.</p>
        </div>

        <button
          type="button"
          className={styles.refreshButton}
          onClick={() => window.location.reload()}
          aria-label="Refresh Finance and Accounting"
          title="Refresh"
        >
          <RefreshCw size={16} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </header>

      <section className={styles.summaryGrid}>
        <SummaryCard icon={<TrendingUp />} label="Total Income" value={money(totalIncome)} tone="green" detail="All recorded income" />
        <SummaryCard icon={<TrendingDown />} label="Total Expenses" value={money(totalExpense)} tone="red" detail="All recorded expenses" />
        <SummaryCard icon={<Clock />} label="Outstanding Fees" value={money(outstandingFees)} tone="orange" detail={`${overdueFees.length} overdue fee records`} />
        <SummaryCard icon={<Wallet />} label="Net Balance" value={money(netBalance)} tone="blue" detail="Income minus expenses" />
      </section>

      <section className={styles.quickStats}>
        <div><span>Total Fee Demand</span><strong>{money(totalFeeValue)}</strong></div>
        <div><span>Fees Collected</span><strong>{money(totalFeePaid)}</strong></div>
        <div><span>Late Fine Pending</span><strong>{money(outstandingFine)}</strong></div>
        <div><span>Accounting Entries</span><strong>{accounts.length}</strong></div>
      </section>

      <nav className={styles.tabs}>
        {([
          ["overview", "Overview"],
          ["fees", "Tuition Fees"],
          ["late-fines", "Late Fine"],
          ["income-expenses", "Income & Expenses"],
          ["accounting", "Accounting"],
        ] as [Tab, string][]).map(([key, label]) => (
          <button
            key={key}
            className={tab === key ? styles.activeTab : ""}
            onClick={() => {
              setTab(key);
              setSearch("");
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className={styles.filterBar}>
        <div className={styles.searchBox}>
          <Search size={17} />
          <input
            placeholder="Search records..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className={styles.monthFilter}>
          <CalendarDays size={16} />
          <select value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="">All months</option>
            {months.map((m) => (
              <option key={m} value={m}>{monthName(m)}</option>
            ))}
          </select>
        </div>

        <button className={styles.clearButton} onClick={() => { setMonth(""); setSearch(""); }}>
          Clear filters
        </button>
      </div>

      {tab === "overview" && (
        <>
          <section className={styles.contentCard}>
            <div className={styles.sectionHeading}>
              <div>
                <h2>Monthly Income & Expenses</h2>
                <p>Monthly financial comparison from saved transactions.</p>
              </div>
              <span className={styles.periodTag}>{monthName(month)}</span>
            </div>

            <div className={styles.monthlyTotals}>
              <div><span>Income</span><strong className={styles.greenText}>{money(monthIncome)}</strong></div>
              <div><span>Expenses</span><strong className={styles.redText}>{money(monthExpense)}</strong></div>
              <div><span>Net</span><strong>{money(monthIncome - monthExpense)}</strong></div>
            </div>

            {monthlyData.length ? (
              <div className={styles.chart}>
                <div className={styles.chartLegend}>
                  <span><i className={styles.incomeDot} /> Income</span>
                  <span><i className={styles.expenseDot} /> Expenses</span>
                </div>

                <div className={styles.chartBars}>
                  {monthlyData.map((m) => (
                    <div className={styles.chartColumn} key={m.key}>
                      <div className={styles.barPair}>
                        <div
                          className={styles.incomeBar}
                          style={{ height: `${Math.max(2, (m.income / maxChart) * 170)}px` }}
                          title={`Income: ${money(m.income)}`}
                        />
                        <div
                          className={styles.expenseBar}
                          style={{ height: `${Math.max(2, (m.expense / maxChart) * 170)}px` }}
                          title={`Expense: ${money(m.expense)}`}
                        />
                      </div>
                      <span>{m.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <EmptyState title="No monthly data" text="Transactions will appear here after they are recorded." />
            )}
          </section>

          <div className={styles.twoColumns}>
            <section className={styles.contentCard}>
              <div className={styles.sectionHeading}>
                <div><h2>Fee Collection Overview</h2><p>Current fee collection position.</p></div>
                <BookOpen size={22} />
              </div>
              <div className={styles.progressTrack}>
                <div style={{ width: `${totalFeeValue ? Math.min(100, totalFeePaid / totalFeeValue * 100) : 0}%` }} />
              </div>
              <div className={styles.progressLabels}>
                <span>Collected: {money(totalFeePaid)}</span>
                <span>{totalFeeValue ? ((totalFeePaid / totalFeeValue) * 100).toFixed(1) : 0}%</span>
              </div>
              <div className={styles.infoRows}>
                <div><span>Total fee demand</span><strong>{money(totalFeeValue)}</strong></div>
                <div><span>Collected fees</span><strong className={styles.greenText}>{money(totalFeePaid)}</strong></div>
                <div><span>Pending fees</span><strong className={styles.orangeText}>{money(outstandingFees)}</strong></div>
              </div>
            </section>

            <section className={styles.contentCard}>
              <div className={styles.sectionHeading}>
                <div><h2>Overdue Fee Alerts</h2><p>Students whose due dates have passed.</p></div>
                <AlertTriangle className={styles.warningIcon} />
              </div>

              {overdueFees.slice(0, 5).length ? (
                <div className={styles.alertList}>
                  {overdueFees.slice(0, 5).map((f) => (
                    <div className={styles.alertItem} key={f.id}>
                      <div>
                        <strong>{f.studentName}</strong>
                        <small>{f.batch} · {daysLate(f.dueDate, f.graceDays)} days late</small>
                      </div>
                      <strong className={styles.redText}>{money(f.totalAmount - f.paidAmount)}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState title="No overdue fees" text="Overdue students will appear here automatically." />
              )}

              <button className={styles.textButton} onClick={() => setTab("late-fines")}>View all late fines <ArrowUpRight size={15} /></button>
            </section>
          </div>

          <section className={styles.contentCard}>
            <div className={styles.sectionHeading}>
              <div><h2>Recent Transactions</h2><p>Latest income and expense records.</p></div>
              <button className={styles.secondaryButton} onClick={() => setTab("income-expenses")}>View all</button>
            </div>
            <TransactionTable transactions={transactions.slice(0, 8)} onDelete={deleteTransaction} />
          </section>
        </>
      )}

      {tab === "fees" && (
        <section className={styles.contentCard}>
          <div className={styles.sectionHeading}>
            <div><h2>Tuition Fee Management</h2><p>Create student fee demands and record payments.</p></div>
            <div className={styles.actionGroup}>
              <button className={styles.secondaryButton} onClick={exportFees}><Download size={15} /> Export</button>
              <button className={styles.primaryButton} onClick={() => { resetFeeForm(); setFeeModal(true); }}><Plus size={16} /> Add Fee</button>
            </div>
          </div>

          <div className={styles.feeSummary}>
            <div><span>Total Records</span><strong>{filteredFees.length}</strong></div>
            <div><span>Paid</span><strong>{filteredFees.filter((f) => f.paidAmount >= f.totalAmount).length}</strong></div>
            <div><span>Partial / Pending</span><strong>{filteredFees.filter((f) => f.paidAmount < f.totalAmount).length}</strong></div>
            <div><span>Due Amount</span><strong>{money(filteredFees.reduce((s, f) => s + f.totalAmount - f.paidAmount, 0))}</strong></div>
          </div>

          <div className={styles.tableWrap}>
            <table>
              <thead><tr><th>Student</th><th>Batch</th><th>Fee</th><th>Total</th><th>Paid</th><th>Due</th><th>Due Date</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {filteredFees.map((f) => {
                  const due = Math.max(0, f.totalAmount - f.paidAmount);
                  const status = due === 0 ? "Paid" : f.paidAmount > 0 ? "Partial" : "Pending";
                  return (
                    <tr key={f.id}>
                      <td><strong>{f.studentName}</strong><small>{f.admissionNo || "No admission no."}</small></td>
                      <td>{f.batch}</td>
                      <td>{f.feeTitle}</td>
                      <td>{money(f.totalAmount)}</td>
                      <td className={styles.greenText}>{money(f.paidAmount)}</td>
                      <td className={styles.orangeText}>{money(due)}</td>
                      <td>{f.dueDate}</td>
                      <td><Status value={status} /></td>
                      <td>
                        <div className={styles.rowActions}>
                          {due > 0 && <button title="Record payment" onClick={() => { setPaymentModal(f); setPaymentForm({ amount: String(due), date: today(), method: "Cash", reference: "" }); }}><IndianRupee size={15} /></button>}
                          <button title="Edit fee" onClick={() => editFee(f)}><Pencil size={15} /></button>
                          <button title="Delete fee" onClick={() => deleteFee(f)}><Trash2 size={15} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!filteredFees.length && <EmptyState title="No fee records" text="Add a student fee record to get started." />}
          </div>
        </section>
      )}

      {tab === "late-fines" && (
        <section className={styles.contentCard}>
          <div className={styles.sectionHeading}>
            <div><h2>Automatic Late Fine Management</h2><p>Late days and fine amounts are calculated from due date, grace period and daily fine.</p></div>
            <span className={styles.alertCount}>{overdueFees.length} overdue records</span>
          </div>

          <div className={styles.feeSummary}>
            <div><span>Overdue Students</span><strong>{overdueFees.length}</strong></div>
            <div><span>Pending Fee</span><strong>{money(overdueFees.reduce((s, f) => s + f.totalAmount - f.paidAmount, 0))}</strong></div>
            <div><span>Calculated Fine</span><strong>{money(outstandingFine)}</strong></div>
          </div>

          <div className={styles.tableWrap}>
            <table>
              <thead><tr><th>Student</th><th>Admission No.</th><th>Batch</th><th>Due Date</th><th>Late Days</th><th>Pending Fee</th><th>Fine / Day</th><th>Total Fine</th></tr></thead>
              <tbody>
                {overdueFees.map((f) => (
                  <tr key={f.id}>
                    <td><strong>{f.studentName}</strong><small>{f.feeTitle}</small></td>
                    <td>{f.admissionNo || "—"}</td>
                    <td>{f.batch}</td>
                    <td>{f.dueDate}</td>
                    <td><Status value={`${daysLate(f.dueDate, f.graceDays)} days`} /></td>
                    <td>{money(f.totalAmount - f.paidAmount)}</td>
                    <td>{money(f.finePerDay)}</td>
                    <td className={styles.redText}><strong>{money(lateFine(f))}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!overdueFees.length && <EmptyState title="No late fines" text="Overdue fee records will automatically appear here." />}
          </div>

          <p className={styles.note}>
            Fine is calculated as: days after due date and grace period × daily fine. This page displays calculated fines; it does not collect or mark fine payments separately yet.
          </p>
        </section>
      )}

      {tab === "income-expenses" && (
        <section className={styles.contentCard}>
          <div className={styles.sectionHeading}>
            <div><h2>Income & Expenses</h2><p>Manage all manual income and expense entries in one place.</p></div>
            <div className={styles.actionGroup}>
              <button className={styles.secondaryButton} onClick={exportTransactions}><Download size={15} /> Export CSV</button>
              <button className={styles.primaryButton} onClick={() => setTransactionModal(true)}><Plus size={16} /> Add Transaction</button>
            </div>
          </div>

          <div className={styles.feeSummary}>
            <div><span>Filtered Income</span><strong className={styles.greenText}>{money(filteredTransactions.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0))}</strong></div>
            <div><span>Filtered Expense</span><strong className={styles.redText}>{money(filteredTransactions.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0))}</strong></div>
            <div><span>Net</span><strong>{money(filteredTransactions.reduce((s, t) => s + (t.type === "income" ? t.amount : -t.amount), 0))}</strong></div>
            <div><span>Transactions</span><strong>{filteredTransactions.length}</strong></div>
          </div>

          <TransactionTable transactions={filteredTransactions} onDelete={deleteTransaction} />
        </section>
      )}

      {tab === "accounting" && (
        <section className={styles.contentCard}>
          <div className={styles.sectionHeading}>
            <div><h2>Accounting Ledger</h2><p>Manually record debit and credit entries for your accounts.</p></div>
            <button className={styles.primaryButton} onClick={() => setAccountModal(true)}><Plus size={16} /> Add Entry</button>
          </div>

          <div className={styles.feeSummary}>
            <div><span>Total Debit</span><strong className={styles.redText}>{money(filteredAccounts.filter((a) => a.type === "debit").reduce((s, a) => s + a.amount, 0))}</strong></div>
            <div><span>Total Credit</span><strong className={styles.greenText}>{money(filteredAccounts.filter((a) => a.type === "credit").reduce((s, a) => s + a.amount, 0))}</strong></div>
            <div><span>Net Movement</span><strong>{money(filteredAccounts.reduce((s, a) => s + (a.type === "credit" ? a.amount : -a.amount), 0))}</strong></div>
            <div><span>Entries</span><strong>{filteredAccounts.length}</strong></div>
          </div>

          <div className={styles.tableWrap}>
            <table>
              <thead><tr><th>Date</th><th>Account</th><th>Description</th><th>Reference</th><th>Debit</th><th>Credit</th><th>Action</th></tr></thead>
              <tbody>
                {filteredAccounts.map((a) => (
                  <tr key={a.id}>
                    <td>{a.date}</td>
                    <td><strong>{a.account}</strong></td>
                    <td>{a.description}</td>
                    <td>{a.reference || "—"}</td>
                    <td className={styles.redText}>{a.type === "debit" ? money(a.amount) : "—"}</td>
                    <td className={styles.greenText}>{a.type === "credit" ? money(a.amount) : "—"}</td>
                    <td><button className={styles.iconButton} onClick={() => deleteAccount(a)}><Trash2 size={15} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filteredAccounts.length && <EmptyState title="No accounting entries" text="Add your first manual debit or credit entry." />}
          </div>

          <p className={styles.note}>
            Ledger entries are manual and are not automatically posted from fee payments or expenses. This keeps manual entries separate and avoids duplicate posting.
          </p>
        </section>
      )}

      {/* ADD / EDIT FEE */}
      {feeModal && (
        <Modal title={editingFee ? "Edit Fee Record" : "Add Tuition Fee"} onClose={() => setFeeModal(false)}>
          <form className={styles.form} onSubmit={saveFee}>
            <div className={styles.formGrid}>
              <label>Student Name<input required value={feeForm.studentName} onChange={(e) => setFeeForm({ ...feeForm, studentName: e.target.value })} placeholder="Student full name" /></label>
              <label>Admission Number<input value={feeForm.admissionNo} onChange={(e) => setFeeForm({ ...feeForm, admissionNo: e.target.value })} /></label>
              <label>Batch / Class<input required value={feeForm.batch} onChange={(e) => setFeeForm({ ...feeForm, batch: e.target.value })} placeholder="e.g. Primary III" /></label>
              <label>Fee Title<input required value={feeForm.feeTitle} onChange={(e) => setFeeForm({ ...feeForm, feeTitle: e.target.value })} /></label>
              <label>Total Fee Amount (₹)<input required type="number" min="1" step="0.01" value={feeForm.totalAmount} onChange={(e) => setFeeForm({ ...feeForm, totalAmount: e.target.value })} /></label>
              <label>Due Date<input required type="date" value={feeForm.dueDate} onChange={(e) => setFeeForm({ ...feeForm, dueDate: e.target.value })} /></label>
              <label>Fine Per Day (₹)<input type="number" min="0" value={feeForm.finePerDay} onChange={(e) => setFeeForm({ ...feeForm, finePerDay: e.target.value })} /></label>
              <label>Grace Period (Days)<input type="number" min="0" value={feeForm.graceDays} onChange={(e) => setFeeForm({ ...feeForm, graceDays: e.target.value })} /></label>
            </div>
            <div className={styles.modalActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setFeeModal(false)}>Cancel</button>
              <button className={styles.primaryButton} type="submit">Save Fee Record</button>
            </div>
          </form>
        </Modal>
      )}

      {/* RECORD PAYMENT */}
      {paymentModal && (
        <Modal title="Record Fee Payment" onClose={() => setPaymentModal(null)}>
          <div className={styles.paymentStudent}>
            <strong>{paymentModal.studentName}</strong>
            <span>Outstanding: {money(paymentModal.totalAmount - paymentModal.paidAmount)}</span>
          </div>
          <form className={styles.form} onSubmit={recordPayment}>
            <label>Payment Amount (₹)<input required type="number" min="1" max={paymentModal.totalAmount - paymentModal.paidAmount} step="0.01" value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} /></label>
            <div className={styles.formGrid}>
              <label>Payment Date<input required type="date" value={paymentForm.date} onChange={(e) => setPaymentForm({ ...paymentForm, date: e.target.value })} /></label>
              <label>Payment Method<select value={paymentForm.method} onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })}><option>Cash</option><option>UPI</option><option>Bank Transfer</option><option>Card</option><option>Cheque</option><option>Gateway (Test)</option></select></label>
            </div>
            <label>Reference / Transaction ID<input value={paymentForm.reference} onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })} placeholder="Optional reference number" /></label>
            <div className={styles.gatewayNotice}><CreditCard size={17} /><span>Gateway mode is a placeholder. No real payment is processed until a payment provider is integrated.</span></div>
            <div className={styles.modalActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setPaymentModal(null)}>Cancel</button>
              <button className={styles.primaryButton} type="submit"><CheckCircle2 size={16} /> Save Payment</button>
            </div>
          </form>
        </Modal>
      )}

      {/* ADD INCOME / EXPENSE */}
      {transactionModal && (
        <Modal title="Add Income / Expense" onClose={() => setTransactionModal(false)}>
          <form className={styles.form} onSubmit={saveTransaction}>
            <div className={styles.typeSwitch}>
              <button type="button" className={transactionForm.type === "income" ? styles.selectedIncome : ""} onClick={() => setTransactionForm({ ...transactionForm, type: "income", category: "Other Income" })}> <TrendingUp size={16} /> Income</button>
              <button type="button" className={transactionForm.type === "expense" ? styles.selectedExpense : ""} onClick={() => setTransactionForm({ ...transactionForm, type: "expense", category: "Office Expense" })}><TrendingDown size={16} /> Expense</button>
            </div>
            <div className={styles.formGrid}>
              <label>Category<select value={transactionForm.category} onChange={(e) => setTransactionForm({ ...transactionForm, category: e.target.value })}>
                {transactionForm.type === "income" ? (
                  <><option>Other Income</option><option>Admission Fee</option><option>Donation</option><option>Event Income</option><option>Miscellaneous Income</option></>
                ) : (
                  <><option>Office Expense</option><option>Salary</option><option>Rent</option><option>Electricity</option><option>Internet</option><option>Stationery</option><option>Maintenance</option><option>Marketing</option><option>Travel</option><option>Equipment</option><option>Miscellaneous Expense</option></>
                )}
              </select></label>
              <label>Amount (₹)<input required type="number" min="0.01" step="0.01" value={transactionForm.amount} onChange={(e) => setTransactionForm({ ...transactionForm, amount: e.target.value })} /></label>
              <label>Date<input required type="date" value={transactionForm.date} onChange={(e) => setTransactionForm({ ...transactionForm, date: e.target.value })} /></label>
              <label>Payment Method<select value={transactionForm.method} onChange={(e) => setTransactionForm({ ...transactionForm, method: e.target.value })}><option>Cash</option><option>UPI</option><option>Bank Transfer</option><option>Card</option><option>Cheque</option></select></label>
            </div>
            <label>Description<input required value={transactionForm.description} onChange={(e) => setTransactionForm({ ...transactionForm, description: e.target.value })} placeholder="Enter transaction details" /></label>
            <label>Reference Number<input value={transactionForm.reference} onChange={(e) => setTransactionForm({ ...transactionForm, reference: e.target.value })} /></label>
            <div className={styles.modalActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setTransactionModal(false)}>Cancel</button>
              <button type="submit" className={styles.primaryButton}>Save Transaction</button>
            </div>
          </form>
        </Modal>
      )}

      {/* ACCOUNTING ENTRY */}
      {accountModal && (
        <Modal title="Add Accounting Entry" onClose={() => setAccountModal(false)}>
          <form className={styles.form} onSubmit={saveAccountEntry}>
            <div className={styles.formGrid}>
              <label>Date<input required type="date" value={accountForm.date} onChange={(e) => setAccountForm({ ...accountForm, date: e.target.value })} /></label>
              <label>Account<select value={accountForm.account} onChange={(e) => setAccountForm({ ...accountForm, account: e.target.value })}><option>Cash</option><option>Bank</option><option>UPI Clearing</option><option>Tuition Fee Income</option><option>Other Income</option><option>Operating Expense</option><option>Salary Expense</option><option>Rent Expense</option><option>Accounts Receivable</option><option>Accounts Payable</option></select></label>
              <label>Entry Type<select value={accountForm.type} onChange={(e) => setAccountForm({ ...accountForm, type: e.target.value as "debit" | "credit" })}><option value="debit">Debit</option><option value="credit">Credit</option></select></label>
              <label>Amount (₹)<input required type="number" min="0.01" step="0.01" value={accountForm.amount} onChange={(e) => setAccountForm({ ...accountForm, amount: e.target.value })} /></label>
            </div>
            <label>Description<input required value={accountForm.description} onChange={(e) => setAccountForm({ ...accountForm, description: e.target.value })} /></label>
            <label>Reference<input value={accountForm.reference} onChange={(e) => setAccountForm({ ...accountForm, reference: e.target.value })} /></label>
            <div className={styles.gatewayNotice}><FileText size={17} /><span>Manual ledger entry. Debit and credit entries are tracked separately.</span></div>
            <div className={styles.modalActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setAccountModal(false)}>Cancel</button>
              <button type="submit" className={styles.primaryButton}>Save Entry</button>
            </div>
          </form>
        </Modal>
      )}
    </main>
  );
}

function SummaryCard({
  icon, label, value, tone, detail,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: string;
  detail: string;
}) {
  return (
    <article className={styles.summaryCard}>
      <div className={`${styles.summaryIcon} ${styles[tone]}`}>{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

function Status({ value }: { value: string }) {
  const lower = value.toLowerCase();
  const className =
    lower === "paid" || lower === "pass"
      ? styles.statusGreen
      : lower === "partial"
      ? styles.statusBlue
      : styles.statusOrange;

  return <span className={`${styles.status} ${className}`}>{value}</span>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className={styles.empty}>
      <FileText size={30} />
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}

function TransactionTable({
  transactions,
  onDelete,
}: {
  transactions: Transaction[];
  onDelete: (transaction: Transaction) => void;
}) {
  return (
    <div className={styles.tableWrap}>
      <table>
        <thead>
          <tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Method</th><th>Amount</th><th>Action</th></tr>
        </thead>
        <tbody>
          {transactions.map((t) => (
            <tr key={t.id}>
              <td>{t.date}</td>
              <td><Status value={t.type === "income" ? "Income" : "Expense"} /></td>
              <td>{t.category}</td>
              <td><strong>{t.description}</strong>{t.reference && <small>{t.reference}</small>}</td>
              <td>{t.method}</td>
              <td className={t.type === "income" ? styles.greenText : styles.redText}>
                <strong>{t.type === "income" ? "+" : "-"}{money(t.amount)}</strong>
              </td>
              <td>
                {t.source === "manual" ? (
                  <button className={styles.iconButton} onClick={() => onDelete(t)} title="Delete transaction"><Trash2 size={15} /></button>
                ) : (
                  <span className={styles.autoTag}>Fee</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!transactions.length && <EmptyState title="No transactions found" text="Transactions will appear here when added." />}
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.overlay} onMouseDown={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}>
      <section className={styles.modal} role="dialog" aria-modal="true">
        <div className={styles.modalHeader}>
          <h2>{title}</h2>
          <button type="button" className={styles.iconButton} onClick={onClose}><X size={19} /></button>
        </div>
        {children}
      </section>
    </div>
  );
}
