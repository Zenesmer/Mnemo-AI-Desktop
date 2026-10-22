import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useApp } from "../context/AppContext";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell
} from "recharts";
import {
  BarChart3,
  Award,
  Clock,
  Layers,
  GraduationCap,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  FolderKanban
} from "lucide-react";

export default function ProgressPage() {
  const { showToast, theme } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadMetrics() {
      try {
        setLoading(true);
        const res = await api.getProgressSummary();
        setData(res);
      } catch (err) {
        showToast("Failed to load learning analytics", "error");
      } finally {
        setLoading(false);
      }
    }
    loadMetrics();
  }, []);

  if (loading) {
    return <p style={{ color: "var(--text-muted)", padding: "20px" }}>Loading learning analytics...</p>;
  }

  if (!data) {
    return <p style={{ color: "var(--text-muted)", padding: "20px" }}>No analytics data available.</p>;
  }

  // Filter subjects needing revision (mastery < 60%)
  const weakSubjects = data.subject_mastery.filter((s) => s.mastery_percentage < 60);

  // Prepare chart data
  const chartData = data.subject_mastery.map((s) => ({
    name: s.subject_name.length > 15 ? s.subject_name.slice(0, 15) + "..." : s.subject_name,
    mastery: s.mastery_percentage,
    quizzes: s.quizzes_taken,
    color: s.color || "var(--accent-mint)",
  }));

  return (
    <div className="progress-page" style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
      {/* Top Banner */}
      <div>
        <h2 style={{ fontSize: "1.3rem", fontWeight: 700 }}>Learning Progress & Mastery Analytics</h2>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem" }}>
          Calculated from your genuine database quiz attempts, flashcard study repetitions, and Pomodoro focus sessions.
        </p>
      </div>

      {/* Top Metrics Cards */}
      <div className="grid-4">
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-muted)", fontSize: "0.8rem", fontWeight: 600 }}>
            <span>AVERAGE EXAM SCORE</span>
            <GraduationCap size={16} color="var(--warning)" />
          </div>
          <div style={{ fontSize: "1.8rem", fontWeight: 700, margin: "8px 0 4px", color: "var(--text-primary)" }}>
            {data.average_quiz_score}%
          </div>
          <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
            Across {data.total_quizzes_taken} completed practice quizzes
          </p>
        </div>

        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-muted)", fontSize: "0.8rem", fontWeight: 600 }}>
            <span>FOCUS STUDY TIME</span>
            <Clock size={16} color="var(--primary)" />
          </div>
          <div style={{ fontSize: "1.8rem", fontWeight: 700, margin: "8px 0 4px", color: "var(--text-primary)" }}>
            {Math.floor(data.total_study_minutes / 60)}h {data.total_study_minutes % 60}m
          </div>
          <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
            Logged via Pomodoro focus blocks
          </p>
        </div>

        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-muted)", fontSize: "0.8rem", fontWeight: 600 }}>
            <span>FLASHCARD RETENTION</span>
            <Layers size={16} color="var(--success)" />
          </div>
          <div style={{ fontSize: "1.8rem", fontWeight: 700, margin: "8px 0 4px", color: "var(--text-primary)" }}>
            {data.total_flashcards_studied > 0
              ? `${Math.round((data.flashcards_mastered / data.total_flashcards_studied) * 100)}%`
              : "0%"}
          </div>
          <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
            {data.flashcards_mastered} of {data.total_flashcards_studied} cards mastered
          </p>
        </div>

        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-muted)", fontSize: "0.8rem", fontWeight: 600 }}>
            <span>TASK COMPLETION</span>
            <CheckCircle size={16} color="#06b6d4" />
          </div>
          <div style={{ fontSize: "1.8rem", fontWeight: 700, margin: "8px 0 4px", color: "var(--text-primary)" }}>
            {data.pending_tasks + data.completed_tasks > 0
              ? `${Math.round((data.completed_tasks / (data.pending_tasks + data.completed_tasks)) * 100)}%`
              : "0%"}
          </div>
          <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
            {data.completed_tasks} completed, {data.pending_tasks} pending
          </p>
        </div>
      </div>

      {/* Recharts Subject Mastery Graph */}
      <div className="card">
        <h3 className="card-title" style={{ marginBottom: "6px" }}>
          Subject Mastery Performance (%)
        </h3>
        <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "24px" }}>
          Weighted calculation: 60% average quiz scores + 40% flashcard retention.
        </p>

        {chartData.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px" }}>
            <FolderKanban size={40} color="var(--text-muted)" style={{ margin: "0 auto 12px" }} />
            <p style={{ color: "var(--text-muted)" }}>No subjects created yet to display mastery charts.</p>
          </div>
        ) : (
          <div style={{ height: "300px", width: "100%" }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={theme === "dark" ? "#1e293b" : "#e2e8f0"} />
                <XAxis dataKey="name" stroke={theme === "dark" ? "#94a3b8" : "#64748b"} fontSize={12} />
                <YAxis domain={[0, 100]} stroke={theme === "dark" ? "#94a3b8" : "#64748b"} fontSize={12} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: theme === "dark" ? "#0f172a" : "#ffffff",
                    borderColor: theme === "dark" ? "#1e293b" : "#e2e8f0",
                    borderRadius: "8px",
                    color: theme === "dark" ? "#f8fafc" : "#0f172a",
                  }}
                  formatter={(value) => [`${value}%`, "Mastery"]}
                />
                <Bar dataKey="mastery" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Areas Requiring Revision */}
      <div className="card">
        <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
          <AlertTriangle size={18} color="var(--warning)" />
          <span>Priority Revision Recommendations</span>
        </h3>
        <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "16px" }}>
          Identifies courses where quiz accuracy or flashcard mastery is below university target (60%).
        </p>

        {weakSubjects.length === 0 ? (
          <div
            style={{
              padding: "16px",
              borderRadius: "var(--radius-sm)",
              backgroundColor: "var(--success-light)",
              color: "var(--success-text)",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              fontSize: "0.9rem",
            }}
          >
            <CheckCircle size={18} />
            <span>Excellent work! All subjects meet or exceed the 60% mastery threshold.</span>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {weakSubjects.map((ws) => (
              <div
                key={ws.subject_id}
                style={{
                  padding: "14px 18px",
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: "var(--bg-card-hover)",
                  border: "1px solid var(--border-color)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px",
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>{ws.subject_name}</div>
                  <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "2px" }}>
                    Current Mastery: <strong>{ws.mastery_percentage}%</strong> • Quiz Avg: {ws.quiz_average}% • Flashcards Mastered: {ws.flashcards_known}/{ws.total_flashcards}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  <a href={`/quizzes`} className="btn btn-secondary btn-sm">
                    Take Practice Quiz
                  </a>
                  <a href={`/flashcards`} className="btn btn-primary btn-sm">
                    Review Flashcards
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
