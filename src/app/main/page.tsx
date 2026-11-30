
"use client";

import Link from "next/link";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getValidSupabaseUser } from "@/lib/supabase/valid-user";

type Accent = "purple" | "blue" | "green" | "orange" | "pink" | "indigo";

type Module = {

    number: string;

    category: string;

    title: string;

    description: string;

    tag: string;

    accent: Accent;

    icon: string;

};

const modules: Module[] = [

    {

        number: "01",

        category: "STUDENTS",

        title: "Student Management",

        description: "Manage student profiles, academic records, contacts and essential information from one place.",

        tag: "Smart records",

        accent: "purple",

        icon: "◎",

    },

    {

        number: "02",

        category: "ADMISSIONS",

        title: "Enquiry Manager",

        description: "Capture enquiries, track follow-ups and keep your admission pipeline organised.",

        tag: "Easy follow-up",

        accent: "blue",

        icon: "↗",

    },

    {

        number: "03",

        category: "DAILY TRACKING",

        title: "Attendance",

        description: "Record daily attendance quickly and keep accurate student attendance history.",

        tag: "Quick entry",

        accent: "green",

        icon: "✓",

    },

    {

        number: "04",

        category: "FINANCE",

        title: "Fees Management",

        description: "Track collections, pending fees, payment history and financial activity with clarity.",

        tag: "Live records",

        accent: "orange",

        icon: "₹",

    },

    {

        number: "05",

        category: "SCHEDULING",

        title: "Classes & Batches",

        description: "Organise batches, classes, schedules and student assignments without paperwork.",

        tag: "Smart planning",

        accent: "pink",

        icon: "▦",

    },

    {

        number: "06",

        category: "ANALYTICS",

        title: "Reports & Insights",

        description: "Understand institute activity through clear reports and useful management insights.",

        tag: "Instant reports",

        accent: "indigo",

        icon: "↗",

    },

];

const steps = [

    {

        number: "01",

        title: "Set up your institute",

        text: "Create your institute structure and organise the information you need.",

    },

    {

        number: "02",

        title: "Manage daily operations",

        text: "Handle students, attendance, fees, batches and enquiries from one platform.",

    },

    {

        number: "03",

        title: "Track and improve",

        text: "Use organised records and reports to understand what is happening.",

    },

];

const extendedFeatures = [

    {

        number: "01",

        title: "Smart Attendance",

        text: "QR, manual and structured attendance workflows with clear daily records.",

        tag: "Attendance",

        icon: "✓",

    },

    {

        number: "02",

        title: "Fees & Payments",

        text: "Track fee structures, collections, pending amounts, receipts and payment history.",

        tag: "Finance",

        icon: "₹",

    },

    {

        number: "03",

        title: "Exams & Results",

        text: "Create exams, record marks, publish results and review student performance.",

        tag: "Academics",

        icon: "A+",

    },

    {

        number: "04",

        title: "Communication",

        text: "Keep parents, students, teachers and administrators connected with timely updates.",

        tag: "Messaging",

        icon: "↗",

    },

    {

        number: "05",

        title: "Income & Expense",

        text: "Organise institute income and expenses with period-based financial visibility.",

        tag: "Finance",

        icon: "▣",

    },

    {

        number: "06",

        title: "Enquiry CRM",

        text: "Capture leads, assign follow-ups and track enquiry progress through admission.",

        tag: "Admissions",

        icon: "◎",

    },

    {

        number: "07",

        title: "Staff Management",

        text: "Manage staff roles, attendance, classes, leaves and operational responsibilities.",

        tag: "Staff",

        icon: "◉",

    },

    {

        number: "08",

        title: "Student & Parent Access",

        text: "Give students and parents a focused view of attendance, fees, homework and notices.",

        tag: "Portal",

        icon: "◌",

    },

    {

        number: "09",

        title: "Reports & Analytics",

        text: "Turn daily institute records into useful attendance, finance and performance reports.",

        tag: "Insights",

        icon: "↗",

    },

];



