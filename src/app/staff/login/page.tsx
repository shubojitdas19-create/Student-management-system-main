
"use client";

// SECTION 1: IMPORTS
import { useState, type FormEvent } from "react";
import { GraduationCap, LockKeyhole, UserRound } from "lucide-react";
import {
  getStaffDirectory,
  loginStaff,
} from "@/lib/staff-portal";
import { useRouter } from "next/navigation";
import styles from "./staff-login.module.css";

// SECTION 2: LOGIN PAGE
export default function StaffLoginPage() {
  const router = useRouter();

  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // SECTION 3: LOGIN HANDLER
  function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const staffList = getStaffDirectory();

      const enteredId = loginId.trim().toUpperCase();
      const enteredPassword = password.trim();

      const staff = staffList.find(
        (item) =>
          String(item.loginId || "").trim().toUpperCase() ===
          enteredId
      );

      if (!staff) {
        setError("Staff ID not found. Check your Login ID.");
        setLoading(false);
        return;
      }

      if (
        String(staff.loginPassword || "").trim() !==
        enteredPassword
      ) {
        setError("Incorrect password. Please try again.");
        setLoading(false);
        return;
      }

      if (
        String(staff.status || "Active").toLowerCase() !== "active" ||
        staff.portalEnabled === false
      ) {
        setError("Your Staff Portal access is disabled.");
        setLoading(false);
        return;
      }

      // SECTION 4: SAVE SESSION
      loginStaff(String(staff.id));

      // SECTION 5: NAVIGATE TO DASHBOARD
      window.location.assign("/staff/dashboard");

    } catch (err) {
      console.error("Staff login error:", err);
      setError("Login failed. Please contact the administrator.");
      setLoading(false);
    }
  }

  // SECTION 6: UI
  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <div className={styles.brand}>
          <span>
            <GraduationCap size={27} />
          </span>

          <div>
            <strong>STUDY ARENA</strong>
            <small>Staff & Teacher Portal</small>
          </div>
        </div>

        <div className={styles.kicker}>
          STAFF ACCESS
        </div>

        <h1>Welcome back!</h1>

        <p className={styles.sub}>
          Sign in with your Staff ID and password.
        </p>

        <form
          onSubmit={handleLogin}
          className={styles.form}
        >
          <label>
            Staff Login ID

            <div className={styles.field}>
              <UserRound size={18} />

              <input
                type="text"
                value={loginId}
                onChange={(event) =>
                  setLoginId(event.target.value)
                }
                placeholder="e.g. SA-AD-TF001"
                autoComplete="username"
                required
              />
            </div>
          </label>

          <label>
            Password

            <div className={styles.field}>
              <LockKeyhole size={18} />

              <input
                type="password"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
            </div>
          </label>

          {error && (
            <div className={styles.error} role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign in to Staff Portal"}
          </button>
        </form>

        <p className={styles.help}>
          Forgot your credentials? Contact your institute administrator.
        </p>
      </section>
    </main>
  );
}
