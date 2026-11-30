import styles from "./module.module.css";

export default function TasksPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>STUDY ARENA</span>
          <h1>Tasks</h1>
          <p>Manage and monitor your .</p>
        </div>
      </header>

      <section className={styles.content}>
        <div className={styles.emptyState}>
          <h2>Tasks Workspace</h2>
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
