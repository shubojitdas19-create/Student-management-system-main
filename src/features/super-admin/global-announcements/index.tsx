import styles from "./module.module.css";

export default function GlobalAnnouncementsPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>STUDY ARENA</span>
          <h1>Global Announcements</h1>
          <p>Manage and monitor your .</p>
        </div>
      </header>

      <section className={styles.content}>
        <div className={styles.emptyState}>
          <h2>Global Announcements Workspace</h2>
          <p>
            This module workspace is ready for feature development.
            Existing institution data and services should be connected
            before enabling operational actions.
          </p>
        </div>
      </section>
    </main>
  );
}
