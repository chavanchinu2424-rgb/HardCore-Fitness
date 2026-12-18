
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  onAuthStateChanged,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { auth, db } from "@/lib/firebase";
import styles from "./member-dashboard.module.css";

type MemberProfile = {
  role?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  gender?: string;
  dateOfBirth?: string;
  age?: string | number;
  address?: string;
  contactNo?: string;
  alternateContact?: string;
  personalTrainer?: string;
  height?: string | number;
  weight?: string | number;
  photoUrl?: string;
};

type MembershipRecord = {
  memberId?: string;
  name?: string;
  joiningDate?: string;
  endDate?: string;
  fees?: number | string;
  totalFees?: number | string;
  paidFees?: number | string;
  pendingFees?: number | string;
  personalTrainer?: string;
  photoUrl?: string;
  [key: string]: unknown;
};

type DashboardSection =
  | "overview"
  | "profile"
  | "membership"
  | "payments"
  | "attendance";

function getNumber(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function getMemberName(profile: MemberProfile | null): string {
  if (!profile) return "Member";

  const fullName = [
    profile.firstName,
    profile.middleName,
    profile.lastName,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  return fullName || profile.name || "Member";
}

function formatDate(value: unknown): string {
  if (!value) return "Not available";

  try {
    let date: Date;

    if (value instanceof Date) {
      date = value;
    } else if (
      typeof value === "object" &&
      value !== null &&
      "toDate" in value &&
      typeof value.toDate === "function"
    ) {
      date = value.toDate();
    } else {
      date = new Date(String(value));
    }

    if (Number.isNaN(date.getTime())) {
      return String(value);
    }

    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "Not available";
  }
}

function getInitials(name: string): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "M"
  );
}

