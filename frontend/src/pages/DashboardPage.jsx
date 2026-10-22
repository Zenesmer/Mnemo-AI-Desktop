import { useState, useEffect } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import { useApp } from "../context/AppContext";
import {
  FileText,
  Clock,
  GraduationCap,
  Layers,
  BotMessageSquare,
  Timer,
  FolderKanban
} from "lucide-react";

const staggerVariants = {
  hidden: {},
  visible: {
    transition: { delayChildren: 0.04, staggerChildren: 0.07 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: "easeOut" },
  },
};

const reducedMotionItemVariants = {
  hidden: { opacity: 1, y: 0 },
  visible: { opacity: 1, y: 0, transition: { duration: 0 } },
};

export default function DashboardPage() {
  const { showToast } = useApp();
  const shouldReduceMotion = useReducedMotion();
  const dashboardItemVariants = shouldReduceMotion
    ? reducedMotionItemVariants
    : itemVariants;
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    total_documents: 0,
    total_subjects: 0,
    total_study_minutes: 0,
    total_quizzes_taken: 0,
    average_quiz_score: 0,
    total_flashcards_studied: 0,
    flashcards_mastered: 0,
    pending_tasks: 0,
    recent_activity: [],
    subject_mastery: [],
  });

  useEffect(() => {
    async function loadData() {
      try {
        const res = await api.getProgressSummary();
        setData(res);
      } catch {
        showToast("Failed to load dashboard metrics.", "error");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [showToast]);

  return (
    <motion.div
      variants={shouldReduceMotion ? undefined : staggerVariants}
      initial={shouldReduceMotion ? false : "hidden"}
      animate="visible"
      style={{ display: "flex", flexDirection: "column", gap: "28px" }}
    >
      {/* Welcome Banner */}
      <motion.div
        variants={dashboardItemVariants}
        className="card dashboard-hero"
        style={{
          padding: "32px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "20px",
        }}
      >
        <div>
          <h2 style={{ fontSize: "1.6rem", fontWeight: 700, marginBottom: "8px" }}>
            Welcome back
          </h2>
          <p style={{ color: "var(--text-secondary)", maxWidth: "600px", fontSize: "0.95rem" }}>
            Your personal interactive AI study partner. Upload lecture materials, ask source-grounded questions, practice quizzes, and track your topic mastery.
          </p>
        </div>
        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
          <Link to="/documents" className="btn btn-primary">
            <FileText size={16} />
            <span>Upload Notes</span>
          </Link>
          <Link to="/chat" className="btn btn-secondary">
            <BotMessageSquare size={16} />
            <span>Ask Study AI</span>
          </Link>
        </div>
      </motion.div>

      {/* Top Metric Cards */}
      <motion.div className="grid-4" variants={shouldReduceMotion ? undefined : staggerVariants}>
        <motion.div className="card dashboard-metric dashboard-metric--documents" variants={dashboardItemVariants} style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "var(--radius-md)",
              backgroundColor: "var(--accent-sky-soft)",
              color: "var(--accent-sky)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <FileText size={24} />
          </div>
          <div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 500 }}>
              Course Materials
            </div>
            <div style={{ fontSize: "1.5rem", fontWeight: 700 }}>
              {loading ? "..." : data.total_documents}
            </div>
          </div>
        </motion.div>

        <motion.div className="card dashboard-metric dashboard-metric--focus" variants={dashboardItemVariants} style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "var(--radius-md)",
              backgroundColor: "var(--accent-mint-soft)",
              color: "var(--accent-mint)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Clock size={24} />
          </div>
          <div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 500 }}>
              Focus Time
            </div>
            <div style={{ fontSize: "1.5rem", fontWeight: 700 }}>
              {loading ? "..." : `${data.total_study_minutes}m`}
            </div>
          </div>
        </motion.div>

        <motion.div className="card dashboard-metric dashboard-metric--quiz" variants={dashboardItemVariants} style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "var(--radius-md)",
              backgroundColor: "var(--accent-amber-soft)",
              color: "var(--accent-amber)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <GraduationCap size={24} />
          </div>
          <div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 500 }}>
              Quiz Average
            </div>
            <div style={{ fontSize: "1.5rem", fontWeight: 700 }}>
              {loading ? "..." : `${data.average_quiz_score}%`}
            </div>
          </div>
        </motion.div>

        <motion.div className="card dashboard-metric dashboard-metric--flashcards" variants={dashboardItemVariants} style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "var(--radius-md)",
              backgroundColor: "var(--accent-lilac-soft)",
              color: "var(--accent-lilac)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Layers size={24} />
          </div>
          <div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 500 }}>
              Flashcards Mastered
            </div>
            <div style={{ fontSize: "1.5rem", fontWeight: 700 }}>
              {loading ? "..." : `${data.flashcards_mastered} / ${data.total_flashcards_studied}`}
            </div>
          </div>
        </motion.div>
      </motion.div>

      {/* Main Grid: Subject Mastery & Recent Activity */}
      <motion.div className="grid-2" variants={shouldReduceMotion ? undefined : staggerVariants}>
        {/* Subject Mastery Overview */}
        <motion.div className="card" variants={dashboardItemVariants}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
            <h3 className="card-title">Subject Mastery</h3>
            <Link to="/progress" style={{ fontSize: "0.85rem", fontWeight: 600 }}>
              View Analytics →
            </Link>
          </div>

          {loading ? (
            <p style={{ color: "var(--text-muted)" }}>Loading subjects...</p>
          ) : data.subject_mastery.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 20px" }}>
              <FolderKanban size={36} color="var(--text-muted)" style={{ margin: "0 auto 12px" }} />
              <p style={{ fontWeight: 600, marginBottom: "4px" }}>No subjects created yet</p>
              <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "16px" }}>
                Add your university courses to begin organizing notes and quizzes.
              </p>
              <Link to="/subjects" className="btn btn-secondary btn-sm">
                Create Subject
              </Link>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {data.subject_mastery.map((sub) => (
                <div key={sub.subject_id}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px", fontSize: "0.9rem" }}>
                    <span style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: "8px" }}>
                      <span
                        style={{
                          width: "10px",
                          height: "10px",
                          borderRadius: "50%",
                          backgroundColor: sub.color || "var(--primary)",
                        }}
                      ></span>
                      {sub.subject_name}
                    </span>
                    <span style={{ fontWeight: 700, color: "var(--primary)" }}>
                      {sub.mastery_percentage}%
                    </span>
                  </div>
                  {/* Progress bar */}
                  <div
                    style={{
                      height: "8px",
                      width: "100%",
                      backgroundColor: "var(--bg-tag)",
                      borderRadius: "var(--radius-full)",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${Math.min(100, Math.max(0, sub.mastery_percentage))}%`,
                        backgroundColor: sub.color || "var(--primary)",
                        borderRadius: "var(--radius-full)",
                        transition: "width 0.4s ease",
                      }}
                    ></div>
                  </div>
                  <div style={{ display: "flex", gap: "16px", marginTop: "6px", fontSize: "0.75rem", color: "var(--text-muted)" }}>
                    <span>{sub.quizzes_taken} Quizzes</span>
                    <span>{sub.flashcards_known}/{sub.total_flashcards} Flashcards</span>
                    <span>{sub.study_minutes} mins studied</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>

        {/* Recent Activity Log */}
        <motion.div className="card" variants={dashboardItemVariants}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
            <h3 className="card-title">Recent Activity</h3>
            <Link to="/planner" style={{ fontSize: "0.85rem", fontWeight: 600 }}>
              Open Planner →
            </Link>
          </div>

          {loading ? (
            <p style={{ color: "var(--text-muted)" }}>Loading activity...</p>
          ) : data.recent_activity.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 20px" }}>
              <Clock size={36} color="var(--text-muted)" style={{ margin: "0 auto 12px" }} />
              <p style={{ fontWeight: 600, marginBottom: "4px" }}>No recent activity</p>
              <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "16px" }}>
                Complete a study session or take a quiz to log your progress.
              </p>
              <Link to="/pomodoro" className="btn btn-secondary btn-sm">
                Start Pomodoro
              </Link>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {data.recent_activity.map((act, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "12px",
                    paddingBottom: "12px",
                    borderBottom: i < data.recent_activity.length - 1 ? "1px solid var(--border-color)" : "none",
                  }}
                >
                  <div
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "var(--radius-sm)",
                      backgroundColor: act.type === "quiz" ? "var(--accent-amber-soft)" : "var(--accent-lilac-soft)",
                      color: act.type === "quiz" ? "var(--accent-amber)" : "var(--accent-lilac)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {act.type === "quiz" ? <GraduationCap size={16} /> : <Timer size={16} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: "0.88rem", fontWeight: 600, color: "var(--text-primary)" }}>
                      {act.title}
                    </div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                      {act.description}
                    </div>
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", flexShrink: 0 }}>
                    {new Date(act.time).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
