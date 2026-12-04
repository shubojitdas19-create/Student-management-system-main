"use client";


import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  UserRound,
} from "lucide-react";
import {
  DEFAULT_INSTITUTE_LOGO,
  DEFAULT_INSTITUTE_NAME,
} from "@/lib/brand-settings";

type EnquiryForm = {
  student_name: string;
  phone: string;
  email: string;
  interested_course: string;
  message: string;
};

type PublicBatchOption = {
  id: string;
  name: string;
  course: string;
  status: string;
};

const INITIAL_FORM: EnquiryForm = {
  student_name: "",
  phone: "",
  email: "",
  interested_course: "",
  message: "",
};

const FALLBACK_COURSE_GROUPS: { category: string; items: string[] }[] = [
  {
    category: "School Academic Batches",
    items: [
      "Class 1 - English Medium",
      "Class 2 - English Medium",
      "Class 3 - English Medium",
      "Class 4 - English Medium",
      "Class 5 - English Medium",
      "Class 5 - Bengali Medium",
      "Class 6 - Bengali & English Medium",
      "Class 7 - All Mediums",
      "Class 8 - All Mediums",
      "Class 9 - All Mediums",
      "Class 10 - All Mediums",
      "Class 11 - Semester 1",
      "Class 11 - Semester 2",
      "Class 11 - Semester 3",
      "Class 11 - Semester 4",
      "Class 12 - All Mediums",
    ],
  },
  {
    category: "Special Subject Batches",
    items: ["Special Mathematics Batch", "Special Science Batch"],
  },
  {
    category: "Spoken English Courses",
    items: [
      "Level 1 - Phonic Fun Family",
      "Level 2 - Basic Spoken English",
      "Level 3 - Intermediate Spoken English",
      "Level 4 - Upper-Intermediate Spoken English",
      "Level 5 - Advanced Spoken English",
    ],
  },
];