const reviewCards = [

    {

        quote: "A single place for student records, fees, attendance and daily institute operations.",

        role: "Example institute owner",

    },

    {

        quote: "The dashboard makes it easier to understand what needs attention without checking multiple registers.",

        role: "Example administrator",

    },

    {

        quote: "Students, batches and enquiries can follow the same organised workflow instead of separate files.",

        role: "Example academic coordinator",

    },

    {

        quote: "Clear reports help the management team review institute activity more consistently.",

        role: "Example institute director",

    },

];

function goToLogin() {

    window.location.href = "/login";

}

function ModuleIcon({ icon }: {

    icon: string;

}) {

    return <div className="moduleVisual">{icon}</div>;

}

type OverviewData = {
    students: number | null;
    batches: number | null;
    families: number | null;
    staff: number | null;
    loading: boolean;
};

const emptyOverview: OverviewData = {
    students: null,
    batches: null,
    families: null,
    staff: null,
    loading: true,
};

export default function MainPage() {
    const [menuOpen, setMenuOpen] = useState(false);
    const [overview, setOverview] = useState<OverviewData>(emptyOverview);

    useEffect(() => {
        let cancelled = false;

        async function loadOverview() {
            try {
                const supabase = createClient();
                const user = await getValidSupabaseUser(supabase);

                if (!user) {
                    if (!cancelled) setOverview({ ...emptyOverview, loading: false });
                    return;
                }

                const { data: profile, error: profileError } = await supabase
                    .from("profiles")
                    .select("institute_id")
                    .eq("id", user.id)
                    .maybeSingle();

                if (profileError || !profile?.institute_id) {
                    if (!cancelled) setOverview({ ...emptyOverview, loading: false });
                    return;
                }

                const instituteId = profile.institute_id;

                const db = supabase as any;
                const countRows = async (table: string) => {
                    const { count, error } = await db
                        .from(table)
                        .select("id", { count: "exact", head: true })
                        .eq("institute_id", instituteId);

                    return error ? null : (count ?? 0);
                };

                const [students, batches, families, staff] = await Promise.all([
                    countRows("students"),
                    countRows("batches"),
                    countRows("families"),
                    countRows("staff"),
                ]);

                if (!cancelled) {
                    setOverview({ students, batches, families, staff, loading: false });
                }
            } catch {
                if (!cancelled) setOverview({ ...emptyOverview, loading: false });
            }
        }

        void loadOverview();
        return () => { cancelled = true; };
    }, []);

    const scrollTo = useCallback((id: string) => {

        document.getElementById(id)?.scrollIntoView({

            behavior: "smooth",

            block: "start",

        });

    }, []);

    return (<main className="studentFlowPage">

      <nav className="siteNav">

        <Link href="/" className="brand">

          <span className="brandMark">S</span>

          <span>STUDY ARENA</span>

        </Link>

        <div className="navLinks">

          <button type="button" onClick={() => scrollTo("features")}>Features</button>

          <button type="button" onClick={() => scrollTo("admin-panel")}>Admin Panel</button>

          <button type="button" onClick={() => scrollTo("communication")}>Communication</button>

          <button type="button" onClick={() => scrollTo("whatsapp-bot")}>WhatsApp Support</button>

          

          <button type="button" onClick={() => scrollTo("reviews")}>Reviews</button>

          <button type="button" onClick={() => scrollTo("contact-support")}>Contact</button>

        </div>

        <div className="navActions">

          <button type="button" className="navLogin" onClick={goToLogin}>

            Login

          </button>

          <Link href="/admin/academic-management" className="navSignup">

            Admission

          </Link>

        </div>

        <button type="button" className={`tabletMenuButton${menuOpen ? " active" : ""}`} onClick={() => setMenuOpen((open) => !open)} aria-label="Open navigation menu" aria-expanded={menuOpen}>

          <span />

          <span />

          <span />

          <span />

        </button>

        {menuOpen && (<div className="tabletMenu">

            <button type="button" onClick={() => { setMenuOpen(false); scrollTo("features"); }}>

              <span>Features</span><span>→</span>

            </button>

            <button type="button" onClick={() => { setMenuOpen(false); scrollTo("admin-panel"); }}>

              <span>Admin Panel</span><span>→</span>

            </button>

            <button type="button" onClick={() => { setMenuOpen(false); scrollTo("communication"); }}>

              <span>Communication</span><span>→</span>

            </button>

            <button type="button" onClick={() => { setMenuOpen(false); scrollTo("workflow"); }}>

              <span>How It Works</span><span>→</span>

            </button>

            <button type="button" onClick={() => { setMenuOpen(false); scrollTo("contact-support"); }}>

              <span>Support</span><span>→</span>

            </button>

            <button type="button" onClick={() => { setMenuOpen(false); scrollTo("reviews"); }}>

              <span>Reviews</span><span>→</span>

            </button>

            <button type="button" onClick={() => { setMenuOpen(false); scrollTo("contact-support"); }}>

              <span>Contact</span><span>→</span>

            </button>

            <button type="button" onClick={() => { setMenuOpen(false); goToLogin(); }}>

              <span>Login</span><span>→</span>

            </button>

            <Link href="/admin/academic-management" className="tabletMenuSignup" onClick={() => setMenuOpen(false)}>

              <span>Admission</span><span>↗</span>

            </Link>

          </div>)}

      </nav>

      <section className="hero">

        <div className="heroGlow heroGlowOne"/>

        <div className="heroGlow heroGlowTwo"/>

        <div className="heroInner">

          <div className="heroCopy">

            <div className="eyebrow">

              <span className="eyebrowDot"/>

              SMART INSTITUTE MANAGEMENT

            </div>

            <h1>

              Run your institute

              <br />

              <span>with clarity.</span>

            </h1>

            <p>

              STUDY ARENA brings students, admissions, attendance, fees,

              batches and reports into one clean management platform.

            </p>

            <div className="heroActions">

              <Link href="/login" className="buttonPrimary">

                Open Dashboard <span>→</span>

              </Link>

              <Link href="/admin/academic-management" className="buttonSecondary">

                Admission

              </Link>

            </div>

            <div className="heroTrust">

              <span>●</span> Built for modern educational institutes

            </div>

          </div>

          <div className="heroDashboard" aria-hidden="true">

            <div className="dashboardTop">

              <div>

                <span className="miniLabel">OVERVIEW</span>

                <strong>Institute Dashboard</strong>

              </div>

              <span className="livePill">

                <i /> Live

              </span>

            </div>

            <div className="dashboardStats">
              <div className="dashStat purpleStat">
                <span>Total students</span>
                <strong>{overview.loading ? "…" : overview.students === null ? "—" : overview.students.toLocaleString("en-IN")}</strong>
                <small>Institute records</small>
              </div>
              <div className="dashStat blueStat">
                <span>Classes & batches</span>
                <strong>{overview.loading ? "…" : overview.batches === null ? "—" : overview.batches.toLocaleString("en-IN")}</strong>
                <small>Configured batches</small>
              </div>
              <div className="dashStat greenStat">
                <span>Families</span>
                <strong>{overview.loading ? "…" : overview.families === null ? "—" : overview.families.toLocaleString("en-IN")}</strong>
                <small>Parent records</small>
              </div>
            </div>

            <div className="dashboardChart">

              <div className="chartHeader">

                <span>Institute data overview</span>

                <span>{overview.loading ? "Loading" : "Live data"}</span>

              </div>

              <div className="chartBars liveOverviewBars">
                {[overview.students, overview.batches, overview.families, overview.staff].map((value, index, values) => {
                  const max = Math.max(1, ...values.filter((item): item is number => item !== null));
                  const height = value === null ? 8 : Math.max(12, Math.round((value / max) * 100));
                  return <i key={index} style={{ height: `${height}%` }} title={["Students", "Batches", "Families", "Staff"][index]} />;
                })}
              </div>

            </div>

            <div className="dashboardBottom">
              <span><b /> Students</span>
              <span><b /> Batches</span>
              <span><b /> Families</span>
              <span><b /> Staff</span>
            </div>

          </div>

        </div>

        <div className="heroStats liveHeroStats">
          <div><strong>{overview.loading ? "…" : overview.students === null ? "—" : overview.students.toLocaleString("en-IN")}</strong><span>Registered students</span></div>
          <div><strong>{overview.loading ? "…" : overview.staff === null ? "—" : overview.staff.toLocaleString("en-IN")}</strong><span>Staff records</span></div>
          <div><strong>{overview.loading ? "…" : overview.batches === null ? "—" : overview.batches.toLocaleString("en-IN")}</strong><span>Active batches</span></div>
        </div>

      </section>

      <section id="features" className="section featuresSection">

        <div className="sectionHeading">

          <span className="sectionKicker">CORE MODULES</span>

          <h2>

            Everything your institute needs,

            <br />

            <span>in one system.</span>

          </h2>

          <p>

            Designed around the everyday work of schools, coaching centres and

            educational institutes.

          </p>

        </div>

        <div className="moduleGrid">

          {modules.map((item) => (<article className={`moduleCard ${item.accent}`} key={item.number}>

              <div className="moduleCardTop">

                <span>{item.number}</span>

                <span className="moduleStatus"><i /> Active</span>

              </div>

              <ModuleIcon icon={item.icon}/>

              <div className="moduleCardBody">

                <span className="moduleCategory">{item.category}</span>

                <h3>{item.title}</h3>

                <p>{item.description}</p>

                <span className="moduleTag">{item.tag}</span>

              </div>

            </article>))}

        </div>

      </section>

      <section id="admin-panel" className="section adminModulesSection" style={{ background: "#f8faff" }}>

        <div className="sectionHeading">

          <span className="sectionKicker">WEB DASHBOARD</span>

          <h2>

            Powerful Admin Panel

          </h2>

          <p>

            Complete web dashboard to manage your institute. Real-time data, beautiful interface.

          </p>

        </div>

        <div

          className="adminModulesGrid"

          style={{

            display: "grid",

            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",

            gap: 16,

            maxWidth: 1120,

            margin: "0 auto",

          }}

        >

          {[

            { number: "01", title: "Dashboard", description: "Institute overview, totals, recent activity and key statistics.", icon: "▦" },

            { number: "02", title: "Students", description: "Student profiles, academic details and contact records.", icon: "♙" },

            { number: "03", title: "Families & Parents", description: "Family information and linked student records.", icon: "♧" },

            { number: "04", title: "Attendance", description: "Daily attendance entry and attendance history.", icon: "✓" },

            { number: "05", title: "Batches & Classes", description: "Organise batches, class schedules and student assignments.", icon: "▤" },

            { number: "06", title: "Tuition Fees", description: "Fee plans, collections, dues and payment records.", icon: "₹" },

            { number: "07", title: "Fees Reports", description: "Review fee collections, pending payments and summaries.", icon: "▥" },

            { number: "08", title: "Income & Expense", description: "Track income, expenses, categories and profit/loss summaries.", icon: "⇄" },

            { number: "09", title: "Staff Manager", description: "Maintain staff profiles, roles and work information.", icon: "♙" },

            { number: "10", title: "Enquiry Manager", description: "Capture enquiries, follow up with leads and track admissions.", icon: "↗" },

            { number: "11", title: "Performance", description: "Review student progress, marks and performance trends.", icon: "⌁" },

            { number: "12", title: "Study Material", description: "Organise learning resources and share study materials.", icon: "▣" },

            { number: "13", title: "Online Exams", description: "Create exams, manage questions and review student results.", icon: "A+" },

            { number: "14", title: "Audit Logs", description: "Review recorded activities and administrative changes.", icon: "◷" },

            { number: "15", title: "Reports & Analytics", description: "View organised reports across institute operations.", icon: "▥" },

          ].map((item) => (

            <article

              key={item.number}

              style={{

                padding: "22px 20px",

                border: "1px solid #e5eaf3",

                borderRadius: 16,

                background: "#ffffff",

                boxShadow: "0 8px 24px rgba(24, 39, 75, 0.045)",

                minHeight: 155,

              }}

            >

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>

                <span style={{ display: "grid", placeItems: "center", width: 40, height: 40, borderRadius: 12, background: "#eef2ff", color: "#5145cd", fontSize: 19, fontWeight: 800 }}>

                  {item.icon}

                </span>

                <span style={{ color: "#9aa4b5", fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>{item.number}</span>

              </div>

              <h3 style={{ margin: "0 0 8px", color: "#172033", fontSize: 16, fontWeight: 750 }}>{item.title}</h3>

              <p style={{ margin: 0, color: "#667085", fontSize: 13, lineHeight: 1.65 }}>{item.description}</p>

            </article>

          ))}

        </div>

        <div style={{ textAlign: "center", marginTop: 30 }}>

          <Link href="/admin/academic-management" className="buttonPrimary">

            Open Admin Panel <span>→</span>

          </Link>

        </div>

      </section>

      <section className="section" aria-label="Trusted institutes">

        <div className="sectionHeading">

          <span className="sectionKicker">OUR NETWORK</span>

          <h2>

            Built for

            <br />

            <span>educational institutes.</span>

          </h2>

          <p>

            STUDY ARENA is designed for coaching centres, tuition classes,

            schools and growing educational teams that want their daily

            operations in one place.

          </p>

        </div>

        <div className="processGrid">

          <div className="processCard">

            <span className="processNumber">01</span>

            <div className="processIcon">C</div>

            <h3>Coaching Centres</h3>

            <p>Manage students, batches, fees, attendance and enquiries together.</p>

          </div>

          <div className="processCard">

            <span className="processNumber">02</span>

            <div className="processIcon">S</div>

            <h3>Schools</h3>

            <p>Keep academic and administrative records structured and accessible.</p>

          </div>

          <div className="processCard">

            <span className="processNumber">03</span>

            <div className="processIcon">T</div>

            <h3>Tuition Institutes</h3>

            <p>Reduce repetitive work across attendance, fees and student follow-ups.</p>

          </div>

          <div className="processCard">

            <span className="processNumber">04</span>

            <div className="processIcon">I</div>

            <h3>Growing Institutes</h3>

            <p>Start with essentials and expand modules as your institute grows.</p>

          </div>

        </div>

      </section>

      <section id="communication" className="aboutSection">

        <div className="aboutCard">

          <div>

            <span className="sectionKicker">COMMUNICATION</span>

            <h2>

              Keep parents

              <br />

              <span>in the loop.</span>

            </h2>

          </div>

          <div className="aboutContent">

            <p>

              STUDY ARENA can organise parent and student communication around

              the information they need: fees, attendance, results, homework,

              notices and important institute updates.

            </p>

            <div className="featureChecks">

              <div><b>✓</b><span>Fees summary & payment history</span></div>

              <div><b>✓</b><span>Today&apos;s attendance</span></div>

              <div><b>✓</b><span>Exam results & reports</span></div>

              <div><b>✓</b><span>Notices & homework updates</span></div>

              <div><b>✓</b><span>Custom institute messages</span></div>

            </div>

          </div>

        </div>

      </section>

            <section id="whatsapp-bot" className="aboutSection chatbotSection"><div className="aboutCard chatbotCard"><div className="chatbotIntro"><span className="sectionKicker">PARENT & STUDENT SUPPORT</span><h2>Important updates, <br /><span>right on WhatsApp.</span></h2><p>Give families a simple way to review institute information and receive timely updates. Live messaging requires approved WhatsApp Business/API integration.</p><div className="featureChecks"><div><b>✓</b><span>Fee summaries and payment history</span></div><div><b>✓</b><span>Attendance, results and notices</span></div><div><b>✓</b><span>Homework and institute announcements</span></div><div><b>✓</b><span>Mobile-friendly family access</span></div></div></div><div className="chatWindow"><div className="chatWindowTop"><span className="chatAvatar">S</span><span><strong>STUDY ARENA</strong><small>Institute support · Example preview</small></span><i>●</i></div><div className="chatMessages"><div className="chatBubble received">Welcome to STUDY ARENA! Choose the information you need.<small>11:27 AM</small></div><div className="chatBubble sent">Fees summary<small>11:28 AM ✓✓</small></div><div className="chatBubble received"><strong>Fee summary</strong><br />Student: Example Student<br />Paid: ₹12,000<br />Pending: ₹3,000<small>11:28 AM</small></div><div className="chatQuickReplies"><span>Attendance</span><span>Exam results</span><span>Notices</span></div></div><div className="chatComposer"><span>Type a message…</span><b>➤</b></div><p className="chatDisclaimer">Illustrative preview only — live messaging needs WhatsApp Business/API setup.</p></div></div></section>

    <section className="section">

        <div className="sectionHeading">

          <span className="sectionKicker">FEATURES</span>

          <h2>

            Everything your institute needs,

            <br />

            <span>in one system.</span>

          </h2>

          <p>

            From attendance and fees to staff, enquiries, exams and reports,

            keep the core work of your institute connected.

          </p>

        </div>

        <div className="moduleGrid">

          {extendedFeatures.map((item) => (<article className="moduleCard purple" key={item.number}>

              <div className="moduleCardTop">

                <span>{item.number}</span>

                <span className="moduleStatus"><i /> Active</span>

              </div>

              <div className="moduleVisual">{item.icon}</div>

              <div className="moduleCardBody">

                <span className="moduleCategory">{item.tag}</span>

                <h3>{item.title}</h3>

                <p>{item.text}</p>

                <span className="moduleTag">Included</span>

              </div>

            </article>))}

        </div>

      </section>

      <section className="processSection">

        <div className="sectionHeading">

          <span className="sectionKicker">REFER & GROW</span>

          <h2>

            Grow your institute

            <br />

            <span>network.</span>

          </h2>

          <p>

            Share STUDY ARENA with another institute and keep your professional

            network connected around better institute management.

          </p>

        </div>

        <div className="processGrid">

          <div className="processCard">

            <span className="processNumber">01</span>

            <div className="processIcon">1</div>

            <h3>Share</h3>

            <p>Share STUDY ARENA with another institute or education team.</p>

          </div>

          <div className="processCard">

            <span className="processNumber">02</span>

            <div className="processIcon">2</div>

            <h3>They Admission</h3>

            <p>They create an account and begin organising their institute.</p>

          </div>

          <div className="processCard">

            <span className="processNumber">03</span>

            <div className="processIcon">3</div>

            <h3>Stay Connected</h3>

            <p>Keep a growing network of institutes using structured workflows.</p>

          </div>

        </div>

      </section>

      <section id="workflow" className="workflowSection">

        <div className="workflowInner">

          <div className="workflowCopy">

            <span className="sectionKicker">ONE PLATFORM</span>

            <h2>

              Less paperwork.

              <br />

              <span>More control.</span>

            </h2>

            <p>

              Keep your institute operations connected instead of switching

              between registers, spreadsheets and separate tools.

            </p>

            <div className="featureChecks">

              <div><b>✓</b><span>Centralised student records</span></div>

              <div><b>✓</b><span>Faster daily operations</span></div>

              <div><b>✓</b><span>Organised admissions and enquiries</span></div>

              <div><b>✓</b><span>Clear financial and performance reports</span></div>

            </div>

          </div>

          <div className="workflowCard">

            <div className="workflowCardHeader">

              <span>MANAGEMENT FLOW</span>

              <em>STUDY ARENA</em>

            </div>

            {steps.map((step, index) => (<div className="workflowRow" key={step.number}>

                <span className="workflowNumber">{step.number}</span>

                <div>

                  <strong>{step.title}</strong>

                  <p>{step.text}</p>

                </div>

                <span className="workflowArrow">{index === steps.length - 1 ? "✓" : "→"}</span>

              </div>))}

          </div>

        </div>

      </section>

            <section id="app-preview" className="section appPreviewSection"><div className="sectionHeading"><span className="sectionKicker">MADE FOR EVERY SCREEN</span><h2>A clearer view of <br /><span>daily institute work.</span></h2><p>A look at the web dashboard and institute records. Sample values are illustrative, not live institute data.</p></div><div className="appPreviewGrid"><article className="appPreviewCard"><div className="appPreviewToolbar"><span>● ● ●</span><b>Dashboard</b><small>Overview</small></div><div className="appPreviewMetrics"><div><small>Total students</small><strong>1,248</strong></div><div><small>Attendance</small><strong>92.4%</strong></div><div><small>Fees status</small><strong>Updated</strong></div></div><div className="appPreviewChart"><span style={{ height: "38%" }}/><span style={{ height: "55%" }}/><span style={{ height: "48%" }}/><span style={{ height: "70%" }}/><span style={{ height: "62%" }}/><span style={{ height: "86%" }}/><span style={{ height: "76%" }}/></div><p>Dashboard preview · sample values</p></article><article className="appPreviewCard"><div className="appPreviewToolbar"><span>● ● ●</span><b>Institute records</b><small>Overview</small></div><div className="previewStudent"><i>AR</i><span><strong>Student profiles</strong><small>Contact and batch details</small></span><b>→</b></div><div className="previewStudent"><i>SK</i><span><strong>Attendance history</strong><small>Daily records</small></span><b>→</b></div><div className="previewStudent"><i>MP</i><span><strong>Fee information</strong><small>Paid and pending</small></span><b>→</b></div><div className="previewStudent"><i>NT</i><span><strong>Study materials</strong><small>Resources and notices</small></span><b>→</b></div><p>Interface preview · sample records</p></article></div></section>

    <section className="processSection">

        <div className="sectionHeading">

          <span className="sectionKicker">SIMPLE PROCESS</span>

          <h2>

            From setup to

            <br />

            <span>smooth operations.</span>

          </h2>

          <p>Start with the essentials and expand your system as your institute grows.</p>

        </div>

        <div className="processGrid">

          {steps.map((step, index) => (<div className="processCard" key={step.number}>

              <span className="processNumber">{step.number}</span>

              <div className="processIcon">{index + 1}</div>

              <h3>{step.title}</h3>

              <p>{step.text}</p>

            </div>))}

        </div>

      </section>

      <section id="about" className="aboutSection">

        <div className="aboutCard">

          <div>

            <span className="sectionKicker">MADE FOR MODERN INSTITUTES</span>

            <h2>

              Your institute.

              <br />

              <span>Your system.</span>

            </h2>

          </div>

          <div className="aboutContent">

            <p>

              STUDY ARENA is a focused management interface for keeping

              academic and administrative work organised, accessible and easy

              to operate.

            </p>

            <button className="darkButton" onClick={goToLogin}>

              Enter STUDY ARENA <span>→</span>

            </button>

          </div>

        </div>

      </section>

      <section id="contact-support" className="aboutSection contactSupportSection">

        <div className="aboutCard contactSupportCard">

          <div>

            <span className="sectionKicker">CONTACT & SUPPORT</span>

            <h2>Need help with your institute?<br /><span>Talk to our team.</span></h2>

            <p>Contact our team for onboarding, technical assistance and general product support.</p>

          </div>

          <div className="contactSupportGrid">

            <a className="contactSupportItem" href="https://wa.me/919863795417?text=Hello%20STUDY%20ARENA%2C%20I%20need%20help%20with%20the%20institute%20management%20system." target="_blank" rel="noreferrer">

              <span className="contactSupportIcon whatsappContactIcon">◉</span>

              <span><strong>Chat on WhatsApp</strong><small>9863795417 · Send an enquiry</small></span>

              <b>↗</b>

            </a>

            <a className="contactSupportItem" href="mailto:animeshdebnath445@gmail.com?subject=STUDY%20ARENA%20Support%20Enquiry&body=Hello%20STUDY%20ARENA%2C%0A%0AI%20need%20assistance%20with%20the%20institute%20management%20system.">

              <span className="contactSupportIcon emailContactIcon">✉</span>

              <span><strong>Email us</strong><small>animeshdebnath445@gmail.com</small></span>

              <b>↗</b>

            </a>

            <a className="contactSupportItem" href="tel:+919863795417">

              <span className="contactSupportIcon callContactIcon">☎</span>

              <span><strong>Call our team</strong><small>+91 98637 95417</small></span>

              <b>↗</b>

            </a>

            <a className="contactSupportItem" href="https://www.instagram.com/animesh.d_/" target="_blank" rel="noreferrer">

              <span className="contactSupportIcon instagramContactIcon">◎</span>

              <span><strong>Instagram</strong><small>@animesh.d_</small></span>

              <b>↗</b>

            </a>

          </div>

        </div>

      </section>

      <section id="reviews" className="section">

        <div className="sectionHeading">

          <span className="sectionKicker">REVIEWS</span>

          <h2>

            Built around

            <br />

            <span>real institute workflows.</span>

          </h2>

          <p>

            This section is ready for your real STUDY ARENA customer reviews.

            The cards below are example placeholders, not verified testimonials.

          </p>

        </div>

        <div className="moduleGrid">

          {reviewCards.map((review, index) => (<article className="moduleCard blue" key={review.role}>

              <div className="moduleCardTop">

                <span>0{index + 1}</span>

                <span className="moduleStatus"><i /> Example</span>

              </div>

              <div className="moduleVisual">“</div>

              <div className="moduleCardBody">

                <span className="moduleCategory">FEEDBACK</span>

                <h3>Institute experience</h3>

                <p>{review.quote}</p>

                <span className="moduleTag">{review.role}</span>

              </div>

            </article>))}

        </div>

      </section>

      <section className="ctaSection">

        <div className="ctaGlow"/>

        <div className="ctaContent">

          <span className="sectionKicker lightKicker">READY TO START?</span>

          <h2>

            Make institute management

            <br />

            <span>simple again.</span>

          </h2>

          <p>Open your dashboard and start managing your institute from one place.</p>

          <button className="ctaButton" onClick={goToLogin}>

            Admission <span>↗</span>

          </button>

        </div>

      </section>

      <footer className="siteFooter">

        <div className="footerMain">

          <div className="footerBrand">

            <span className="brandMark">S</span>

            <div>

              <strong>STUDY ARENA</strong>

              <span>Smart management for modern educational institutes.</span>

            </div>

          </div>

          <div className="footerLinks">

            <button type="button" onClick={() => scrollTo("features")}>Features</button>

            <button type="button" onClick={() => scrollTo("workflow")}>Workflow</button>

            <button type="button" onClick={() => scrollTo("about")}>About</button>

            <button type="button" onClick={goToLogin}>Login</button>

          </div>

        </div>

        <div className="footerBottom">

          <span>© 2026 STUDY ARENA. All rights reserved.</span>

          <span>Built for better institute management.</span>

        </div>

      </footer>

    </main>);

}

