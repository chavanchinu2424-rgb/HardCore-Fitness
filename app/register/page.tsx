"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";

import { createUserWithEmailAndPassword } from "firebase/auth";
import {
  doc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "@/lib/firebase";
import shared from "../login/login.module.css";
import styles from "./register.module.css";
import Link from "next/link";

type RegistrationData = {
  firstName: string;
  middleName: string;
  lastName: string;
  gender: string;
  dateOfBirth: string;
  age: string;
  address: string;
  contactNo: string;
  alternateContact: string;
  aadharNo: string;
  email: string;
  personalTrainer: string;
  height: string;
  weight: string;
};

const MAX_PHOTO_SIZE = 5 * 1024 * 1024;

const ALLOWED_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export default function RegisterPage() {
  const [currentYear, setCurrentYear] = useState(2026);
  const [message, setMessage] = useState("");
  const [photoName, setPhotoName] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [formData, setFormData] = useState<RegistrationData>({
    firstName: "",
    middleName: "",
    lastName: "",
    gender: "",
    dateOfBirth: "",
    age: "",
    address: "",
    contactNo: "",
    alternateContact: "",
    aadharNo: "",
    email: "",
    personalTrainer: "",
    height: "",
    weight: "",
  });

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());
    document.body.classList.add("hf-login-route");

    return () => {
      document.body.classList.remove("hf-login-route");
    };
  }, []);

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    setFormData((previous) => {
      const updated = { ...previous, [name]: value };

      if (name === "dateOfBirth" && value) {
        const birthDate = new Date(value);
        const today = new Date();

        let age =
          today.getFullYear() - birthDate.getFullYear();

        const monthDifference =
          today.getMonth() - birthDate.getMonth();

        if (
          monthDifference < 0 ||
          (monthDifference === 0 &&
            today.getDate() < birthDate.getDate())
        ) {
          age--;
        }

        updated.age = age >= 0 ? String(age) : "";
      }

      return updated;
    });

    setMessage("");
  };

  // Validate and store the selected photo locally.
  // The actual Cloudinary upload happens when the form is submitted.
  const handlePhotoChange = (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];

    setMessage("");

    if (!file) {
      setPhotoFile(null);
      setPhotoName("");
      return;
    }

    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setPhotoFile(null);
      setPhotoName("");
      e.target.value = "";

      setMessage(
        "Please select a JPG, PNG, or WebP image."
      );
      return;
    }

    if (file.size > MAX_PHOTO_SIZE) {
      setPhotoFile(null);
      setPhotoName("");
      e.target.value = "";

      setMessage(
        "The member photo must be 5 MB or smaller."
      );
      return;
    }

    setPhotoFile(file);
    setPhotoName(file.name);
  };

  const handleSubmit = async (
    e: FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setMessage("");

    if (
      !formData.firstName.trim() ||
      !formData.lastName.trim()
    ) {
      setMessage(
        "Please enter your first name and last name."
      );
      return;
    }

    if (!formData.gender) {
      setMessage("Please select your gender.");
      return;
    }

    if (!/^\d{10}$/.test(formData.contactNo)) {
      setMessage(
        "Please enter a valid 10-digit contact number."
      );
      return;
    }

    if (
      formData.alternateContact &&
      !/^\d{10}$/.test(formData.alternateContact)
    ) {
      setMessage(
        "Please enter a valid 10-digit alternate contact number."
      );
      return;
    }

    if (
      formData.aadharNo &&
      !/^\d{12}$/.test(
        formData.aadharNo.replace(/\s/g, "")
      )
    ) {
      setMessage(
        "Please enter a valid 12-digit Aadhaar number."
      );
      return;
    }

    if (!formData.email.trim()) {
      setMessage("Please enter your email address.");
      return;
    }

    if (password.length < 6) {
      setMessage(
        "Password must contain at least 6 characters."
      );
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    // Validate the photo again before uploading.
    if (photoFile) {
      if (!ALLOWED_PHOTO_TYPES.includes(photoFile.type)) {
        setMessage(
          "Please select a JPG, PNG, or WebP image."
        );
        return;
      }

      if (photoFile.size > MAX_PHOTO_SIZE) {
        setMessage(
          "The member photo must be 5 MB or smaller."
        );
        return;
      }
    }

    setSubmitting(true);

    let authAccountCreated = false;

    try {
      // STEP 1: Create the Firebase Authentication account.
      const userCredential =
        await createUserWithEmailAndPassword(
          auth,
          formData.email.trim(),
          password
        );

      const user = userCredential.user;
      authAccountCreated = true;

      // STEP 2: Upload the member photo to Cloudinary
      // through the authenticated Next.js API route.
      let photoUrl = "";
      let photoPublicId = "";

      if (photoFile) {
        const idToken = await user.getIdToken();

        const uploadFormData = new FormData();
        uploadFormData.append("file", photoFile);
        uploadFormData.append("purpose", "registration");
        uploadFormData.append("targetUid", user.uid);

        const uploadResponse = await fetch("/api/member-photo", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
          body: uploadFormData,
        });

        const uploadResult = await uploadResponse.json();

        if (!uploadResponse.ok || !uploadResult.success) {
          throw new Error(
            uploadResult.error || "Member photo upload failed."
          );
        }

        photoUrl = uploadResult.photoUrl;
        photoPublicId = uploadResult.photoPublicId;
      }

      // STEP 3: Save the member profile in Firestore.
      // The document ID is the Firebase Authentication UID.
      await setDoc(doc(db, "users", user.uid), {
        email: user.email,
        role: "member",

        firstName: formData.firstName.trim(),
        middleName: formData.middleName.trim(),
        lastName: formData.lastName.trim(),
        gender: formData.gender,
        dateOfBirth: formData.dateOfBirth,
        age: formData.age,

        address: formData.address.trim(),
        contactNo: formData.contactNo.trim(),
        alternateContact:
          formData.alternateContact.trim(),
        aadharNo: formData.aadharNo.trim(),

        personalTrainer:
          formData.personalTrainer.trim(),
        height: formData.height.trim(),
        weight: formData.weight.trim(),

        // Cloudinary image URL and identifier.
        photoUrl: photoUrl,
        photoPublicId: photoPublicId,

        // Retained for compatibility with the existing data structure.
        photoPath: "",

        createdAt: serverTimestamp(),
      });

      setMessage(
        photoFile
          ? "Your member account has been created successfully! Your profile and member photo have been saved."
          : "Your member account has been created successfully! Your profile has been saved."
      );

      setPassword("");
      setConfirmPassword("");
      setPhotoFile(null);
      setPhotoName("");

    } catch (error: unknown) {
      console.error(
        "Member registration error:",
        error
      );

      const registrationError = error as {
        code?: string;
        message?: string;
      };

      // If Authentication succeeded but a later operation failed,
      // do not tell the user that the entire registration failed.
      if (authAccountCreated) {
        console.error(
          "Authentication account exists, but photo/profile saving failed."
        );

        if (
          registrationError.code === "permission-denied" ||
          registrationError.code === "firestore/permission-denied"
        ) {
          setMessage(
            "Your Firebase account was created, but Firestore could not save your profile. Please contact the administrator."
          );
        } else {
          setMessage(
            registrationError.message ||
            "Your Firebase account was created, but saving your photo or profile failed. Do not register again with the same email. Please contact the administrator."
          );
        }

        return;
      }

      switch (registrationError.code) {
        case "auth/email-already-in-use":
          setMessage(
            "This email address is already registered. Please log in instead."
          );
          break;

        case "auth/invalid-email":
          setMessage(
            "Please enter a valid email address."
          );
          break;

        case "auth/weak-password":
          setMessage(
            "Your password is too weak. Please use at least 6 characters."
          );
          break;

        default:
          setMessage(
            registrationError.message ||
              "Registration failed. Please try again."
          );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className={shared.page}>
      {/* Same four gym background images as login */}
      <div className={shared.backgroundGrid}>
        <div
          className={`${shared.backgroundImage} ${shared.imageOne}`}
        />
        <div
          className={`${shared.backgroundImage} ${shared.imageTwo}`}
        />
        <div
          className={`${shared.backgroundImage} ${shared.imageThree}`}
        />
        <div
          className={`${shared.backgroundImage} ${shared.imageFour}`}
        />
      </div>

      <div className={shared.backgroundOverlay} />
      <div className={shared.redAccentOne} />
      <div className={shared.redAccentTwo} />

      {/* Hardcore Fitness branding */}
      <header className={shared.header}>
        <div className={shared.brand}>
          <div className={shared.brandIcon}>          <img
  src="/hardcore-fitness-symbol-only.png"
  alt="Hardcore Fitness Logo"
  className={styles.brandLogo}
/></div>

          <div className={shared.brandText}>
            <span>HARDCORE</span>
            <strong>FITNESS</strong>
          </div>
        </div>

        <div className={shared.tagline}>
          <span>TRAIN</span>
          <i />
          <span>TRANSFORM</span>
          <i />
          <span>ACHIEVE</span>
        </div>
      </header>

      {/* Registration form */}
      <section
        className={`${shared.cardWrapper} ${styles.cardWrapper}`}
      >
        <div
          className={`${shared.authCard} ${styles.registerCard}`}
        >
          <div className={shared.cardHeading}>
            <h1>
              Join Hardcore
              <br />
              <span>Fitness</span>
            </h1>

            <div className={shared.subtitle}>
              <span />
              <p>Create Your Member Account</p>
              <span />
            </div>
          </div>

          <form
            className={styles.form}
            onSubmit={handleSubmit}
          >
            {/* PERSONAL DETAILS */}
            <section className={styles.formSection}>
              <h2>PERSONAL DETAILS</h2>

              <div className={styles.fieldGrid}>
                <div className={styles.field}>
                  <label htmlFor="firstName">
                    First Name *
                  </label>
                  <input
                    id="firstName"
                    name="firstName"
                    placeholder="First Name"
                    value={formData.firstName}
                    onChange={handleChange}
                    autoComplete="given-name"
                    required
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="middleName">
                    Middle Name
                  </label>
                  <input
                    id="middleName"
                    name="middleName"
                    placeholder="Middle Name"
                    value={formData.middleName}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="lastName">
                    Last Name *
                  </label>
                  <input
                    id="lastName"
                    name="lastName"
                    placeholder="Last Name"
                    value={formData.lastName}
                    onChange={handleChange}
                    autoComplete="family-name"
                    required
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="gender">
                    Gender *
                  </label>
                  <select
                    id="gender"
                    name="gender"
                    value={formData.gender}
                    onChange={handleChange}
                    required
                  >
                    <option value="">
                      Select gender
                    </option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className={styles.field}>
                  <label htmlFor="dateOfBirth">
                    Date of Birth
                  </label>
                  <input
                    id="dateOfBirth"
                    type="date"
                    name="dateOfBirth"
                    value={formData.dateOfBirth}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="age">Age</label>
                  <input
                    id="age"
                    name="age"
                    placeholder="Age"
                    value={formData.age}
                    readOnly
                  />
                </div>
              </div>
            </section>

            {/* CONTACT DETAILS */}
            <section className={styles.formSection}>
              <h2>CONTACT DETAILS</h2>

              <div className={styles.fieldGrid}>
                <div
                  className={`${styles.field} ${styles.fullWidth}`}
                >
                  <label htmlFor="address">
                    Residential Address
                  </label>
                  <input
                    id="address"
                    name="address"
                    placeholder="Residential Address"
                    value={formData.address}
                    onChange={handleChange}
                    autoComplete="street-address"
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="contactNo">
                    Contact No. *
                  </label>
                  <input
                    id="contactNo"
                    type="tel"
                    name="contactNo"
                    placeholder="10-digit Contact Number"
                    value={formData.contactNo}
                    onChange={handleChange}
                    maxLength={10}
                    inputMode="numeric"
                    required
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="alternateContact">
                    Alternate Contact
                  </label>
                  <input
                    id="alternateContact"
                    type="tel"
                    name="alternateContact"
                    placeholder="Alternate Contact Number"
                    value={formData.alternateContact}
                    onChange={handleChange}
                    maxLength={10}
                    inputMode="numeric"
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="email">
                    Email Address *
                  </label>
                  <input
                    id="email"
                    type="email"
                    name="email"
                    placeholder="Email Address"
                    value={formData.email}
                    onChange={handleChange}
                    autoComplete="email"
                    required
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="aadharNo">
                    Aadhaar Number
                  </label>
                  <input
                    id="aadharNo"
                    name="aadharNo"
                    placeholder="12-digit Aadhaar Number"
                    value={formData.aadharNo}
                    onChange={handleChange}
                    maxLength={12}
                    inputMode="numeric"
                  />
                </div>
              </div>
            </section>

            {/* FITNESS DETAILS */}
            <section className={styles.formSection}>
              <h2>FITNESS DETAILS</h2>

              <div className={styles.fieldGrid}>
                <div className={styles.field}>
                  <label htmlFor="personalTrainer">
                    Personal Trainer
                  </label>
                  <input
                    id="personalTrainer"
                    name="personalTrainer"
                    placeholder="Trainer Name"
                    value={formData.personalTrainer}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="height">
                    Height
                  </label>
                  <input
                    id="height"
                    name="height"
                    placeholder="Height (e.g. 175 cm)"
                    value={formData.height}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="weight">
                    Weight
                  </label>
                  <input
                    id="weight"
                    name="weight"
                    placeholder="Weight (e.g. 70 kg)"
                    value={formData.weight}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="memberPhoto">
                    Member Photo
                  </label>
                  <input
                    id="memberPhoto"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoChange}
                  />

                  {photoName && (
                    <small className={styles.photoName}>
                      {photoName}
                    </small>
                  )}

                  <small>
                    JPG, PNG or WebP. Maximum size: 5 MB.
                  </small>
                </div>
              </div>
            </section>

            {/* ACCOUNT SECURITY */}
            <section className={styles.formSection}>
              <h2>ACCOUNT SECURITY</h2>

              <div className={styles.fieldGrid}>
                <div
                  className={`${styles.field} ${styles.fullWidth}`}
                >
                  <label htmlFor="password">
                    Create Password *
                  </label>
                  <input
                    id="password"
                    type="password"
                    placeholder="Minimum 6 characters"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setMessage("");
                    }}
                    autoComplete="new-password"
                    minLength={6}
                    required
                  />
                </div>

                <div
                  className={`${styles.field} ${styles.fullWidth}`}
                >
                  <label htmlFor="confirmPassword">
                    Confirm Password *
                  </label>
                  <input
                    id="confirmPassword"
                    type="password"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setMessage("");
                    }}
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>
            </section>

            {message && (
              <div
                className={styles.message}
                role="status"
              >
                {message}
              </div>
            )}

            <button
              type="submit"
              className={styles.submitButton}
              disabled={submitting}
            >
              <span>✚</span>
              {submitting
                ? "Creating Account..."
                : "Create Member Account"}
            </button>
          </form>

          <div className={styles.bottomText}>
            Already have an account?
            <a href="/login">Login here</a>
           <div style={{ marginTop: "10px" }}>
                <Link href="/home-page" className={styles.homeLink}>
                 ← Back to Home
                </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className={shared.footer}>
        © {currentYear} Hardcore Fitness. All Rights Reserved.
      </footer>
    </main>
  );
}
