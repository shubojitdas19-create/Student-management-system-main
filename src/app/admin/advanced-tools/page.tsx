"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "./advanced-tools.module.css";

type BackupEntry = {
  id: string;
  name: string;
  createdAt: string;
  size: number;
  payload: string;
};

const BACKUP_KEY = "study-arena-advanced-tools-backups-v1";
const APP_PREFIXES = ["study-arena-", "studentflow:", "studyArena", "sa_"];

function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const common = {
    width: size, height: size, viewBox: "0 0 24 24", fill: "none",
    stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const, "aria-hidden": true as const,
  };
  const paths: Record<string, React.ReactNode> = {
    shield: <><path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></>,
    cloud: <><path d="M7 18h10a4 4 0 0 0 .5-8A5.5 5.5 0 0 0 7 8.5 4.8 4.8 0 0 0 7 18Z"/><path d="M12 12v7m-3-3 3 3 3-3"/></>,
    database: <><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
    download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"/></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    check: <><path d="m5 12 4 4L19 6"/></>,
    alert: <><path d="M12 3 2.8 19a1.5 1.5 0 0 0 1.3 2.2h15.8a1.5 1.5 0 0 0 1.3-2.2L12 3Z"/><path d="M12 9v4m0 3h.01"/></>,
    close: <><path d="m18 6-12 12M6 6l12 12"/></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6"/></>,
    spark: <><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/></>,
  };
  return <svg {...common}>{paths[name] || paths.file}</svg>;
}

const formatBytes = (value: number) =>
  value < 1024 ? `${value} B` : value < 1024 * 1024
    ? `${(value / 1024).toFixed(1)} KB`
    : `${(value / 1024 / 1024).toFixed(2)} MB`;

const isAppKey = (key: string) => APP_PREFIXES.some(prefix => key.startsWith(prefix));

function getBackups(): BackupEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(BACKUP_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function collectAppData(): Record<string, string> {
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !isAppKey(key) || key === BACKUP_KEY) continue;
    const value = localStorage.getItem(key);
    if (value !== null) data[key] = value;
  }
  return data;
}

