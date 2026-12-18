
import Link from "next/link";
import styles from "./home.module.css";

export default function HomePage() {
  return (
    <main className={styles.homePage}>

      {/* NAVIGATION */}
      <header className={styles.header}>
        <Link href="/" className={styles.logo}>
                  <img
  src="/hardcore-fitness-logo.png"
  alt="Hardcore Fitness Logo"
  className={styles.brandLogo}
/>
          <span>
            HARDCORE
            <strong>FITNESS</strong>
          </span>
        </Link>

        <nav className={styles.nav}>
          <a href="#home">Home</a>
          <a href="#about">About</a>
          <a href="#programs">Programs</a>
          <a href="#facilities">Facilities</a>
          <a href="#contact">Contact</a>
        </nav>

        <div className={styles.navActions}>
          <Link href="/login" className={styles.loginButton}>
            Login
          </Link>
          <Link href="/register" className={styles.joinButton}>
            Join Now
          </Link>
        </div>
      </header>

      {/* HERO SECTION */}
      <section id="home" className={styles.hero}>
        <div className={styles.heroOverlay} />

        <div className={styles.heroContent}>
          <p className={styles.eyebrow}>
            YOUR FITNESS. YOUR STRENGTH. YOUR JOURNEY.
          </p>

          <h1>
            BUILD YOUR
            <br />
            <span>STRONGER</span>
            <br />
            SELF.
          </h1>

          <p className={styles.heroDescription}>
            Push your limits, challenge yourself and become
            stronger every day. Your transformation starts here
            at Hardcore Fitness.
          </p>

          <div className={styles.heroButtons}>
            <Link href="/register" className={styles.primaryButton}>
              START YOUR JOURNEY <span>→</span>
            </Link>

            <a href="#about" className={styles.secondaryButton}>
              EXPLORE MORE
            </a>
          </div>

          <div className={styles.heroTagline}>
            <span />
            NO EXCUSES. JUST RESULTS.
          </div>
        </div>
      </section>

      {/* ABOUT SECTION */}
      <section id="about" className={styles.about}>
        <div className={styles.sectionHeading}>
          <p className={styles.eyebrow}>WHO WE ARE</p>
          <h2>
            MORE THAN A GYM.
            <span> A LIFESTYLE.</span>
          </h2>
          <p>
            Hardcore Fitness is a place to challenge your limits,
            build discipline and work towards a healthier,
            stronger version of yourself.
          </p>
        </div>

        <div className={styles.aboutGrid}>
          <div className={styles.aboutImage} />

          <div className={styles.aboutContent}>
            <p className={styles.redLabel}>OUR PHILOSOPHY</p>
            <h3>
              YOUR GOALS.
              <br />
              OUR COMMITMENT.
            </h3>
            <p>
              Whether you are beginning your fitness journey or
              looking to take your training to the next level,
              we encourage you to train with purpose and consistency.
            </p>
            <p>
              From strength training to personal guidance,
              our focus is helping you make progress at your
              own pace.
            </p>

            <Link href="/register" className={styles.textLink}>
              BECOME A MEMBER →
            </Link>
          </div>
        </div>
      </section>

      {/* PROGRAMS SECTION */}
      <section id="programs" className={styles.programs}>
        <div className={styles.sectionHeading}>
          <p className={styles.eyebrow}>TRAIN WITH PURPOSE</p>
          <h2>
            OUR <span>PROGRAMS</span>
          </h2>
          <p>
            Choose a training direction that supports your fitness goals.
          </p>
        </div>

        <div className={styles.programGrid}>
          <article className={styles.programCard}>
            <div className={`${styles.programImage} ${styles.strengthImage}`} />
            <div className={styles.programInfo}>
              <span>01</span>
              <h3>STRENGTH TRAINING</h3>
              <p>
                Develop strength, improve performance and build
                a stronger foundation.
              </p>
            </div>
          </article>

          <article className={styles.programCard}>
            <div className={`${styles.programImage} ${styles.weightImage}`} />
            <div className={styles.programInfo}>
              <span>02</span>
              <h3>WEIGHT MANAGEMENT</h3>
              <p>
                Work towards your fitness goals through consistent
                exercise and healthy habits.
              </p>
            </div>
          </article>

          <article className={styles.programCard}>
            <div className={`${styles.programImage} ${styles.personalImage}`} />
            <div className={styles.programInfo}>
              <span>03</span>
              <h3>PERSONAL TRAINING</h3>
              <p>
                Get individual guidance and a training approach
                suited to your goals.
              </p>
            </div>
          </article>
        </div>
      </section>

      {/* FACILITIES SECTION */}
      <section id="facilities" className={styles.facilities}>
        <div className={styles.facilityContent}>
          <p className={styles.eyebrow}>TRAIN HARDER</p>
          <h2>
            THE RIGHT
            <br />
            ENVIRONMENT.
            <br />
            <span>THE RIGHT MINDSET.</span>
          </h2>
          <p>
            A focused training environment, workout equipment
            and space to work towards your personal fitness goals.
          </p>
          <Link href="/register" className={styles.primaryButton}>
            JOIN HARDCORE FITNESS →
          </Link>
        </div>
        <div className={styles.facilityImage} />
      </section>

      {/* WHY CHOOSE US */}
      <section className={styles.whyUs}>
        <div className={styles.sectionHeading}>
          <p className={styles.eyebrow}>WHY HARDCORE FITNESS</p>
          <h2>
            BUILT AROUND <span>YOUR GOALS.</span>
          </h2>
        </div>

        <div className={styles.benefitGrid}>
          <div className={styles.benefit}>
            <span>01</span>
            <h3>GOAL-FOCUSED TRAINING</h3>
            <p>Train with a clear purpose and work towards measurable progress.</p>
          </div>

          <div className={styles.benefit}>
            <span>02</span>
            <h3>PERSONAL GUIDANCE</h3>
            <p>Get support and direction as you work through your fitness journey.</p>
          </div>

          <div className={styles.benefit}>
            <span>03</span>
            <h3>CONSISTENCY</h3>
            <p>Build lasting habits through regular training and discipline.</p>
          </div>

          <div className={styles.benefit}>
            <span>04</span>
            <h3>YOUR FITNESS COMMUNITY</h3>
            <p>Be part of an environment that encourages you to keep improving.</p>
          </div>
        </div>
      </section>

      {/* MEMBERSHIP CTA */}
      <section className={styles.membership}>
        <p className={styles.eyebrow}>YOUR NEXT CHAPTER STARTS HERE</p>
        <h2>
          READY TO GET
          <span> STRONGER?</span>
        </h2>
        <p>
          Take the first step towards your fitness goals.
          Register with Hardcore Fitness today.
        </p>
        <Link href="/register" className={styles.primaryButton}>
          REGISTER NOW →
        </Link>
      </section>

      {/* CONTACT SECTION */}
      <section id="contact" className={styles.contact}>
        <div>
          <p className={styles.eyebrow}>GET IN TOUCH</p>
          <h2>
            LET'S START
            <span> YOUR JOURNEY.</span>
          </h2>
          <p>
            Have questions about membership or training?
            Visit the gym or contact the team for more information.
          </p>
        </div>

        <div className={styles.contactDetails}>
          <h3>HARDCORE FITNESS</h3>
          <p>Gym address: Add your actual gym address here.</p>
          <p>Phone: Add your gym contact number here.</p>
          <p>Email: Add your official gym email here.</p>
          <Link href="/register" className={styles.textLink}>
            JOIN US →
          </Link>
        </div>
      </section>

      {/* FOOTER */}
      <footer className={styles.footer}>
        <Link href="/" className={styles.footerLogo}>
          HARDCORE <span>FITNESS</span>
        </Link>

        <p>
          © 2026 Hardcore Fitness. All rights reserved.
        </p>

        <div>
          <Link href="/">Home</Link>
          <Link href="/login">Login</Link>
          <Link href="/register">Register</Link>
        </div>
      </footer>

    </main>
  );
}