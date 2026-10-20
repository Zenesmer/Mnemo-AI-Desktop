import React, { useState, useEffect, useRef } from "react";
import { api } from "../services/api";
import { useApp } from "../context/AppContext";
import {
  Timer,
  Play,
  Pause,
  RotateCcw,
  Coffee,
  Brain,
  CheckCircle,
  Clock,
  Sparkles
} from "lucide-react";

const MODES = {
  focus: { label: "Deep Focus", minutes: 25, icon: Brain },
  shortBreak: { label: "Short Break", minutes: 5, icon: Coffee },
  longBreak: { label: "Long Break", minutes: 15, icon: Sparkles },
};

export default function PomodoroPage() {
  const { showToast } = useApp();
  const [mode, setMode] = useState("focus");
  const [totalSeconds, setTotalSeconds] = useState(MODES.focus.minutes * 60);
  const [remainingSeconds, setRemainingSeconds] = useState(MODES.focus.minutes * 60);
  const [isActive, setIsActive] = useState(false);
  const [targetTime, setTargetTime] = useState(null);

  // Subject association
  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    async function loadData() {
      try {
        const [subs, sess] = await Promise.all([
          api.getSubjects(),
          api.getStudySessions(),
        ]);
        setSubjects(subs);
        setSessions(sess);
      } catch (err) {
        showToast("Failed to load study sessions", "error");
      }
    }
    loadData();
  }, []);

  // Timestamp-based Timer Engine: immune to component rerenders or tab sleep
  useEffect(() => {
    let interval = null;

    if (isActive && targetTime) {
      interval = setInterval(() => {
        const now = Date.now();
        const diff = Math.ceil((targetTime - now) / 1000);

        if (diff <= 0) {
          clearInterval(interval);
          setRemainingSeconds(0);
          setIsActive(false);
          setTargetTime(null);
          handleSessionComplete();
        } else {
          setRemainingSeconds(diff);
        }
      }, 500);
    } else {
      clearInterval(interval);
    }

    return () => clearInterval(interval);
  }, [isActive, targetTime]);

  const handleModeChange = (newMode) => {
    setMode(newMode);
    setIsActive(false);
    setTargetTime(null);
    const secs = MODES[newMode].minutes * 60;
    setTotalSeconds(secs);
    setRemainingSeconds(secs);
  };

  const handleStart = () => {
    setIsActive(true);
    setTargetTime(Date.now() + remainingSeconds * 1000);
  };

  const handlePause = () => {
    setIsActive(false);
    setTargetTime(null);
  };

  const handleReset = () => {
    setIsActive(false);
    setTargetTime(null);
    setRemainingSeconds(totalSeconds);
  };

  const handleSessionComplete = async () => {
    showToast(`Time is up! Finished ${MODES[mode].label}.`, "success");

    // Only persist focus study blocks
    if (mode === "focus") {
      try {
        await api.recordStudySession({
          subject_id: selectedSubjectId ? parseInt(selectedSubjectId) : null,
          duration_minutes: MODES.focus.minutes,
          session_type: "pomodoro",
          notes: "Completed Pomodoro focus block",
        });
        showToast("Focus session persisted to your progress analytics!", "success");
        const sess = await api.getStudySessions();
        setSessions(sess);
      } catch (err) {
        showToast("Error saving study session: " + err.message, "error");
      }
    }
  };

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const progressPercent = ((totalSeconds - remainingSeconds) / totalSeconds) * 100;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px", maxWidth: "800px", margin: "0 auto" }}>
      {/* Top Header */}
      <div style={{ textAlign: "center" }}>
        <h2 style={{ fontSize: "1.5rem", fontWeight: 700 }}>Pomodoro Study Timer</h2>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
          Boost focus and reduce academic fatigue using structured study and break intervals.
        </p>
      </div>

      {/* Main Timer Card */}
      <div
        className="card"
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: "40px",
          gap: "28px",
        }}
      >
        {/* Mode Selector */}
        <div
          style={{
            display: "flex",
            gap: "8px",
            backgroundColor: "var(--bg-tag)",
            padding: "4px",
            borderRadius: "var(--radius-full)",
          }}
        >
          {Object.entries(MODES).map(([key, config]) => {
            const Icon = config.icon;
            const isSelected = mode === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleModeChange(key)}
                className={`btn btn-sm ${isSelected ? "btn-primary" : "btn-secondary"}`}
                style={{
                  borderRadius: "var(--radius-full)",
                  border: "none",
                  padding: "6px 16px",
                  fontSize: "0.85rem",
                }}
              >
                <Icon size={14} />
                <span>{config.label}</span>
              </button>
            );
          })}
        </div>

        {/* Big Digital Clock Display */}
        <div style={{ textAlign: "center", position: "relative" }}>
          <div
            style={{
              fontSize: "5.5rem",
              fontWeight: 800,
              fontFamily: "var(--font-mono)",
              letterSpacing: "-0.04em",
              color: "var(--text-primary)",
            }}
          >
            {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
          </div>

          <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", fontWeight: 600 }}>
            {isActive ? "FOCUS IN PROGRESS" : remainingSeconds === 0 ? "SESSION COMPLETE" : "PAUSED"}
          </div>
        </div>

        {/* Progress Bar */}
        <div
          style={{
            height: "8px",
            width: "100%",
            maxWidth: "400px",
            backgroundColor: "var(--bg-tag)",
            borderRadius: "var(--radius-full)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${progressPercent}%`,
              backgroundColor: "var(--primary)",
              transition: "width 0.4s ease",
            }}
          />
        </div>

        {/* Controls */}
        <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
          <button onClick={handleReset} className="btn btn-secondary" title="Reset timer">
            <RotateCcw size={18} />
          </button>

          {isActive ? (
            <button
              onClick={handlePause}
              className="btn btn-secondary"
              style={{ padding: "12px 32px", fontSize: "1rem" }}
            >
              <Pause size={20} />
              <span>Pause</span>
            </button>
          ) : (
            <button
              onClick={handleStart}
              className="btn btn-primary"
              style={{ padding: "12px 36px", fontSize: "1rem" }}
            >
              <Play size={20} />
              <span>Start Focus</span>
            </button>
          )}
        </div>

        {/* Associate with Subject */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "8px" }}>
          <span style={{ fontSize: "0.82rem", color: "var(--text-muted)", fontWeight: 600 }}>
            Associate Study Session with:
          </span>
          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="select"
            style={{ width: "200px", padding: "6px 12px", fontSize: "0.85rem" }}
          >
            <option value="">No subject (General focus)</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Completed Study Sessions */}
      <div className="card">
        <h3 className="card-title">Completed Study Sessions</h3>
        {sessions.length === 0 ? (
          <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", padding: "12px 0" }}>
            No study sessions recorded yet. Finish a Pomodoro block to log focus hours.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "12px" }}>
            {sessions.map((sess) => (
              <div
                key={sess.id}
                style={{
                  padding: "12px 16px",
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: "var(--bg-card-hover)",
                  border: "1px solid var(--border-color)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: "0.88rem",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <CheckCircle size={16} color="var(--success)" />
                  <span style={{ fontWeight: 600 }}>
                    {sess.subject_name || "General Study"}
                  </span>
                  <span style={{ color: "var(--text-muted)" }}>•</span>
                  <span>{sess.duration_minutes} minutes ({sess.session_type})</span>
                </div>
                <span style={{ color: "var(--text-muted)", fontSize: "0.78rem" }}>
                  {new Date(sess.completed_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

