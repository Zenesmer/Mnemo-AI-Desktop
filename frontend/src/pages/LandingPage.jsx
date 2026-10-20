import { motion } from "motion/react";
import { Link } from "react-router-dom";
import "../styles/public-pages.css";

const features = [
  {
    number: "01",
    icon: "✧",
    title: "AI Study Assistant",
    description:
      "Ask questions about your course materials and explore answers grounded in your documents.",
  },
  {
    number: "02",
    icon: "▤",
    title: "Smarter Revision",
    description:
      "Transform your notes into summaries, flashcards, and quizzes for active recall.",
  },
  {
    number: "03",
    icon: "◷",
    title: "Track Your Progress",
    description:
      "Build consistent study habits with progress tracking, planning, and focused study sessions.",
  },
];

function Reveal({ children, delay = 0, className = "" }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.65, delay, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

export default function LandingPage() {
  return (
    <main className="mnemo-landing">
      <div className="landing-grid" aria-hidden="true" />
      <div className="landing-orb orb-one" aria-hidden="true" />
      <div className="landing-orb orb-two" aria-hidden="true" />

      <header className="landing-nav">
        <Link to="/" className="landing-brand">
          <img className="landing-logo" src="/mnemo-logo.png" alt="" />
          <span>mnemo<span className="brand-ai">.ai</span></span>
        </Link>

        <nav className="landing-nav-links" aria-label="Main navigation">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
        </nav>

        <div className="landing-nav-actions">
          <Link to="/login" className="nav-login">Log in</Link>
          <Link to="/login" className="button button-small">
            Get started <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </header>

      <section className="landing-hero">
        <div className="hero-copy">
          <motion.div
            className="eyebrow"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <span className="eyebrow-dot" />
            YOUR PERSONAL AI STUDY SPACE
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1 }}
          >
            Your notes.
            <br />
            Your knowledge.
            <br />
            <span className="gradient-text">A smarter you.</span>
          </motion.h1>

          <motion.p
            className="hero-description"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.25 }}
          >
            Turn your course materials into an interactive study partner.
            Ask questions, discover connections, and make every study session count.
          </motion.p>

          <motion.div
            className="hero-actions"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.4 }}
          >
            <Link to="/login" className="button">
              Start learning <span aria-hidden="true">→</span>
            </Link>
            <a href="#features" className="button button-quiet">
              Explore features <span aria-hidden="true">↓</span>
            </a>
          </motion.div>

          <motion.div
            className="hero-footnote"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.75 }}
          >
            <span className="status-pulse" />
            One workspace for your learning journey
          </motion.div>
        </div>

        <div className="hero-visual" aria-label="Preview of the Mnemo AI study workspace">
          <motion.div
            className="visual-glow"
            animate={{ scale: [1, 1.08, 1], opacity: [0.5, 0.8, 0.5] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          />

          <motion.div
            className="preview-window"
            initial={{ opacity: 0, scale: 0.92, rotateY: -8 }}
            animate={{ opacity: 1, scale: 1, rotateY: 0 }}
            transition={{ duration: 1, delay: 0.2, ease: "easeOut" }}
          >
            <div className="preview-topbar">
              <div className="window-dots">
                <span />
                <span />
                <span />
              </div>
              <span className="preview-title">mnemo.ai / workspace</span>
              <span className="preview-status">● ONLINE</span>
            </div>

            <div className="preview-content">
              <aside className="preview-sidebar">
                <img className="preview-mini-logo" src="/mnemo-logo.png" alt="" />
                <span className="preview-nav active">⌂</span>
                <span className="preview-nav">▤</span>
                <span className="preview-nav">✧</span>
                <span className="preview-nav">◷</span>
              </aside>

              <div className="preview-main">
                <span className="preview-kicker">YOUR WORKSPACE</span>
                <h3>Good to see you.</h3>
                <p className="preview-subtitle">What would you like to learn today?</p>

                <div className="preview-ai-card">
                  <div className="ai-card-icon">✧</div>
                  <div>
                    <strong>AI Study Assistant</strong>
                    <p>Ask anything about your materials</p>
                  </div>
                  <span className="ai-arrow">↗</span>
                </div>

                <div className="preview-stats">
                  <div>
                    <span className="stat-label">STUDY STREAK</span>
                    <strong>07 <small>days</small></strong>
                    <div className="mini-bars">
                      {[35, 52, 42, 68, 48, 82, 60].map((height, index) => (
                        <i key={index} style={{ height: `${height}%` }} />
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="stat-label">WEEKLY GOAL</span>
                    <strong>72<small>%</small></strong>
                    <div className="progress-track">
                      <div className="progress-fill" />
                    </div>
                    <span className="stat-caption">Keep it going</span>
                  </div>
                </div>

                <div className="preview-document">
                  <span className="document-icon">▧</span>
                  <div>
                    <strong>Introduction to Machine Learning</strong>
                    <p>Recently studied · Study notes</p>
                  </div>
                  <span className="document-check">✓</span>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            className="floating-card floating-card-top"
            animate={{ y: [0, -10, 0], rotate: [2, 4, 2] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          >
            <span className="float-icon">✧</span>
            <span><strong>AI-powered</strong><small>Learning assistant</small></span>
          </motion.div>

          <motion.div
            className="floating-card floating-card-bottom"
            animate={{ y: [0, 9, 0], rotate: [-3, -1, -3] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
          >
            <span className="float-check">✓</span>
            <span><strong>Progress saved</strong><small>Your learning journey</small></span>
          </motion.div>

          <motion.div
            className="orbit orbit-one"
            animate={{ rotate: 360 }}
            transition={{ duration: 32, repeat: Infinity, ease: "linear" }}
            aria-hidden="true"
          >
            <span />
          </motion.div>
        </div>
      </section>

      <section className="landing-features" id="features">
        <Reveal className="section-intro">
          <span className="section-label">YOUR STUDY TOOLKIT</span>
          <h2>Less busywork. <span className="gradient-text">More understanding.</span></h2>
          <p>Everything you need to turn information into real understanding, in one space.</p>
        </Reveal>

        <div className="feature-grid">
          {features.map((feature, index) => (
            <Reveal key={feature.number} delay={index * 0.12}>
              <motion.article
                className="feature-card"
                whileHover={{ y: -7, borderColor: "rgba(126, 211, 176, 0.55)" }}
                transition={{ duration: 0.22 }}
              >
                <div className="feature-card-top">
                  <span className="feature-icon">{feature.icon}</span>
                  <span className="feature-number">{feature.number}</span>
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
                <span className="feature-line" />
              </motion.article>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="how-section" id="how-it-works">
        <Reveal className="how-copy">
          <span className="section-label">A BETTER WAY TO STUDY</span>
          <h2>From course material to <span className="gradient-text">confidence.</span></h2>
          <p>
            Bring your documents into one workspace. Use your study tools to
            understand the concepts, test yourself, and keep track of your progress.
          </p>
          <Link to="/login" className="button">
            Enter your study space <span aria-hidden="true">→</span>
          </Link>
        </Reveal>

        <div className="steps-list">
          {[
            ["01", "Bring your materials", "Keep your course documents together."],
            ["02", "Study interactively", "Use AI assistance, summaries, flashcards, and quizzes."],
            ["03", "Build momentum", "Plan sessions and follow your learning progress."],
          ].map(([number, title, description], index) => (
            <Reveal key={number} delay={index * 0.12}>
              <div className="step-item">
                <span className="step-number">{number}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
                <span className="step-arrow">↗</span>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <footer className="landing-footer">
        <Link to="/" className="landing-brand">
          <img className="landing-logo" src="/mnemo-logo.png" alt="" />
          <span>mnemo<span className="brand-ai">.ai</span></span>
        </Link>
        <span>Make learning feel more human.</span>
        <Link to="/login">Log in ↗</Link>
      </footer>
    </main>
  );
}