export default function AdmissionEnquiryPage() {
  const router = useRouter();
  const [form, setForm] = useState<EnquiryForm>(INITIAL_FORM);
  const [batches, setBatches] = useState<PublicBatchOption[]>([]);
  const [instituteName, setInstituteName] = useState(DEFAULT_INSTITUTE_NAME);
  const [instituteLogo, setInstituteLogo] = useState(DEFAULT_INSTITUTE_LOGO);
  const [institutePhone, setInstitutePhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/public/admission", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch("/api/institute", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([batJson, instJson]) => {
      if (!active) return;
      if (Array.isArray(batJson?.batches)) {
        const activeList = (batJson.batches as Record<string, unknown>[])
          .filter(
            (b) =>
              !["inactive", "archived", "deleted", "suspended"].includes(
                String(b.status || "Active").toLowerCase()
              )
          )
          .map((b) => ({
            id: String(b.id || ""),
            name: String(b.name || "").trim(),
            course: String(b.course || "Academic Courses").trim() || "Academic Courses",
            status: String(b.status || "Active"),
          }))
          .filter((b) => Boolean(b.name));
        setBatches(activeList);
      }
      if (instJson?.institute?.name) {
        setInstituteName(String(instJson.institute.name));
      }
      if (instJson?.institute?.logo_url) {
        setInstituteLogo(String(instJson.institute.logo_url));
      }
      if (instJson?.institute?.phone) {
        setInstitutePhone(String(instJson.institute.phone));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const courseGroups = useMemo(() => {
    if (!batches.length) return FALLBACK_COURSE_GROUPS;

    const categoryOrder = [
      "School Academic Batches",
      "Special Subject Batches",
      "Spoken English Courses",
    ];
    const map = new Map<string, string[]>();
    [...batches].reverse().forEach((b) => {
      const cat = b.course || "Academic Courses";
      const list = map.get(cat) || [];
      if (!list.includes(b.name)) list.push(b.name);
      map.set(cat, list);
    });

    const ordered: { category: string; items: string[] }[] = [];
    for (const cat of categoryOrder) {
      const items = map.get(cat);
      if (items?.length) {
        ordered.push({ category: cat, items });
        map.delete(cat);
      }
    }
    for (const [category, items] of map.entries()) {
      ordered.push({ category, items });
    }
    return ordered;
  }, [batches]);

  const update = (key: keyof EnquiryForm, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setError("");

    const studentName = form.student_name.trim();
    const phone = form.phone.replace(/\s+/g, "").trim();
    const course = form.interested_course.trim();

    if (!studentName || !phone || !course) {
      setError("Please enter the student name, phone number and interested course.");
      return;
    }

    if (!/^[+0-9()-]{8,18}$/.test(phone)) {
      setError("Please enter a valid phone number.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/public/admission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_name: studentName,
          phone,
          email: form.email.trim() || null,
          interested_course: course,
          notes: form.message.trim() || null,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Unable to submit your enquiry.");
      }

      setSuccess(true);
      setForm(INITIAL_FORM);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit your enquiry. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="admission-page">
      <div className="admission-shell">
        <header className="topbar">
          <button className="back-link" type="button" onClick={() => router.push("/")}>
            <ArrowLeft size={17} /> Back to Home
          </button>
          <div className="brand">
            <span className="brand-mark">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={instituteLogo}
                alt={`${instituteName} logo`}
                style={{ width: "100%", height: "100%", objectFit: "contain" }}
              />
            </span>
            <span>{instituteName}</span>
          </div>
          <a
            className="top-phone"
            href={institutePhone ? `tel:${institutePhone}` : "#"}
          >
            <Phone size={16} /> {institutePhone || "Contact Office"}
          </a>
        </header>

        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow"><Sparkles size={14} /> ADMISSIONS OPEN</span>
            <h1>Apply for admission &amp; batch enquiry.</h1>
            <p>
              Select your preferred batch or course and share your contact details.
              Our admission team will guide you through enrolment and portal access.
            </p>
            <div className="trust-points">
              <span><CheckCircle2 size={16} /> Personal guidance</span>
              <span><CheckCircle2 size={16} /> Course information</span>
              <span><CheckCircle2 size={16} /> Easy follow-up</span>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-card card-one"><span>01</span><b>Explore</b><small>Find your interest</small></div>
            <div className="art-card card-two"><span>02</span><b>Learn</b><small>Build your skills</small></div>
            <div className="art-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={instituteLogo}
                alt={`${instituteName} crest`}
                style={{ width: "100%", height: "100%", objectFit: "contain" }}
              />
            </div>
            <div className="art-spark spark-a">✦</div>
            <div className="art-spark spark-b">✧</div>
          </div>
        </section>

        <section className="content-grid">
          <aside className="info-panel">
            <span className="panel-kicker">ADMISSION ENQUIRY</span>
            <h2>Let’s find the right course for you.</h2>
            <p>
              Complete this enquiry form. Submitting it does not confirm
              admission; it creates an enquiry for the institute team to review.
            </p>
            <div className="info-item">
              <span><Phone size={18} /></span>
              <div><b>Need assistance?</b><small>Our team will contact you on the number provided.</small></div>
            </div>
            <div className="info-item">
              <span><Mail size={18} /></span>
              <div><b>Stay informed</b><small>Add an email address if you prefer email communication.</small></div>
            </div>
            <div className="info-item">
              <span><MapPin size={18} /></span>
              <div><b>Next step</b><small>The admission team will discuss course and batch availability.</small></div>
            </div>
            <div className="privacy-note">
              <CheckCircle2 size={16} />
              Your details are submitted securely to the institute for admission follow-up.
            </div>
          </aside>

          <section className="form-panel">
            {success ? (
              <div className="success-state" role="status">
                <span className="success-icon"><CheckCircle2 size={34} /></span>
                <span className="panel-kicker">ENQUIRY RECEIVED</span>
                <h2>Thank you for contacting us!</h2>
                <p>
                  Your enquiry has been submitted successfully. The admission
                  team will contact you using the phone number you provided.
                </p>
                <button className="submit-button" type="button" onClick={() => setSuccess(false)}>
                  Submit another enquiry <ArrowRight size={18} />
                </button>
              </div>
            ) : (
              <>
                <div className="form-heading">
                  <div><span className="panel-kicker">STEP 1 · YOUR DETAILS</span><h2>Admission enquiry form</h2></div>
                  <span className="required-note">* Required fields</span>
                </div>

                <form onSubmit={handleSubmit} className="enquiry-form">
                  <label>
                    <span>Student full name <i>*</i></span>
                    <div className="input-wrap">
                      <UserRound size={18} />
                      <input
                        value={form.student_name}
                        onChange={(e) => update("student_name", e.target.value)}
                        placeholder="Enter student's full name"
                        autoComplete="name"
                        maxLength={120}
                        required
                      />
                    </div>
                  </label>

                  <div className="form-row">
                    <label>
                      <span>Phone number <i>*</i></span>
                      <div className="input-wrap">
                        <Phone size={18} />
                        <input
                          type="tel"
                          value={form.phone}
                          onChange={(e) => update("phone", e.target.value)}
                          placeholder="+91 00000 00000"
                          autoComplete="tel"
                          maxLength={18}
                          required
                        />
                      </div>
                    </label>
                    <label>
                      <span>Email address</span>
                      <div className="input-wrap">
                        <Mail size={18} />
                        <input
                          type="email"
                          value={form.email}
                          onChange={(e) => update("email", e.target.value)}
                          placeholder="you@example.com"
                          autoComplete="email"
                          maxLength={160}
                        />
                      </div>
                    </label>
                  </div>

                  <label>
                    <span>Interested course <i>*</i></span>
                    <div className="input-wrap select-wrap">
                      <GraduationCap size={19} />
                      <select
                        value={form.interested_course}
                        onChange={(e) => update("interested_course", e.target.value)}
                        required
                      >
                        <option value="">Select a batch or course</option>
                        {courseGroups.map((group) => (
                          <optgroup key={group.category} label={group.category}>
                            {group.items.map((item) => (
                              <option key={`${group.category}:${item}`} value={item}>
                                {item}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                        <option value="Other / General Enquiry">Other / General Enquiry</option>
                      </select>
                    </div>
                  </label>

                  <label>
                    <span>Additional message <small>(Optional)</small></span>
                    <textarea
                      value={form.message}
                      onChange={(e) => update("message", e.target.value)}
                      placeholder="Tell us about your learning interests or ask a question..."
                      rows={4}
                      maxLength={1200}
                    />
                  </label>

                  {error && <div className="error-message" role="alert">{error}</div>}

                  <button className="submit-button" type="submit" disabled={submitting}>
                    {submitting ? "Submitting enquiry..." : "Submit Enquiry"}
                    {!submitting && <ArrowRight size={19} />}
                  </button>
                  <p className="form-footnote">By submitting, you agree that the institute may contact you about this enquiry.</p>
                </form>
              </>
            )}
          </section>
        </section>

        <footer className="footer">
          <span>© {new Date().getFullYear()} {instituteName}</span>
          <span>Admissions &amp; Student Enquiry Portal</span>
        </footer>
      </div>

      <style jsx>{`
        .admission-page{min-height:100vh;overflow-x:hidden;background:#f5f7fc;color:#17233c;padding:0 24px;font-family:Arial,Helvetica,sans-serif}
        .admission-shell{max-width:1180px;margin:0 auto}
        .topbar{min-height:82px;display:flex;align-items:center;justify-content:space-between;gap:14px;border-bottom:1px solid #e7ebf3}
        .back-link,.top-phone{display:inline-flex;align-items:center;gap:8px;min-height:40px;white-space:nowrap;color:#65718a;text-decoration:none;font-size:13px;font-weight:700;background:none;border:0;cursor:pointer}
        .brand{display:flex;align-items:center;gap:10px;min-width:0;font-size:16px;font-weight:800;letter-spacing:.08em;color:#273454}
        .brand>span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .brand b{color:#6554d9}
        .brand-mark{width:42px;height:42px;flex-shrink:0;display:grid;place-items:center;border-radius:12px;background:#ffffff;border:1px solid #e2e8f0;overflow:hidden;box-shadow:0 2px 8px rgba(15,23,42,.06)}
        .hero{display:grid;grid-template-columns:1.1fr .9fr;align-items:center;gap:30px;padding:56px 0 42px}
        .eyebrow,.panel-kicker{display:inline-flex;align-items:center;gap:7px;color:#6a59dc;font-size:10px;font-weight:900;letter-spacing:.16em}
        .hero h1{max-width:650px;margin:17px 0 14px;font-size:clamp(36px,5vw,58px);line-height:1.04;letter-spacing:-.055em;color:#17233c}
        .hero-copy>p{max-width:600px;color:#738099;font-size:15px;line-height:1.8;margin:0}
        .trust-points{display:flex;flex-wrap:wrap;gap:18px;margin-top:24px;color:#485771;font-size:12px;font-weight:700}
        .trust-points span{display:flex;align-items:center;gap:7px}.trust-points svg{color:#16a879}
        .hero-art{height:245px;position:relative;display:grid;place-items:center;overflow:hidden}
        .art-orbit{position:absolute;border:1px solid #dedafa;border-radius:50%;transform:rotate(-22deg)}
        .orbit-one{width:290px;height:180px}.orbit-two{width:220px;height:245px;transform:rotate(38deg)}
        .art-center{width:116px;height:116px;border-radius:28px;display:grid;place-items:center;background:#ffffff;border:1px solid #e2e8f0;overflow:hidden;padding:6px;box-shadow:0 20px 50px rgba(36,52,90,.16);z-index:2}
        .art-card{position:absolute;z-index:3;display:grid;gap:4px;padding:13px 17px;background:#fff;border:1px solid #e9eaf5;border-radius:15px;box-shadow:0 14px 35px #24345a12;min-width:130px}
        .art-card span{font-size:9px;color:#8275e8;font-weight:900}.art-card b{font-size:13px}.art-card small{font-size:10px;color:#8994a8}
        .card-one{left:3%;top:28px;transform:rotate(-5deg)}.card-two{right:2%;bottom:22px;transform:rotate(5deg)}
        .art-spark{position:absolute;color:#e3a83d;font-size:28px}.spark-a{top:20px;right:18%}.spark-b{bottom:18px;left:20%}
        .content-grid{display:grid;grid-template-columns:.78fr 1.22fr;gap:22px;align-items:stretch;padding-bottom:30px}
        .info-panel,.form-panel{background:#fff;border:1px solid #e8ecf4;border-radius:23px;box-shadow:0 12px 40px #27365a08}
        .info-panel{padding:32px;background:linear-gradient(150deg,#f0efff,#fff 70%)}
        .info-panel h2,.form-heading h2,.success-state h2{font-size:25px;line-height:1.2;letter-spacing:-.035em;margin:12px 0;color:#1d2a46}
        .info-panel>p,.success-state>p{color:#748099;font-size:13px;line-height:1.8;margin:0 0 25px}
        .info-item{display:flex;gap:12px;margin:21px 0;align-items:flex-start}
        .info-item>span{width:37px;height:37px;flex:none;display:grid;place-items:center;background:#fff;border:1px solid #e8e5ff;color:#6859d8;border-radius:12px}
        .info-item div{display:grid;gap:5px}.info-item b{font-size:12px;color:#33415c}.info-item small{font-size:11px;line-height:1.6;color:#8490a5}
        .privacy-note{display:flex;gap:9px;align-items:flex-start;border-top:1px solid #e4e5f3;padding-top:18px;margin-top:26px;color:#6c7890;font-size:11px;line-height:1.6}
        .privacy-note svg{flex:none;color:#16a879}
        .form-panel{padding:32px}
        .form-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-bottom:25px}
        .form-heading h2{margin-bottom:0}.required-note{font-size:10px;color:#9aa3b4}
        .enquiry-form{display:grid;gap:19px}
        .enquiry-form label{display:grid;gap:8px;min-width:0}
        .enquiry-form label>span{font-size:12px;font-weight:800;color:#3b4962}
        .enquiry-form label i{font-style:normal;color:#e15d6b}.enquiry-form label small{font-weight:500;color:#9aa3b4}
        .form-row{display:grid;grid-template-columns:1fr 1fr;gap:15px}
        .input-wrap{height:49px;display:flex;align-items:center;gap:10px;padding:0 13px;border:1px solid #e3e8f1;border-radius:12px;background:#fbfcff;color:#98a2b5;transition:border .2s,box-shadow .2s}
        .input-wrap:focus-within{border-color:#8173e8;box-shadow:0 0 0 3px #8173e81c}
        .input-wrap input,.input-wrap select{width:100%;height:100%;border:0;outline:0;background:transparent;color:#263550;font-size:13px;min-width:0}
        .input-wrap input::placeholder,.enquiry-form textarea::placeholder{color:#aab2c0}
        .input-wrap select{appearance:auto}.enquiry-form textarea{width:100%;resize:vertical;min-height:105px;padding:13px;border:1px solid #e3e8f1;border-radius:12px;background:#fbfcff;outline:0;color:#263550;font:13px Arial;line-height:1.6}
        .enquiry-form textarea:focus{border-color:#8173e8;box-shadow:0 0 0 3px #8173e81c}
        .error-message{padding:12px 14px;border-radius:10px;background:#fff0f0;color:#b93848;font-size:12px;line-height:1.5}
        .submit-button{height:51px;width:100%;display:flex;justify-content:center;align-items:center;gap:10px;border:0;border-radius:12px;background:linear-gradient(100deg,#6758d9,#477bdc);color:#fff;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 9px 20px #6558d933;transition:transform .2s,opacity .2s}
        .submit-button:hover{transform:translateY(-2px)}.submit-button:disabled{opacity:.65;cursor:wait;transform:none}
        .form-footnote{text-align:center;color:#9aa3b4;font-size:10px;line-height:1.5;margin:-8px 0 0}
        .success-state{min-height:420px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;max-width:420px;margin:auto}
        .success-icon{width:72px;height:72px;border-radius:24px;background:#e7faf2;color:#16a879;display:grid;place-items:center;margin-bottom:22px}
        .success-state .panel-kicker{justify-content:center}.success-state h2{font-size:29px}.success-state>p{margin-bottom:25px}
        .footer{height:58px;border-top:1px solid #e7ebf3;display:flex;justify-content:space-between;align-items:center;color:#9aa4b6;font-size:10px;font-weight:700;letter-spacing:.06em}
        @media(max-width:800px){.hero{grid-template-columns:1fr;padding:40px 0 25px}.hero-art{height:210px}.content-grid{grid-template-columns:1fr}.info-panel{padding:25px}.form-panel{padding:25px}}
        @media(max-width:640px){.admission-page{padding:0 15px}.topbar{padding:12px 0;flex-wrap:wrap;gap:6px 12px}.brand{order:-1;flex:1 1 100%;font-size:14px;letter-spacing:.04em}.brand-mark{width:34px;height:34px}.back-link,.top-phone{font-size:12px;min-height:44px}.hero h1{font-size:36px}.hero-art{height:185px}.content-grid{gap:14px}.form-panel{padding:21px 17px}.info-panel{padding:23px 19px}.form-row{grid-template-columns:1fr}.form-heading{align-items:flex-start;flex-direction:column}.footer{font-size:9px}}
      `}</style>
    </main>
  );
}