function saveDownload(fileName: string, content: string) {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function AdvancedToolsPage() {
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [storageBytes, setStorageBytes] = useState(0);
  const [storageKeys, setStorageKeys] = useState(0);
  const [message, setMessage] = useState("");
  const [dialog, setDialog] = useState<{ type: "restore" | "delete"; backup: BackupEntry } | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = () => {
    setBackups(getBackups());
    let size = 0;
    let count = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && isAppKey(key) && key !== BACKUP_KEY) {
        size += new Blob([localStorage.getItem(key) || ""]).size;
        count++;
      }
    }
    setStorageBytes(size);
    setStorageKeys(count);
  };

  useEffect(() => {
    refresh();
    setLoading(false);
  }, []);

  const latestBackup = useMemo(() => backups[0], [backups]);

  const createBackup = () => {
    const data = collectAppData();
    const createdAt = new Date().toISOString();
    const payload = JSON.stringify({
      product: "STUDY ARENA",
      type: "browser-local-data-backup",
      version: 1,
      createdAt,
      data,
    }, null, 2);
    const entry: BackupEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: `Study-Arena-Backup-${createdAt.slice(0, 10)}.json`,
      createdAt,
      size: new Blob([payload]).size,
      payload,
    };
    const updated = [entry, ...backups].slice(0, 20);
    localStorage.setItem(BACKUP_KEY, JSON.stringify(updated));
    setBackups(updated);
    saveDownload(entry.name, payload);
    setMessage(`Backup successfully created. ${Object.keys(data).length} storage records included.`);
  };

  const restoreBackup = (entry: BackupEntry) => {
    try {
      const parsed = JSON.parse(entry.payload);
      if (parsed.product !== "STUDY ARENA" || !parsed.data || typeof parsed.data !== "object") {
        throw new Error("Invalid backup");
      }
      const rows = Object.entries(parsed.data as Record<string, unknown>);
      if (rows.some(([key, value]) => !isAppKey(key) || key === BACKUP_KEY || typeof value !== "string")) {
        throw new Error("Unsupported backup data");
      }
      rows.forEach(([key, value]) => localStorage.setItem(key, value as string));
      setDialog(null);
      refresh();
      setMessage(`Restore completed. ${rows.length} records have been restored.`);
    } catch {
      setMessage("Restore could not be completed. This backup is invalid or incompatible.");
      setDialog(null);
    }
  };

  const deleteBackup = (entry: BackupEntry) => {
    const updated = backups.filter(item => item.id !== entry.id);
    localStorage.setItem(BACKUP_KEY, JSON.stringify(updated));
    setBackups(updated);
    setDialog(null);
    setMessage("Backup deleted from local backup history.");
  };

  return (
    <main className={styles.page}>
      <div className={styles.ambientOne} />
      <div className={styles.ambientTwo} />

      <header className={styles.hero}>
        <div className={styles.heroIdentity}>
          <div className={styles.brandMark}><span>SA</span><i><Icon name="spark" size={15} /></i></div>
          <div>
            <div className={styles.breadcrumb}>STUDY ARENA <span>/</span> ADMIN CONTROL CENTER</div>
            <h1>Advanced <em>Tools</em></h1>
            <p>Protect your workspace. Keep your important data safe and recoverable.</p>
          </div>
        </div>
        <div className={styles.heroRight}>
          <span className={styles.liveStatus}><i /> SYSTEM READY</span>
          <button className={styles.primaryButton} onClick={createBackup}>
            <Icon name="cloud" size={20} /> Create New Backup <Icon name="arrow" size={17} />
          </button>
        </div>
      </header>

      {message && (
        <div className={styles.toast} role="status">
          <span className={styles.toastIcon}><Icon name="check" size={17} /></span>
          <p>{message}</p>
          <button aria-label="Dismiss message" onClick={() => setMessage("")}><Icon name="close" size={18} /></button>
        </div>
      )}

      <section className={styles.sectionHeading}>
        <div>
          <span className={styles.overline}>YOUR SYSTEM AT A GLANCE</span>
          <h2>Backup &amp; Restore Center</h2>
          <p>Manage local backups and restore your supported application data.</p>
        </div>
        <div className={styles.secureBadge}><Icon name="shield" size={18} /> Local data protection</div>
      </section>

      <section className={styles.metrics}>
        <article className={`${styles.metricCard} ${styles.metricPurple}`}>
          <div className={styles.metricTop}><span>STORAGE USED</span><i><Icon name="database" /></i></div>
          <strong>{loading ? "—" : formatBytes(storageBytes)}</strong>
          <small>Supported browser storage</small>
          <div className={styles.metricTrack}><span style={{ width: `${Math.min(100, storageBytes / (5 * 1024 * 1024) * 100)}%` }} /></div>
        </article>
        <article className={`${styles.metricCard} ${styles.metricBlue}`}>
          <div className={styles.metricTop}><span>DATA RECORDS</span><i><Icon name="file" /></i></div>
          <strong>{loading ? "—" : storageKeys.toLocaleString()}</strong>
          <small>Application storage entries</small>
          <div className={styles.metricFoot}><Icon name="check" size={15} /> Records detected</div>
        </article>
        <article className={`${styles.metricCard} ${styles.metricGreen}`}>
          <div className={styles.metricTop}><span>SAVED BACKUPS</span><i><Icon name="cloud" /></i></div>
          <strong>{loading ? "—" : backups.length.toString().padStart(2, "0")}</strong>
          <small>Backup history entries</small>
          <div className={styles.metricFoot}><Icon name="clock" size={15} /> {latestBackup ? `Last: ${new Date(latestBackup.createdAt).toLocaleDateString()}` : "No backup created yet"}</div>
        </article>
      </section>

      <section className={styles.contentGrid}>
        <div className={styles.mainPanel}>
          <div className={styles.panelHeader}>
            <div className={styles.panelIcon}><Icon name="cloud" size={25} /></div>
            <div><span className={styles.overline}>DATA PROTECTION</span><h3>Backup History</h3><p>Your recently created backup files.</p></div>
            <span className={styles.countPill}>{backups.length} {backups.length === 1 ? "BACKUP" : "BACKUPS"}</span>
          </div>

          {backups.length ? (
            <div className={styles.backupList}>
              {backups.map((backup, index) => (
                <article className={styles.backupItem} key={backup.id}>
                  <div className={styles.fileBadge}><Icon name="file" size={25} /><b>JSON</b></div>
                  <div className={styles.fileInfo}>
                    <strong>{backup.name}</strong>
                    <span><Icon name="clock" size={14} /> {new Date(backup.createdAt).toLocaleString()} <i /> {formatBytes(backup.size)}</span>
                    {index === 0 && <small className={styles.latestTag}>LATEST BACKUP</small>}
                  </div>
                  <div className={styles.fileActions}>
                    <button className={styles.downloadButton} onClick={() => saveDownload(backup.name, backup.payload)}><Icon name="download" size={17} /> Download</button>
                    <button className={styles.restoreButton} onClick={() => setDialog({ type: "restore", backup })}><Icon name="refresh" size={17} /> Restore</button>
                    <button className={styles.deleteButton} aria-label={`Delete ${backup.name}`} onClick={() => setDialog({ type: "delete", backup })}><Icon name="trash" size={17} /></button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className={styles.emptyState}>
              <div className={styles.emptyIcon}><Icon name="cloud" size={34} /></div>
              <h4>No backups yet</h4>
              <p>Create your first backup to keep a downloadable copy of supported browser data.</p>
              <button className={styles.primaryButton} onClick={createBackup}><Icon name="cloud" size={18} /> Create First Backup</button>
            </div>
          )}
          <div className={styles.panelFooter}><Icon name="shield" size={16} /> Your backup history is saved in this browser on this device.</div>
        </div>

        <aside className={styles.sideColumn}>
          <div className={styles.infoPanel}>
            <div className={styles.infoIcon}><Icon name="shield" size={23} /></div>
            <span className={styles.overline}>IMPORTANT SCOPE</span>
            <h3>Know what is included</h3>
            <p>This tool creates a snapshot of supported STUDY ARENA browser <b>localStorage</b> data.</p>
            <ul>
              <li><Icon name="check" size={16} /> Supported app storage keys</li>
              <li><Icon name="check" size={16} /> Downloadable JSON backup</li>
              <li><Icon name="check" size={16} /> Restore from saved backup</li>
            </ul>
            <div className={styles.scopeWarning}><Icon name="alert" size={18} /><p>It does not back up Supabase tables, uploaded files, authentication accounts or server-side data.</p></div>
          </div>
          <div className={styles.quickPanel}>
            <span className={styles.overline}>BACKUP SNAPSHOT</span>
            <div className={styles.quickRow}><span>Storage records</span><b>{storageKeys}</b></div>
            <div className={styles.quickRow}><span>Estimated size</span><b>{formatBytes(storageBytes)}</b></div>
            <div className={styles.quickRow}><span>Saved backups</span><b>{backups.length}</b></div>
            <button className={styles.textButton} onClick={createBackup}>Create a fresh backup <Icon name="arrow" size={16} /></button>
          </div>
        </aside>
      </section>

      <footer className={styles.footer}><span><span className={styles.footerLogo}>SA</span> STUDY ARENA</span><span>ADVANCED TOOLS <i /> BACKUP &amp; RESTORE</span></footer>

      {dialog && (
        <div className={styles.modalBackdrop} onMouseDown={event => { if (event.target === event.currentTarget) setDialog(null); }}>
          <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="confirm-title">
            <div className={dialog.type === "restore" ? styles.modalIconBlue : styles.modalIconRed}>
              <Icon name={dialog.type === "restore" ? "refresh" : "trash"} size={26} />
            </div>
            <span className={styles.overline}>{dialog.type === "restore" ? "RESTORE BACKUP" : "DELETE BACKUP"}</span>
            <h3 id="confirm-title">{dialog.type === "restore" ? "Restore this backup?" : "Delete this backup?"}</h3>
            <p>{dialog.backup.name}</p>
            {dialog.type === "restore" && <div className={styles.modalWarning}><Icon name="alert" size={18} /> Matching browser storage values will be replaced by this backup.</div>}
            {dialog.type === "delete" && <div className={styles.modalWarning}><Icon name="alert" size={18} /> This removes the saved backup entry from this browser.</div>}
            <div className={styles.modalActions}>
              <button className={styles.cancelButton} onClick={() => setDialog(null)}>Cancel</button>
              <button className={dialog.type === "restore" ? styles.confirmBlue : styles.confirmRed}
                onClick={() => dialog.type === "restore" ? restoreBackup(dialog.backup) : deleteBackup(dialog.backup)}>
                {dialog.type === "restore" ? "Confirm Restore" : "Delete Backup"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
