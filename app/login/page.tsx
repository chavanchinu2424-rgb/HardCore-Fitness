
"use client";

import { useState, useEffect, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { auth, db } from "@/lib/firebase";
import styles from "./login.module.css";
import Link from "next/link";

export default function LoginPage() {
  const router = useRouter();

  const [currentYear, setCurrentYear] = useState(2026);

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());

    document.body.classList.add("hf-login-route");

    return () => {
      document.body.classList.remove("hf-login-route");
    };
  }, []);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });

    setMessage("");
  };

  // -----------------------------------
  // FIREBASE LOGIN
  // -----------------------------------
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMessage("");

    if (!formData.email.trim() || !formData.password) {
      setMessage("Please enter your email and password.");
      return;
    }

    // Capture the submitted credentials before clearing the controlled inputs.
    // This keeps the values available for Firebase while immediately clearing
    // the email and password fields shown on the page.
    const submittedEmail = formData.email.trim();
    const submittedPassword = formData.password;

    setFormData({ email: "", password: "" });
    setShowPassword(false);
    setIsLoading(true);

    try {
      // Remember Me controls login persistence.
      await setPersistence(
        auth,
        rememberMe
          ? browserLocalPersistence
          : browserSessionPersistence
      );

      // Sign in using the captured credentials.
      const userCredential = await signInWithEmailAndPassword(
        auth,
        submittedEmail,
        submittedPassword
      );

      const user = userCredential.user;

      // Retrieve the user's role from Firestore.
      const userDocRef = doc(db, "users", user.uid);
      const userDoc = await getDoc(userDocRef);

      if (!userDoc.exists()) {
        await auth.signOut();
        setMessage(
          "Your account profile was not found. Please contact the gym administrator."
        );
        return;
      }

      const userData = userDoc.data();
      const userRole = userData.role;

      // Admin access.
      if (userRole === "admin") {
        router.replace("/admin/dashboard");
        return;
      }

      // Member access.
      if (userRole === "member") {
        router.replace("/member/dashboard");
        return;
      }

      // Reject accounts without a valid role.
      await auth.signOut();

      setMessage(
        "Your account role is invalid. Please contact the gym administrator."
      );

    } catch (error: unknown) {
      const errorCode =
        typeof error === "object" &&
        error !== null &&
        "code" in error
          ? String(error.code)
          : "";

      // Log only the Firebase error code, not the full error object or credentials.
      console.error("Firebase login failed:", errorCode || "unknown-error");

      switch (errorCode) {
        case "auth/invalid-email":
          setMessage("Please enter a valid email address.");
          break;

        case "auth/user-not-found":
        case "auth/wrong-password":
        case "auth/invalid-credential":
          setMessage("Incorrect email or password. Please check your details and try again.");
          break;

        case "auth/user-disabled":
          setMessage("This account has been disabled.");
          break;

        case "auth/too-many-requests":
          setMessage(
            "Too many unsuccessful attempts. Please try again later."
          );
          break;

        case "permission-denied":
        case "firestore/permission-denied":
          setMessage(
            "Unable to access your account profile. Please check Firestore security rules."
          );
          break;

        case "auth/network-request-failed":
          setMessage("Network error. Please check your internet connection.");
          break;

        default:
          setMessage(
            "Login failed. Please try again."
          );
      }

    } finally {
      setIsLoading(false);
    }
  };

  // -----------------------------------
  // FORGOT PASSWORD
  // -----------------------------------
  const handleForgotPassword = async () => {
    setMessage("");

    if (!formData.email.trim()) {
      setMessage("Please enter your email address first.");
      return;
    }

    setIsLoading(true);

    try {
      await sendPasswordResetEmail(
        auth,
        formData.email.trim()
      );

      setMessage(
        "Password reset instructions have been sent to your email."
      );

    } catch (error: unknown) {
      console.error("Password reset error:", error);

      const errorCode =
        typeof error === "object" &&
        error !== null &&
        "code" in error
          ? String(error.code)
          : "";

      if (errorCode === "auth/invalid-email") {
        setMessage("Please enter a valid email address.");
      } else if (errorCode === "auth/user-not-found") {
        setMessage("No account was found with this email address.");
      } else {
        setMessage("Unable to send password reset email. Please try again.");
      }

    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className={styles.page}>

      {/* FOUR FIXED GYM BACKGROUND IMAGES */}
      <div className={styles.backgroundGrid}>
        <div className={`${styles.backgroundImage} ${styles.imageOne}`} />
        <div className={`${styles.backgroundImage} ${styles.imageTwo}`} />
        <div className={`${styles.backgroundImage} ${styles.imageThree}`} />
        <div className={`${styles.backgroundImage} ${styles.imageFour}`} />
      </div>

      <div className={styles.backgroundOverlay} />
      <div className={styles.redAccentOne} />
      <div className={styles.redAccentTwo} />

      {/* HEADER / BRANDING */}
      <header className={styles.header}>
        <div className={styles.brand}>
          <div className={styles.brandIcon}>
          <img
  src="/hardcore-fitness-symbol-only.png"
  alt="Hardcore Fitness Logo"
  className={styles.brandLogo}
/>
          </div>

          <div className={styles.brandText}>
            <span>HARDCORE</span>
            <strong>FITNESS</strong>
          </div>
        </div>

        <div className={styles.tagline}>
          <span>TRAIN</span>
          <i />
          <span>TRANSFORM</span>
          <i />
          <span>ACHIEVE</span>
        </div>
      </header>

      {/* CENTRAL LOGIN CARD */}
      <section className={styles.cardWrapper}>
        <div className={styles.authCard}>

          {/* WELCOME HEADING */}
          <div className={styles.cardHeading}>
            <h1>
              Welcome to
              <br />
              Hardcore <span>Fitness</span>
            </h1>

            <div className={styles.subtitle}>
              <span />
              <p>Your Fitness. Our Priority.</p>
              <span />
            </div>
          </div>

          {/* LOGIN FORM */}
          <form className={styles.form} onSubmit={handleSubmit}>

            {/* EMAIL */}
            <div className={styles.inputGroup}>
              <span className={styles.inputIcon}>✉</span>

              <input
                type="email"
                name="email"
                placeholder="Email Address"
                value={formData.email}
                onChange={handleChange}
                autoComplete="off"
                required
              />
            </div>

            {/* PASSWORD */}
            <div className={styles.inputGroup}>
              <span className={styles.inputIcon}>🔒</span>

              <input
                type={showPassword ? "text" : "password"}
                name="password"
                placeholder="Password"
                value={formData.password}
                onChange={handleChange}
                autoComplete="off"
                required
              />

              <button
                type="button"
                className={styles.passwordToggle}
                onClick={() => setShowPassword(!showPassword)}
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            {/* REMEMBER ME / FORGOT PASSWORD */}
            <div className={styles.formOptions}>
              <label className={styles.rememberMe}>
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />

                <span>Remember Me</span>
              </label>

              <button
                type="button"
                className={styles.forgotPassword}
                onClick={handleForgotPassword}
                disabled={isLoading}
              >
                Forgot Password?
              </button>
            </div>

            {/* STATUS MESSAGE */}
            {message && (
              <div className={styles.message} role="status">
                {message}
              </div>
            )}

            {/* LOGIN BUTTON */}
            <button
              type="submit"
              className={styles.submitButton}
              disabled={isLoading}
            >
              <span>➜</span>
              {isLoading ? "Please wait..." : "Login"}
            </button>

          </form>

          {/* SOCIAL LOGIN AREA */}
          <div className={styles.divider}>
            <span />
            <p>OR</p>
            <span />
          </div>

          <div className={styles.socialButtons}>
            <button
              type="button"
              onClick={() =>
                setMessage("Google sign-in will be connected next.")
              }
            >
              <strong className={styles.googleIcon}>G</strong>
              Continue with Google
            </button>

            <button
              type="button"
              onClick={() =>
                setMessage("Facebook sign-in will be connected next.")
              }
            >
              <strong className={styles.facebookIcon}>f</strong>
              Continue with Facebook
            </button>
          </div>

          {/* REGISTRATION LINK */}
          <div className={styles.bottomText}>
            Don't have an account?

            <a href="/register">
              Register now
            </a>
            <div style={{ marginTop: "10px" }}>
                <Link href="/home-page" className={styles.homeLink}>
                 ← Back to Home
                </Link>

            </div>
          </div>

        </div>
      </section>

      {/* FOOTER */}
      <footer className={styles.footer}>
        © {currentYear} Hardcore Fitness. All Rights Reserved.
        
      </footer>

    </main>
  );
}
