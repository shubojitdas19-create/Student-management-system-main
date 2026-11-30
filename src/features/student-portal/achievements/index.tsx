"use client";

import { useEffect, useState } from "react";
import { readRecords } from "@/lib/store";
import styles from "./module.module.css";

type PublishedAchievement = {
  id: string;
  title?: string;
  category?: string;
  description?: string;
  imageData?: string;
  studentName?: string;
  eventDate?: string;
  status?: string;
};

export default function AchievementsPage() {
  const [items, setItems] = useState<PublishedAchievement[]>([]);
  useEffect(() => {
    const load = () => setItems((readRecords("gallery") as PublishedAchievement[]).filter((item) => item.status === "Published" && Boolean(item.imageData)));
    load();
    window.addEventListener("studentflow-data", load);
    return () => window.removeEventListener("studentflow-data", load);
  }, []);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div><span className={styles.eyebrow}>STUDY ARENA / STUDENT PORTAL</span><h1>Achievements Gallery</h1><p>Explore institute highlights, student awards, competitions, exhibitions and memorable learning moments.</p></div>
      </header>
      {items.length ? <section className={styles.gallery}>
        {items.map((item) => <article className={styles.card} key={item.id}>
          <img src={item.imageData} alt={item.title || "Student achievement"} />
          <div><span className={styles.category}>{item.category || "Achievement"}</span><h2>{item.title || "Student Achievement"}</h2><p>{item.description || ""}</p><footer><span>{item.studentName || "STUDY ARENA"}</span><time>{item.eventDate || ""}</time></footer></div>
        </article>)}
      </section> : <section className={styles.empty}><h2>No published achievements yet</h2><p>Published student achievement photos from the institute will appear here.</p></section>}
    </main>
  );
}