function getMembershipStatus(
  membership: MembershipRecord | null
): "Active" | "Expired" | "Pending" | "Not Assigned" {
  if (!membership) return "Not Assigned";

  if (membership.pendingFees !== undefined) {
    if (getNumber(membership.pendingFees) > 0) {
      return "Pending";
    }
  }

  if (!membership.endDate) {
    return "Pending";
  }

  const endDate = new Date(String(membership.endDate));

  if (Number.isNaN(endDate.getTime())) {
    return "Pending";
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  endDate.setHours(0, 0, 0, 0);

  return endDate >= today ? "Active" : "Expired";
}

export default function MemberDashboard() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [currentYear, setCurrentYear] = useState(2026);

  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [membership, setMembership] =
    useState<MembershipRecord | null>(null);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeSection, setActiveSection] =
    useState<DashboardSection>("overview");

  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());

    let isMounted = true;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!isMounted) return;

      if (!user) {
        router.replace("/login");
        return;
      }

      try {
        setLoading(true);
        setErrorMessage("");

        const userRef = doc(db, "users", user.uid);
        const userSnapshot = await getDoc(userRef);

        if (!isMounted) return;

        if (!userSnapshot.exists()) {
          await signOut(auth);
          router.replace("/login");
          return;
        }

        const profileData =
          userSnapshot.data() as MemberProfile;

        if (profileData.role !== "member") {
          router.replace("/admin/dashboard");
          return;
        }

        setCurrentUser(user);

        setProfile({
          ...profileData,
          email: profileData.email || user.email || "",
        });

        // Find the existing membership record linked to this
        // Firebase Authentication account.
        const membershipQuery = query(
          collection(db, "members"),
          where("userId", "==", user.uid)
        );

        const membershipSnapshot = await getDocs(membershipQuery);

        if (!isMounted) return;

        if (!membershipSnapshot.empty) {
          const membershipData =
            membershipSnapshot.docs[0].data() as MembershipRecord;

          setMembership(membershipData);
        } else {
          setMembership(null);
        }
      } catch (error) {
        console.error("Member dashboard error:", error);

        if (isMounted) {
          setErrorMessage(
            "Unable to load your dashboard information. Please refresh the page or try again later."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [router]);

  const handleLogout = async () => {
    try {
      setLoggingOut(true);
      await signOut(auth);
      router.replace("/login");
    } catch (error) {
      console.error("Logout error:", error);
      setErrorMessage("Unable to log out. Please try again.");
      setLoggingOut(false);
    }
  };

  const memberName = getMemberName(profile);

  const email =
    profile?.email || currentUser?.email || "Not available";

  const membershipStatus = getMembershipStatus(membership);

  const totalFees = getNumber(
    membership?.totalFees ?? membership?.fees
  );

  const paidFees = getNumber(membership?.paidFees);

  const pendingFees =
    membership?.pendingFees !== undefined
      ? getNumber(membership.pendingFees)
      : Math.max(totalFees - paidFees, 0);

  const statusClass =
    membershipStatus === "Active"
      ? styles.statusActive
      : membershipStatus === "Expired"
        ? styles.statusExpired
        : styles.statusPending;

  const openSection = (section: DashboardSection) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (loading) {
    return (
      <div className={styles.loadingScreen}>
        <div className={styles.loader}></div>
        <h2>HARDCORE FITNESS</h2>
        <p>Loading your dashboard...</p>
      </div>
    );
  }

  if (!currentUser || !profile) {
    return (
      <div className={styles.loadingScreen}>
        <h2>HARDCORE FITNESS</h2>
        <p>Redirecting to login...</p>
      </div>
    );
  }

  return (
    <div className={styles.dashboard}>
      {/* SIDEBAR */}

      <aside className={styles.sidebar}>
        <div className={styles.sidebarBrand}>
          <div className={styles.brandIcon}>H</div>

          <div className={styles.brandText}>
            <span>HARDCORE</span>
            <strong>FITNESS</strong>
          </div>
        </div>

        <p className={styles.sidebarLabel}>MEMBER MENU</p>

        <nav className={styles.navigation}>
          <button
            type="button"
            className={
              activeSection === "overview"
                ? styles.activeNav
                : ""
            }
            onClick={() => openSection("overview")}
          >
            <span className={styles.navIcon}>⌂</span>
            Overview
          </button>

          <button
            type="button"
            className={
              activeSection === "profile"
                ? styles.activeNav
                : ""
            }
            onClick={() => openSection("profile")}
          >
            <span className={styles.navIcon}>♙</span>
            My Profile
          </button>

          <button
            type="button"
            className={
              activeSection === "membership"
                ? styles.activeNav
                : ""
            }
            onClick={() => openSection("membership")}
          >
            <span className={styles.navIcon}>▣</span>
            Membership
          </button>

          <button
            type="button"
            className={
              activeSection === "payments"
                ? styles.activeNav
                : ""
            }
            onClick={() => openSection("payments")}
          >
            <span className={styles.navIcon}>₹</span>
            Payments
          </button>

          <button
            type="button"
            className={
              activeSection === "attendance"
                ? styles.activeNav
                : ""
            }
            onClick={() => openSection("attendance")}
          >
            <span className={styles.navIcon}>✓</span>
            Attendance
          </button>
        </nav>

        <div className={styles.sidebarBottom}>
          <div className={styles.sidebarTip}>
            <span>💪</span>
            <strong>Stay Consistent!</strong>
            <p>
              Every workout brings you one step closer to
              your fitness goals.
            </p>
          </div>

          <button
            type="button"
            className={styles.logoutButton}
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <span>↪</span>
            {loggingOut ? "Logging out..." : "Logout"}
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}

      <main className={styles.mainContent}>
        <header className={styles.topbar}>
          <div>
            <span className={styles.topbarEyebrow}>
              HARDCORE FITNESS / MEMBER PORTAL
            </span>

            <h1>
              {activeSection === "overview" && "Dashboard"}
              {activeSection === "profile" && "My Profile"}
              {activeSection === "membership" && "My Membership"}
              {activeSection === "payments" && "Payment Details"}
              {activeSection === "attendance" && "My Attendance"}
            </h1>
          </div>

          <div className={styles.topbarProfile}>
            <div className={styles.topbarDetails}>
              <strong>{memberName}</strong>
              <span>Member Account</span>
            </div>

            {profile.photoUrl ? (
              <img
                src={profile.photoUrl}
                alt="Member profile"
                className={styles.avatar}
              />
            ) : (
              <div className={styles.avatarPlaceholder}>
                {getInitials(memberName)}
              </div>
            )}
          </div>
        </header>

        {errorMessage && (
          <div className={styles.errorMessage}>
            {errorMessage}
          </div>
        )}

        {/* OVERVIEW SECTION */}

        {activeSection === "overview" && (
          <>
            <section className={styles.section}>
              <div className={styles.welcomeBanner}>
                <div>
                  <span className={styles.bannerEyebrow}>
                    WELCOME TO YOUR FITNESS JOURNEY
                  </span>

                  <h2>
                    Hello, {profile.firstName || memberName}!
                  </h2>

                  <p>
                    Welcome to your Hardcore Fitness member
                    dashboard. Track your membership, review
                    your details and stay focused on your goals.
                  </p>
                </div>

                <div className={styles.bannerDecoration}>
                  <span>HF</span>
                </div>
              </div>
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHeading}>
                <div>
                  <span className={styles.sectionEyebrow}>
                    YOUR ACCOUNT
                  </span>
                  <h2>Account Overview</h2>
                </div>
              </div>

              <div className={styles.statsGrid}>
                <div className={styles.statCard}>
                  <div className={styles.statIcon}>♙</div>
                  <div>
                    <span>Member Name</span>
                    <strong>{memberName}</strong>
                  </div>
                </div>

                <div className={styles.statCard}>
                  <div className={styles.statIcon}>▣</div>
                  <div>
                    <span>Membership Status</span>
                    <strong className={statusClass}>
                      {membershipStatus}
                    </strong>
                  </div>
                </div>

                <div className={styles.statCard}>
                  <div className={styles.statIcon}>₹</div>
                  <div>
                    <span>Pending Fees</span>
                    <strong>₹{pendingFees.toLocaleString("en-IN")}</strong>
                  </div>
                </div>
              </div>

              {!membership && (
                <div className={styles.notice}>
                  <span>ℹ</span>
                  <div>
                    <strong>Membership not assigned yet</strong>
                    <p>
                      Your registration profile has been created
                      successfully. Your membership details will
                      appear here after the gym administrator
                      links your account to a membership record.
                    </p>
                  </div>
                </div>
              )}
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHeading}>
                <div>
                  <span className={styles.sectionEyebrow}>
                    QUICK INFORMATION
                  </span>
                  <h2>Membership Summary</h2>
                </div>
              </div>

              <div className={styles.contentCard}>
                {membership ? (
                  <div className={styles.detailGrid}>
                    <div className={styles.detailItem}>
                      <span>Member ID</span>
                      <strong>
                        {membership.memberId || "Not available"}
                      </strong>
                    </div>

                    <div className={styles.detailItem}>
                      <span>Joining Date</span>
                      <strong>
                        {formatDate(membership.joiningDate)}
                      </strong>
                    </div>

                    <div className={styles.detailItem}>
                      <span>Membership End Date</span>
                      <strong>
                        {formatDate(membership.endDate)}
                      </strong>
                    </div>

                    <div className={styles.detailItem}>
                      <span>Membership Status</span>
                      <strong className={statusClass}>
                        {membershipStatus}
                      </strong>
                    </div>
                  </div>
                ) : (
                  <div className={styles.emptyState}>
                    <span>▣</span>
                    <h3>No Membership Record Found</h3>
                    <p>
                      Your membership information will be
                      displayed here once the administrator
                      assigns your membership.
                    </p>
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        {/* PROFILE SECTION */}

        {activeSection === "profile" && (
          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <div>
                <span className={styles.sectionEyebrow}>
                  PERSONAL INFORMATION
                </span>
                <h2>My Profile</h2>
              </div>
            </div>

            <div className={styles.contentCard}>
              <div className={styles.profileHeader}>
                {profile.photoUrl ? (
                  <img
                    src={profile.photoUrl}
                    alt="Member profile"
                    className={styles.profilePhoto}
                  />
                ) : (
                  <div className={styles.profilePhotoPlaceholder}>
                    {getInitials(memberName)}
                  </div>
                )}

                <div>
                  <h3>{memberName}</h3>
                  <p>{email}</p>
                  <span className={styles.memberBadge}>
                    REGISTERED MEMBER
                  </span>
                </div>
              </div>

              <div className={styles.detailGrid}>
                <div className={styles.detailItem}>
                  <span>First Name</span>
                  <strong>{profile.firstName || "Not available"}</strong>
                </div>

                <div className={styles.detailItem}>
                  <span>Middle Name</span>
                  <strong>{profile.middleName || "Not available"}</strong>
                </div>

                <div className={styles.detailItem}>
                  <span>Last Name</span>
                  <strong>{profile.lastName || "Not available"}</strong>
                </div>

                <div className={styles.detailItem}>
                  <span>Gender</span>
                  <strong>{profile.gender || "Not available"}</strong>
                </div>

                <div className={styles.detailItem}>
                  <span>Date of Birth</span>
                  <strong>{formatDate(profile.dateOfBirth)}</strong>
                </div>

                <div className={styles.detailItem}>
                  <span>Age</span>
                  <strong>
                    {profile.age || "Not available"}
                  </strong>
                </div>

                <div className={styles.detailItem}>
                  <span>Email Address</span>
                  <strong>{email}</strong>
                </div>

                <div className={styles.detailItem}>
                  <span>Contact Number</span>
                  <strong>
                    {profile.contactNo || "Not available"}
                  </strong>
                </div>

                <div className={styles.detailItem}>
                  <span>Alternate Contact</span>
                  <strong>
                    {profile.alternateContact || "Not available"}
                  </strong>
                </div>

                <div className={styles.detailItem}>
                  <span>Personal Trainer</span>
                  <strong>
                    {profile.personalTrainer || "Not assigned"}
                  </strong>
                </div>

                <div className={styles.detailItem}>
                  <span>Height</span>
                  <strong>
                    {profile.height
                      ? `${profile.height} cm`
                      : "Not available"}
                  </strong>
                </div>

                <div className={styles.detailItem}>
                  <span>Weight</span>
                  <strong>
                    {profile.weight
                      ? `${profile.weight} kg`
                      : "Not available"}
                  </strong>
                </div>

                <div className={`${styles.detailItem} ${styles.detailWide}`}>
                  <span>Address</span>
                  <strong>
                    {profile.address || "Not available"}
                  </strong>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* MEMBERSHIP SECTION */}

        {activeSection === "membership" && (
          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <div>
                <span className={styles.sectionEyebrow}>
                  MEMBERSHIP INFORMATION
                </span>
                <h2>My Membership</h2>
              </div>
            </div>

            <div className={styles.contentCard}>
              {membership ? (
                <>
                  <div className={styles.membershipTop}>
                    <div>
                      <span className={styles.cardEyebrow}>
                        YOUR MEMBERSHIP
                      </span>
                      <h3>
                        {membership.memberId || "Membership Details"}
                      </h3>
                    </div>

                    <span
                      className={
                        membershipStatus === "Active"
                          ? styles.activeBadge
                          : styles.pendingBadge
                      }
                    >
                      {membershipStatus}
                    </span>
                  </div>

                  <div className={styles.detailGrid}>
                    <div className={styles.detailItem}>
                      <span>Member ID</span>
                      <strong>
                        {membership.memberId || "Not available"}
                      </strong>
                    </div>

                    <div className={styles.detailItem}>
                      <span>Member Name</span>
                      <strong>
                        {membership.name || memberName}
                      </strong>
                    </div>

                    <div className={styles.detailItem}>
                      <span>Joining Date</span>
                      <strong>
                        {formatDate(membership.joiningDate)}
                      </strong>
                    </div>

                    <div className={styles.detailItem}>
                      <span>End Date</span>
                      <strong>
                        {formatDate(membership.endDate)}
                      </strong>
                    </div>

                    <div className={styles.detailItem}>
                      <span>Personal Trainer</span>
                      <strong>
                        {membership.personalTrainer ||
                          profile.personalTrainer ||
                          "Not assigned"}
                      </strong>
                    </div>

                    <div className={styles.detailItem}>
                      <span>Membership Status</span>
                      <strong className={statusClass}>
                        {membershipStatus}
                      </strong>
                    </div>
                  </div>
                </>
              ) : (
                <div className={styles.emptyState}>
                  <span>▣</span>
                  <h3>Membership Not Assigned</h3>
                  <p>
                    Your registration is available, but your
                    membership has not yet been linked by the
                    administrator. Please contact the gym
                    administrator for membership activation.
                  </p>
                </div>
              )}
            </div>
          </section>
        )}

        {/* PAYMENT SECTION */}

        {activeSection === "payments" && (
          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <div>
                <span className={styles.sectionEyebrow}>
                  PAYMENT INFORMATION
                </span>
                <h2>My Payments</h2>
              </div>
            </div>

            <div className={styles.contentCard}>
              {membership ? (
                <>
                  <div className={styles.paymentGrid}>
                    <div className={styles.paymentCard}>
                      <span>Total Membership Fees</span>
                      <strong>
                        ₹{totalFees.toLocaleString("en-IN")}
                      </strong>
                    </div>

                    <div className={styles.paymentCard}>
                      <span>Paid Amount</span>
                      <strong>
                        ₹{paidFees.toLocaleString("en-IN")}
                      </strong>
                    </div>

                    <div className={styles.paymentCard}>
                      <span>Pending Amount</span>
                      <strong>
                        ₹{pendingFees.toLocaleString("en-IN")}
                      </strong>
                    </div>
                  </div>

                  <div className={styles.paymentNote}>
                    <span>ℹ</span>
                    <p>
                      These amounts are displayed from your
                      existing membership record. For payment
                      receipts, payment history or corrections,
                      please contact the gym administrator.
                    </p>
                  </div>
                </>
              ) : (
                <div className={styles.emptyState}>
                  <span>₹</span>
                  <h3>No Payment Information Available</h3>
                  <p>
                    Payment information will appear after the
                    administrator assigns your membership.
                  </p>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ATTENDANCE SECTION */}

        {activeSection === "attendance" && (
          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <div>
                <span className={styles.sectionEyebrow}>
                  WORKOUT TRACKING
                </span>
                <h2>My Attendance</h2>
              </div>
            </div>

            <div className={styles.contentCard}>
              <div className={styles.emptyState}>
                <span>✓</span>
                <h3>Attendance Tracking</h3>
                <p>
                  Your attendance information will be displayed
                  here once the member attendance feature has
                  been connected to the existing gym attendance
                  records.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* FOOTER */}

        <footer className={styles.footer}>
          © {currentYear} Hardcore Fitness. All Rights Reserved.
        </footer>
      </main>
    </div>
  );
}
