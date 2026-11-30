"use client";

import Link from "next/link";
import { UserRound, SlidersHorizontal, ShieldCheck, ArrowUpRight } from "lucide-react";
import styles from "./system-administration.module.css";

export default function Page() {
  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <span className={styles.eyebrow}>STUDY ARENA / CONTROL CENTER</span>
        <h1>System <em>Administration</em></h1>
        <p>Manage your institute identity, administrator profile and application preferences.</p>
      </header>

      <section className={styles.cards}>
        <Link href="/admin/system-administration/profile" className={styles.card}>
          <span className={styles.icon}><UserRound size={26}/></span>
          <span className={styles.cardLabel}>ACCOUNT & INSTITUTE</span>
          <h2>Profile</h2>
          <p>View your administrator account details and complete institute information.</p>
          <span className={styles.action}>View Profile <ArrowUpRight size={17}/></span>
        </Link>

        <Link href="/admin/system-administration/settings" className={styles.card}>
          <span className={`${styles.icon} ${styles.purple}`}><SlidersHorizontal size={26}/></span>
          <span className={styles.cardLabel}>CONFIGURATION</span>
          <h2>Settings</h2>
          <p>Update institute details, logo, contact information and system preferences.</p>
          <span className={styles.action}>Manage Settings <ArrowUpRight size={17}/></span>
        </Link>
      </section>

      <div className={styles.note}><ShieldCheck size={19}/><span>System Administration contains only Profile and Settings. User management, roles and audit tools are not included here.</span></div>
    </main>
  );
}
