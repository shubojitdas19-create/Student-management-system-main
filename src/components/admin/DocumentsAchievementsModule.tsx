"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Rnd } from "react-rnd";
import { QRCodeSVG } from "qrcode.react";
import { createClient } from "@/lib/supabase/client";
import { getValidSupabaseUser } from "@/lib/supabase/valid-user";
import { exportCsv, readRecords, removeRecord, upsertRecord } from "@/lib/store";
import { readBrandSettings } from "@/lib/brand-settings";
import type { DataRecord } from "@/lib/store";
import styles from "./documents-achievements.module.css";

type DocKind = "id-cards" | "certificates";
type DocStudent = DataRecord & {
  admissionNo: string;
  name: string;
  phone: string;
  status: string;
  fatherName: string;
  motherName: string;
  guardianName: string;
  familyPhone: string;
  email: string;
  batch: string;
  photoUrl: string;
  division: string;
  session: string;
};
type CanvasElement = {
  id: string;
  field: string;
  label: string;
  type: "text" | "image" | "qr";
  x: number;
  y: number;
  width: number;
  fontSize: number;
  color: string;
  bold: boolean;
  align: "left" | "center" | "right";
};
type DocTemplate = DataRecord & {
  title: string;
  description: string;
  background: string;
  elements: CanvasElement[];
  width: number;
  height: number;
};

type GalleryItem = DataRecord & {
  title: string;
  category: string;
  description: string;
  imageData: string;
  studentId: string;
  studentName: string;
  status: "Draft" | "Published" | "Hidden";
  eventDate: string;
};

const FIELD_OPTIONS = [
  { field: "student_name", label: "Student Name", type: "text" as const },
  { field: "admission_no", label: "Admission Number", type: "text" as const },
  { field: "batch", label: "Class / Batch", type: "text" as const },
  { field: "course_name", label: "Course / Stream", type: "text" as const },
  { field: "institution", label: "School / Institution Name", type: "text" as const },
  { field: "division", label: "Division / Grade", type: "text" as const },
  { field: "session", label: "Academic Session", type: "text" as const },
  { field: "father_name", label: "Father Name", type: "text" as const },
  { field: "mother_name", label: "Mother Name", type: "text" as const },
  { field: "guardian_name", label: "Guardian Name", type: "text" as const },
  { field: "phone", label: "Contact Number", type: "text" as const },
  { field: "issue_date", label: "Issue Date", type: "text" as const },
  { field: "student_photo", label: "Student Photo", type: "image" as const },
  { field: "qr_code", label: "Student QR Code", type: "qr" as const },
];

const STORAGE = {
  templates: (kind: DocKind) => `documents:${kind}:templates`,
  issued: (kind: DocKind) => `documents:${kind}:issued`,
  gallery: "gallery",
};

function nowDate() {
  return new Date().toISOString().slice(0, 10);
}

function studentProfileUrl(studentId: string) {
  if (typeof window === "undefined") return `/verify/student/${studentId}`;
  return `${window.location.origin}/verify/student/${encodeURIComponent(studentId)}`;
}

async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  const bitmap = await createImageBitmap(file);
  const maxSide = 1500;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image processing is not available in this browser.");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const data = canvas.toDataURL("image/jpeg", 0.78);
  if (data.length > 1_100_000) throw new Error("This image is still too large. Please choose a smaller image.");
  return data;
}

function readTemplates(kind: DocKind): DocTemplate[] {
  return readRecords(STORAGE.templates(kind)) as DocTemplate[];
}

