import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Link } from "react-router-dom";
import {
  MessageSquareText,
  Sparkles,
  Timer,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  Layers,
} from "lucide-react";
import "../styles/public-pages.css";

const features = [
  {
    number: "01",
    icon: <MessageSquareText size={20} />,
    title: "Grounded RAG Chat",
    description:
      "Ask questions answered strictly from your uploaded materials with exact slide and page citations.",
  },
  {
    number: "02",
    number: "02",
    icon: <Sparkles size={20} />,
    title: "Active Recall & Quizzes",
    description:
      "Generate high-yield revision flashcards and self-scoring practice exams with detailed explanations.",
  },
  {
    number: "03",
    icon: <Timer size={20} />,
    title: "Focus Timer & Mastery",
    description:
      "Log dedicated study hours with the drift-proof Pomodoro timer and monitor your topic retention metrics.",
  },
];

function Reveal({ children, delay = 0, className = "" }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, delay, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

export default function LandingPage() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    setIsLoggedIn(Boolean(localStorage.getItem("mnemo_token")));
  }, []);

  return (
    <main className="mnemo-landing">
      <div className="landing-grid" aria-hidden="true" />
      <div className="landing-orb orb-one" aria-hidden="true" />
      <div className="landing-orb orb-two" aria-hidden="true" />

      {/* Navigation */}
      <header className="landing-nav">
        <Link to="/" className="landing-brand">
          <img className="landing-logo" src="/mnemo-logo.png" alt="Mnemo AI logo" />
          <span>mnemo<span className="brand-ai">.ai</span></span>
        </Link>

        <nav className="landing-nav-links" aria-label="Main navigation">
          <a href="#features">Features</a>
          <a href="#how-it-works">How It Works</a>
        </nav>

        <div className="landing-nav-actions">
          {isLoggedIn ? (
            <Link to="/dashboard" className="button button-small">
              Dashboard <ArrowRight size={14} />
            </Link>
          ) : (
            <>
              <Link to="/login" className="nav-login">Log in</Link>
              <Link to="/signup" className="button button-small">
                Get started <ArrowRight size={14} />
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <section className="landing-hero">
        <div className="hero-copy">
          <motion.div
            className="eyebrow"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <span className="eyebrow-dot" />
            ACADEMIC AI STUDY PARTNER
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            Turn course materials into <span className="gradient-text">an interactive study partner.</span>
          </motion.h1>

          <motion.p
            className="hero-description"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            Upload lecture slides and notes. Chat with grounded citations
            and master concepts with active recall flashcards.
          </motion.p>

          <motion.div
            className="hero-actions"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
          >
            <Link to={isLoggedIn ? "/dashboard" : "/signup"} className="button">
              {isLoggedIn ? "Open Dashboard" : "Start Learning Free"} <ArrowRight size={16} />
            </Link>
            <a href="#features" className="button button-quiet">
              Explore Features ↓
            </a>
          </motion.div>

          <motion.div
            className="hero-footnote"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            <span className="status-pulse" />
            Designed strictly around your course materials · Zero hallucinations
          </motion.div>
        </div>

        {/* Clean Showcase Preview */}
        <motion.div
          className="hero-visual"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
        >
          <div className="preview-showcase">
            <div className="showcase-header">
              <div className="window-dots">
                <span />
                <span />
                <span />
              </div>
              <span className="showcase-badge">
                <Sparkles size={12} /> Study Workspace
              </span>
            </div>

            <div className="showcase-item">
              <div className="showcase-item-title">
                <MessageSquareText size={15} color="#9ce6bb" />
                <span>Source-Grounded Inquiry</span>
              </div>
              <p className="showcase-item-desc">
                “Explain Backpropagation in Neural Networks.”
              </p>
              <span className="showcase-citation">
                Source: 5.Neural Networks.pptx · Slide 12
              </span>
            </div>

            <div className="showcase-item">
              <div className="showcase-item-title">
                <CheckCircle2 size={15} color="#9ce6bb" />
                <span>Active Recall Deck</span>
              </div>
              <p className="showcase-item-desc">
                12 flashcards generated · 85% topic mastery score
              </p>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Features Grid */}
      <section className="landing-features" id="features">
        <Reveal className="section-intro">
          <span className="section-label">CORE STUDY CAPABILITIES</span>
          <h2>Less passive reading. <span className="gradient-text">More understanding.</span></h2>
          <p>
            Mnemo AI organizes your course content into active recall tools that help you prepare for exams with confidence.
          </p>
        </Reveal>

        <div className="feature-grid">
          {features.map((feature, index) => (
            <Reveal key={feature.number} delay={index * 0.08}>
              <motion.article
                className="feature-card"
                whileHover={{ y: -5, borderColor: "rgba(156, 230, 187, 0.45)" }}
                transition={{ duration: 0.2 }}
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

      {/* How It Works Section */}
      <section className="how-section" id="how-it-works">
        <Reveal className="how-copy">
          <span className="section-label">A BETTER WAY TO STUDY</span>
          <h2>From lecture notes to <span className="gradient-text">exam confidence.</span></h2>
          <p>
            Upload your lecture slides and notes. Mnemo AI organizes and unlocks your course knowledge so you spend less time re-reading and more time mastering concepts.
          </p>
          <Link to={isLoggedIn ? "/dashboard" : "/login"} className="button">
            {isLoggedIn ? "Open Dashboard" : "Enter Study Space"} <ArrowRight size={16} />
          </Link>
        </Reveal>

        <div className="steps-list">
          {[
            ["01", "Upload Lecture Materials", "Drag and drop PDF notes, PowerPoint slides, Word documents, or text notes."],
            ["02", "Study Interactively", "Query your documents with RAG citations grounded in page and slide content."],
            ["03", "Test & Retain", "Flip active recall flashcards, take self-scoring practice quizzes, and track your topic mastery."],
          ].map(([number, title, description], index) => (
            <Reveal key={number} delay={index * 0.08}>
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

      {/* CTA Banner */}
      <Reveal>
        <section className="landing-cta-banner">
          <h2>Ready to study smarter?</h2>
          <p>
            Join students turning hundreds of pages of lecture slides into an interactive, source-grounded learning partner.
          </p>
          <Link to={isLoggedIn ? "/dashboard" : "/login"} className="button">
            {isLoggedIn ? "Open Your Workspace" : "Get Started Now"} <ArrowRight size={16} />
          </Link>
        </section>
      </Reveal>

      {/* Footer */}
      <footer className="landing-footer">
        <Link to="/" className="landing-brand">
          <img className="landing-logo" src="/mnemo-logo.png" alt="Mnemo AI logo" />
          <span>mnemo<span className="brand-ai">.ai</span></span>
        </Link>
        <span>Interactive Academic Study Partner · CSE 299 Junior Design</span>
        <Link to={isLoggedIn ? "/dashboard" : "/login"}>
          {isLoggedIn ? "Dashboard ↗" : "Log in ↗"}
        </Link>
      </footer>
    </main>
  );
}