function newTemplate(kind: DocKind): DocTemplate {
  const isCard = kind === "id-cards";
  const width = isCard ? 856 : 1122;
  const height = isCard ? 540 : 793;
  return {
    id: `TPL-${Date.now()}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    title: isCard ? "Student ID Card" : "Student Certificate",
    description: "",
    background: "",
    width,
    height,
    elements: [
      { id: "student_name", field: "student_name", label: "Student Name", type: "text", x: isCard ? 270 : 180, y: isCard ? 155 : 270, width: isCard ? 500 : 700, fontSize: isCard ? 34 : 42, color: "#172554", bold: true, align: "left" },
      { id: "admission_no", field: "admission_no", label: "Admission Number", type: "text", x: isCard ? 270 : 180, y: isCard ? 220 : 355, width: 420, fontSize: 20, color: "#334155", bold: false, align: "left" },
      { id: "qr_code", field: "qr_code", label: "Student QR Code", type: "qr", x: isCard ? 690 : 850, y: isCard ? 330 : 560, width: 120, fontSize: 16, color: "#0f172a", bold: false, align: "center" },
    ],
  };
}

function fieldValue(field: string, student: DocStudent, issueDate: string, institution: string) {
  switch (field) {
    case "student_name": return student.name || "Student Name";
    case "admission_no": return student.admissionNo || "—";
    case "batch":
    case "course_name": return student.batch || "—";
    case "registration_no": return student.admissionNo || "—";
    case "division": return student.division || "—";
    case "session": return student.session || "—";
    case "institution": return institution || "STUDY ARENA";
    case "father_name": return student.fatherName || "—";
    case "mother_name": return student.motherName || "—";
    case "guardian_name": return student.guardianName || "—";
    case "phone": return student.phone || student.familyPhone || "—";
    case "issue_date": return new Date(`${issueDate}T00:00:00`).toLocaleDateString("en-IN");
    default: return "";
  }
}

export default function DocumentsAchievementsModule({ moduleKey }: { moduleKey?: string } = {}) {
  const validModuleKeys = ["id-cards", "certificates", "gallery"] as const;
  type ModuleKey = (typeof validModuleKeys)[number];
  const isModuleKey = (value: string | undefined): value is ModuleKey =>
    !!value && validModuleKeys.includes(value as ModuleKey);
  const [activeModule, setActiveModule] = useState<ModuleKey>(isModuleKey(moduleKey) ? moduleKey : "id-cards");
  const [students, setStudents] = useState<DocStudent[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [studentError, setStudentError] = useState("");
  const [institution, setInstitution] = useState("STUDY ARENA");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    const brand = readBrandSettings();
    if (brand.instituteName) {
      setInstitution(brand.instituteName);
    }
    (async () => {
      setLoadingStudents(true);
      setStudentError("");
      try {
        const localStudents = readRecords("students");
        if (localStudents && localStudents.length > 0) {
          const mapped = localStudents.map((s: any) => ({
            id: String(s.id || s.dbId),
            createdAt: s.createdAt || "",
            updatedAt: s.updatedAt || "",
            admissionNo: s.admissionNo || "",
            name: s.name || "",
            phone: s.mobile || "",
            status: s.status || "Active",
            fatherName: s.fatherName || s.guardian || "",
            motherName: s.motherName || "",
            guardianName: s.guardian || "",
            familyPhone: s.mobile || "",
            email: s.email || "",
            batch: s.classBatch || "",
            photoUrl: s.photoUrl || "",
            division: "",
            session: "2026-27",
          } as DocStudent));
          if (alive) setStudents(mapped);
          setLoadingStudents(false);
          return;
        }
        const supabase = createClient();
        const user = await getValidSupabaseUser(supabase);
        if (!user) throw new Error("Your session has expired. Please sign in again.");
        const { data: profile, error: profileError } = await supabase.from("profiles").select("institute_id").eq("id", user.id).maybeSingle();
        if (profileError) throw new Error(profileError.message);
        if (!profile?.institute_id) throw new Error("Your account is not linked to an institute.");
        const { data, error } = await supabase
          .from("students")
          .select("*, families(*), batches(*)")
          .eq("institute_id", profile.institute_id)
          .order("created_at", { ascending: false });
        if (error) throw new Error(error.message);
        const mapped = (data || []).map((row: any) => {
          const family = Array.isArray(row.families) ? row.families[0] : row.families;
          const batch = Array.isArray(row.batches) ? row.batches[0] : row.batches;
          return {
            id: String(row.id), createdAt: row.created_at || "", updatedAt: row.updated_at || row.created_at || "",
            admissionNo: row.admission_number || "",
            name: [row.first_name, row.middle_name, row.last_name].filter(Boolean).join(" "),
            phone: row.phone || "", status: String(row.status || "active"),
            fatherName: family?.father_name || "", motherName: family?.mother_name || "",
            guardianName: family?.guardian_name || "", familyPhone: family?.phone || "", email: family?.email || "",
            batch: batch?.name || "", photoUrl: row.photo_url || row.profile_photo_url || "",
            division: row.division || row.grade || row.class_grade || "", session: row.academic_session || row.session || "",
          } as DocStudent;
        });
        if (alive) setStudents(mapped);
      } catch (error) {
        if (alive) setStudentError(error instanceof Error ? error.message : "Unable to load student roster.");
      } finally {
        if (alive) setLoadingStudents(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (isModuleKey(moduleKey)) setActiveModule(moduleKey);
  }, [moduleKey]);

  return (
    <div className={styles.moduleShell}>
      <nav className={styles.moduleTabs} aria-label="Documents and achievements sections" role="tablist">
        <button type="button" role="tab" aria-selected={activeModule === "id-cards"} className={activeModule === "id-cards" ? styles.moduleTabActive : ""} onClick={() => setActiveModule("id-cards")}>ID Cards</button>
        <button type="button" role="tab" aria-selected={activeModule === "certificates"} className={activeModule === "certificates" ? styles.moduleTabActive : ""} onClick={() => setActiveModule("certificates")}>Certificates</button>
        <button type="button" role="tab" aria-selected={activeModule === "gallery"} className={activeModule === "gallery" ? styles.moduleTabActive : ""} onClick={() => setActiveModule("gallery")}>Gallery &amp; Achievements</button>
      </nav>
      <section className={styles.moduleTabPanel} role="tabpanel">
        {activeModule === "gallery" ? (
          <GalleryManager students={students} notice={notice} setNotice={setNotice} />
        ) : (
          <DocumentStudio kind={activeModule} students={students} loadingStudents={loadingStudents} studentError={studentError} institution={institution} setInstitution={setInstitution} notice={notice} setNotice={setNotice} />
        )}
      </section>
    </div>
  );
}

function DocumentStudio({ kind, students, loadingStudents, studentError, institution, setInstitution, notice, setNotice }: {
  kind: DocKind; students: DocStudent[]; loadingStudents: boolean; studentError: string; institution: string;
  setInstitution: (value: string) => void; notice: string; setNotice: (value: string) => void;
}) {
  const isCard = kind === "id-cards";
  const [mode, setMode] = useState<"builder" | "issue">("issue");
  const [templates, setTemplates] = useState<DocTemplate[]>([]);
  const [template, setTemplate] = useState<DocTemplate>(() => newTemplate(kind));
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [fieldToAdd, setFieldToAdd] = useState("student_name");
  const [zoom, setZoom] = useState(0.55);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [issueDate, setIssueDate] = useState(nowDate());
  const [printStudents, setPrintStudents] = useState<DocStudent[]>([]);
  const [showPrint, setShowPrint] = useState(false);
  const [backgroundBusy, setBackgroundBusy] = useState(false);

  useEffect(() => { setTemplates(readTemplates(kind)); setTemplate(newTemplate(kind)); setSelectedTemplate(""); setMode("issue"); }, [kind]);

  const filteredStudents = useMemo(() => students.filter((s) => `${s.name} ${s.admissionNo} ${s.batch}`.toLowerCase().includes(search.toLowerCase())), [students, search]);
  const activeTemplate = templates.find((t) => t.id === selectedTemplate) || template;
  const setTemplateProp = (patch: Partial<DocTemplate>) => setTemplate((current) => ({ ...current, ...patch, updatedAt: new Date().toISOString() }));
  const updateElement = (id: string, patch: Partial<CanvasElement>) => setTemplate((current) => ({ ...current, elements: current.elements.map((el) => el.id === id ? { ...el, ...patch } : el) }));

  const saveTemplate = () => {
    if (!template.title.trim()) { setNotice("Please enter a template name."); return; }
    const next = [...templates.filter((t) => t.id !== template.id), { ...template, updatedAt: new Date().toISOString() }];
    try {
      localStorage.setItem(`studentflow:${STORAGE.templates(kind)}`, JSON.stringify(next));
      window.dispatchEvent(new Event("studentflow-data"));
      setTemplates(next);
      setSelectedTemplate(template.id);
      setNotice(`${isCard ? "ID card" : "Certificate"} template saved in this browser.`);
    } catch {
      setNotice("Could not save template. Reduce the background image size and try again.");
    }
  };

  const loadTemplate = (id: string) => {
    const found = templates.find((t) => t.id === id);
    if (found) { setTemplate(JSON.parse(JSON.stringify(found))); setSelectedTemplate(id); setMode("builder"); }
  };

  const deleteTemplate = (id: string) => {
    if (!window.confirm("Delete this template?")) return;
    const next = templates.filter((t) => t.id !== id);
    localStorage.setItem(`studentflow:${STORAGE.templates(kind)}`, JSON.stringify(next));
    setTemplates(next);
    if (selectedTemplate === id) { setSelectedTemplate(""); setTemplate(newTemplate(kind)); }
  };

  const addField = () => {
    const option = FIELD_OPTIONS.find((f) => f.field === fieldToAdd);
    if (!option) return;
    const count = template.elements.filter((el) => el.field === option.field).length;
    const el: CanvasElement = { id: `${option.field}-${Date.now()}`, field: option.field, label: option.label, type: option.type, x: 80 + (count * 22), y: 80 + (count * 22), width: option.type === "qr" ? 120 : option.type === "image" ? 130 : 300, fontSize: 24, color: "#172554", bold: true, align: "left" };
    setTemplateProp({ elements: [...template.elements, el] });
  };

  const uploadBackground = async (file?: File) => {
    if (!file) return;
    setBackgroundBusy(true);
    try { const background = await compressImage(file); setTemplateProp({ background }); setNotice("Template background added. Save the template to keep it."); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Image upload failed."); }
    finally { setBackgroundBusy(false); }
  };

  const toggleStudent = (id: string) => setSelectedStudentIds((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  const issueSelected = () => {
    const chosen = students.filter((s) => selectedStudentIds.includes(s.id));
    if (!chosen.length) { setNotice("Select at least one student."); return; }
    if (!selectedTemplate) { setNotice(`Select a saved ${isCard ? "ID card" : "certificate"} template first.`); return; }
    setPrintStudents(chosen);
    setShowPrint(true);
  };

  const runPrint = () => {
    const key = STORAGE.issued(kind);
    const previous = readRecords(key);
    const createdAt = new Date().toISOString();
    const issued = printStudents.map((student) => ({
      id: `${kind}-${student.id}-${Date.now()}`, createdAt, updatedAt: createdAt,
      studentId: student.id, studentName: student.name, admissionNo: student.admissionNo,
      templateId: selectedTemplate, templateTitle: activeTemplate.title, issueDate, status: "Issued",
      verificationUrl: studentProfileUrl(student.id),
    }));
    try {
      localStorage.setItem(`studentflow:${key}`, JSON.stringify([...issued, ...previous]));
      window.dispatchEvent(new Event("studentflow-data"));
    } catch { setNotice("Issuance history could not be saved in browser storage."); }
    window.setTimeout(() => { window.print(); setShowPrint(false); }, 120);
  };

  const printTemplate = templates.find((t) => t.id === selectedTemplate);
  const printMarkup = showPrint && printTemplate ? (
    <div className={styles.printRoot}>
      {printStudents.map((student) => (
        <div className={`${styles.printPage} ${isCard ? styles.printCard : styles.printCertificate}`} key={student.id} style={{ width: printTemplate.width, height: printTemplate.height }}>
          {printTemplate.background && <img className={styles.printBackground} src={printTemplate.background} alt="" />}
          {printTemplate.elements.map((el) => (
            <div key={el.id} className={styles.printElement} style={{ left: `${(el.x / printTemplate.width) * 100}%`, top: `${(el.y / printTemplate.height) * 100}%`, width: `${(el.width / printTemplate.width) * 100}%`, fontSize: el.fontSize, color: el.color, fontWeight: el.bold ? 700 : 400, textAlign: el.align }}>
              {el.type === "qr" ? <QRCodeSVG value={studentProfileUrl(student.id)} size={Math.max(80, el.width)} level="M" /> : el.type === "image" ? (student.photoUrl ? <img src={student.photoUrl} alt="Student" /> : <span className={styles.photoFallback}>Photo</span>) : fieldValue(el.field, student, issueDate, institution)}
            </div>
          ))}
        </div>
      ))}
    </div>
  ) : null;

  return (
    <div className={styles.root}>
      <div className={styles.heading}>
        <div><span className={styles.eyebrow}>STUDY ARENA / DOCUMENTS</span><h2>{isCard ? "Student ID Card Studio" : "Certificate Studio"}</h2><p>{isCard ? "Design identity cards, generate unique student QR codes and print cards individually or in batches." : "Build certificate templates, preview student data and issue certificates individually or in batches."}</p></div>
        <div className={styles.switcher}><button className={mode === "issue" ? styles.active : ""} onClick={() => setMode("issue")}>Issue / Print</button><button className={mode === "builder" ? styles.active : ""} onClick={() => setMode("builder")}>Template Builder</button></div>
      </div>
      {notice && <div className={styles.notice} role="status">{notice}<button onClick={() => setNotice("")}>×</button></div>}
      {studentError && <div className={styles.error}>{studentError}</div>}

      {mode === "builder" ? (
        <div className={styles.builderLayout}>
          <aside className={styles.controls}>
            <section className={styles.panel}><h3>Saved Templates</h3><div className={styles.templateList}>{templates.length ? templates.map((item) => <div className={styles.templateRow} key={item.id}><button onClick={() => loadTemplate(item.id)}>{item.title}</button><button className={styles.deleteButton} onClick={() => deleteTemplate(item.id)} aria-label={`Delete ${item.title}`}>×</button></div>) : <p className={styles.muted}>No templates saved yet.</p>}</div><button className={styles.secondary} onClick={() => { setTemplate(newTemplate(kind)); setSelectedTemplate(""); }}>＋ New Template</button></section>
            <section className={styles.panel}><h3>Template Details</h3><label>Template name<input value={template.title} onChange={(e) => setTemplateProp({ title: e.target.value })} /></label><label>Description<textarea value={template.description} onChange={(e) => setTemplateProp({ description: e.target.value })} rows={2} /></label><label>Institution name<input value={institution} onChange={(e) => setInstitution(e.target.value)} /></label><label className={styles.upload}>Upload background<input type="file" accept="image/*" onChange={(e) => void uploadBackground(e.target.files?.[0])} /></label>{backgroundBusy && <p className={styles.muted}>Processing image…</p>}</section>
            <section className={styles.panel}><h3>Add Student Fields</h3><select value={fieldToAdd} onChange={(e) => setFieldToAdd(e.target.value)}>{FIELD_OPTIONS.map((field) => <option value={field.field} key={field.field}>{field.label}</option>)}</select><button className={styles.primary} onClick={addField}>＋ Add Field</button><button className={styles.primary} onClick={saveTemplate}>Save Template</button></section>
          </aside>
          <section className={styles.canvasPanel}>
            <div className={styles.canvasToolbar}><strong>{template.title}</strong><div><button onClick={() => setZoom((v) => Math.max(.25, v - .1))}>−</button><span>{Math.round(zoom * 100)}%</span><button onClick={() => setZoom((v) => Math.min(1.2, v + .1))}>＋</button></div></div>
            <div className={styles.canvasScroll}><div className={styles.canvas} style={{ width: template.width, height: template.height, transform: `scale(${zoom})`, backgroundImage: template.background ? `url(${template.background})` : undefined }}>
              {!template.background && <div className={styles.canvasWatermark}>{isCard ? "STUDENT ID CARD" : "CERTIFICATE DESIGN"}</div>}
              {template.elements.map((el) => <Rnd key={el.id} bounds="parent" scale={zoom} position={{ x: el.x, y: el.y }} size={{ width: el.width, height: el.type === "qr" || el.type === "image" ? el.width : "auto" }} onDragStop={(_e, d) => updateElement(el.id, { x: d.x, y: d.y })} onResizeStop={(_e, _dir, ref, _delta, pos) => updateElement(el.id, { x: pos.x, y: pos.y, width: Number.parseInt(ref.style.width, 10) })}>
                <div className={styles.canvasElement} style={{ color: el.color, fontSize: el.fontSize, fontWeight: el.bold ? 700 : 400, textAlign: el.align }}>
                  {el.type === "qr" ? <QRCodeSVG value="https://study-arena.example/verify/student/preview" size={Math.min(el.width, 120)} /> : el.type === "image" ? <div className={styles.photoFallback}>Student Photo</div> : `[${el.label}]`}
                  <div className={styles.elementTools}><input type="color" value={el.color} onChange={(e) => updateElement(el.id, { color: e.target.value })} /><button onClick={() => updateElement(el.id, { fontSize: Math.max(10, el.fontSize - 2) })}>A−</button><button onClick={() => updateElement(el.id, { fontSize: el.fontSize + 2 })}>A+</button><button onClick={() => setTemplateProp({ elements: template.elements.filter((x) => x.id !== el.id) })}>×</button></div>
                </div>
              </Rnd>)}
            </div></div>
          </section>
        </div>
      ) : (
        <div className={styles.issueLayout}>
          <section className={styles.panel}>
            <div className={styles.panelHeading}><h3>Student Roster</h3><span>{students.length} students</span></div>
            <input className={styles.search} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, admission no. or batch…" />
            {loadingStudents ? <p className={styles.muted}>Loading admitted students…</p> : <div className={styles.roster}>
              {filteredStudents.map((student) => <label className={styles.studentRow} key={student.id}><input type="checkbox" checked={selectedStudentIds.includes(student.id)} onChange={() => toggleStudent(student.id)} /><span><strong>{student.name || "Unnamed student"}</strong><small>{student.admissionNo || "No admission number"} · {student.batch || "No batch"}</small></span><a href={studentProfileUrl(student.id)} target="_blank" rel="noreferrer">Profile</a></label>)}
              {!filteredStudents.length && <p className={styles.muted}>No students found. New admissions appear here after the student record is saved.</p>}
            </div>}
            <div className={styles.selectionFooter}><span>{selectedStudentIds.length} selected</span><button className={styles.secondary} onClick={() => setSelectedStudentIds(filteredStudents.map((s) => s.id))}>Select all filtered</button><button className={styles.secondary} onClick={() => setSelectedStudentIds([])}>Clear</button></div>
          </section>
          <section className={styles.panel}>
            <h3>Issuance Settings</h3>
            <label>Saved template<select value={selectedTemplate} onChange={(e) => setSelectedTemplate(e.target.value)}><option value="">Select template</option>{templates.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label>
            <label>Issue date<input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} /></label>
            <label>Institution name<input value={institution} onChange={(e) => setInstitution(e.target.value)} /></label>
            <div className={styles.infoBox}>{isCard ? "Each ID card receives a QR code linked to that student's unique database record." : "Certificate fields are automatically filled from the selected student's admission record."} QR verification requires an authorised login to view private details.</div>
            <button className={styles.primary} onClick={issueSelected} disabled={!selectedTemplate || selectedStudentIds.length === 0}>Preview & Print {isCard ? "ID Cards" : "Certificates"} ({selectedStudentIds.length})</button>
            <button className={styles.secondary} onClick={() => exportCsv(`${kind}-issued-history.csv`, readRecords(STORAGE.issued(kind)))}>Export Issuance History</button>
          </section>
          <section className={styles.panel}>
            <h3>Saved Templates</h3>
            {templates.length ? templates.map((item) => <div className={styles.templateRow} key={item.id}><button onClick={() => { setSelectedTemplate(item.id); setMode("builder"); }}>{item.title}</button><span>{item.width} × {item.height}</span></div>) : <p className={styles.muted}>Create and save a template in Template Builder first.</p>}
            <button className={styles.secondary} onClick={() => setMode("builder")}>Open Template Builder</button>
          </section>
        </div>
      )}
      {showPrint && <div className={styles.modalBackdrop}><div className={styles.modal}><h3>Confirm issuance</h3><p>{printStudents.length} {isCard ? "ID card(s)" : "certificate(s)"} will be generated using <strong>{printTemplate?.title}</strong>.</p><p>Issuance history will be recorded in this browser. Print preview will open next.</p><div><button className={styles.secondary} onClick={() => setShowPrint(false)}>Cancel</button><button className={styles.primary} onClick={runPrint}>Confirm & Print</button></div></div></div>}
      {showPrint && printMarkup && typeof document !== "undefined" ? createPortal(printMarkup, document.body) : null}
    </div>
  );
}

function GalleryManager({ students, notice, setNotice }: { students: DocStudent[]; notice: string; setNotice: (value: string) => void }) {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Awards & Achievements");
  const [description, setDescription] = useState("");
  const [studentId, setStudentId] = useState("");
  const [status, setStatus] = useState<GalleryItem["status"]>("Published");
  const [eventDate, setEventDate] = useState(nowDate());
  const [imageData, setImageData] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");

  const load = () => setItems(readRecords(STORAGE.gallery) as GalleryItem[]);
  useEffect(() => { load(); const handler = () => load(); window.addEventListener("studentflow-data", handler); return () => window.removeEventListener("studentflow-data", handler); }, []);
  const filtered = useMemo(() => items.filter((item) => `${item.title} ${item.category} ${item.studentName}`.toLowerCase().includes(search.toLowerCase())), [items, search]);

  const save = () => {
    if (!title.trim() || !imageData) { setNotice("Enter a title and upload an achievement photo."); return; }
    const linked = students.find((student) => student.id === studentId);
    try {
      const record = upsertRecord(STORAGE.gallery, { title: title.trim(), category, description, imageData, studentId, studentName: linked?.name || "", status, eventDate });
      setItems((current) => [record as GalleryItem, ...current.filter((item) => item.id !== record.id)]);
      setTitle(""); setDescription(""); setStudentId(""); setImageData(""); setStatus("Published");
      setNotice("Achievement photo saved. Published items are marked for the Student Achievements feed.");
    } catch { setNotice("Browser storage is full. Reduce the image size or remove older gallery items."); }
  };

  const changeStatus = (item: GalleryItem, next: GalleryItem["status"]) => { upsertRecord(STORAGE.gallery, { ...item, status: next }, item.id); load(); };
  const deleteItem = (id: string) => { if (!window.confirm("Delete this gallery photo?")) return; removeRecord(STORAGE.gallery, id); load(); };

  return (
    <div className={styles.root}>
      <div className={styles.heading}><div><span className={styles.eyebrow}>STUDY ARENA / DOCUMENTS</span><h2>Gallery & Achievements</h2><p>Upload student achievements, competition photos, exhibitions and institute events. Publish selected photos for the Student Achievements feed.</p></div><span className={styles.countBadge}>{items.filter((item) => item.status === "Published").length} published</span></div>
      {notice && <div className={styles.notice} role="status">{notice}<button onClick={() => setNotice("")}>×</button></div>}
      <div className={styles.galleryLayout}>
        <section className={styles.panel}>
          <h3>Upload Achievement Photo</h3>
          <label>Photo title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. National Art Competition Winner" /></label>
          <label>Category<select value={category} onChange={(e) => setCategory(e.target.value)}>{["Awards & Achievements", "Competition", "Exhibition", "Workshop", "Class Activity", "Event", "Other"].map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>Link to student (optional)<select value={studentId} onChange={(e) => setStudentId(e.target.value)}><option value="">Institute / Group achievement</option>{students.map((student) => <option value={student.id} key={student.id}>{student.name} — {student.admissionNo}</option>)}</select></label>
          <label>Achievement date<input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} /></label>
          <label>Description<textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Achievement details…" /></label>
          <label className={styles.upload}>Choose photo<input type="file" accept="image/*" onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; setBusy(true); try { setImageData(await compressImage(file)); } catch (error) { setNotice(error instanceof Error ? error.message : "Image upload failed."); } finally { setBusy(false); } }} /></label>
          {imageData && <img className={styles.uploadPreview} src={imageData} alt="Selected achievement preview" />}
          <label>Visibility<select value={status} onChange={(e) => setStatus(e.target.value as GalleryItem["status"])}><option>Published</option><option>Draft</option><option>Hidden</option></select></label>
          <div className={styles.infoBox}>Published photos are flagged for the Student Portal gallery. This ZIP stores uploads in this browser until a shared storage bucket is configured.</div>
          <button className={styles.primary} disabled={busy} onClick={save}>{busy ? "Processing photo…" : "Save Gallery Photo"}</button>
        </section>
        <section className={styles.panel}>
          <div className={styles.panelHeading}><h3>Gallery Library</h3><span>{items.length} items</span></div>
          <input className={styles.search} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search gallery…" />
          {filtered.length ? <div className={styles.galleryGrid}>{filtered.map((item) => <article className={styles.galleryCard} key={item.id}><img src={item.imageData} alt={item.title} /><div className={styles.galleryCardBody}><strong>{item.title}</strong><small>{item.category} · {item.studentName || "Institute"}</small><p>{item.description}</p><div className={styles.galleryActions}><select value={item.status} onChange={(e) => changeStatus(item, e.target.value as GalleryItem["status"])}><option>Published</option><option>Draft</option><option>Hidden</option></select><button className={styles.deleteButton} onClick={() => deleteItem(item.id)}>Delete</button></div></div></article>)}</div> : <p className={styles.muted}>No gallery photos yet. Upload the first achievement photo.</p>}
        </section>
      </div>
      <div className={styles.footerNote}>Student visibility rule: only Published items should appear in the Student Achievements page; Draft and Hidden items remain admin-only.</div>
    </div>
  );
}
