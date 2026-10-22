import { useState, useEffect, useRef } from "react";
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
  Sparkles
} from "lucide-react";

const MODES = {
  focus: { label: "Deep Focus", icon: Brain },
  shortBreak: { label: "Short Break", icon: Coffee },
  longBreak: { label: "Long Break", icon: Sparkles },
};

const DEFAULT_PREFERENCES = {
  focus: 25,
  shortBreak: 5,
  longBreak: 15,
  sessionsBeforeLongBreak: 4,
};

function loadPreferences() {
  try {
    const stored = JSON.parse(localStorage.getItem("mnemo_pomodoro_preferences") || "{}");
    return {
      focus: Number.isInteger(stored.focus) && stored.focus >= 1 && stored.focus <= 180 ? stored.focus : DEFAULT_PREFERENCES.focus,
      shortBreak: Number.isInteger(stored.shortBreak) && stored.shortBreak >= 1 && stored.shortBreak <= 60 ? stored.shortBreak : DEFAULT_PREFERENCES.shortBreak,
      longBreak: Number.isInteger(stored.longBreak) && stored.longBreak >= 1 && stored.longBreak <= 60 ? stored.longBreak : DEFAULT_PREFERENCES.longBreak,
      sessionsBeforeLongBreak:
        Number.isInteger(stored.sessionsBeforeLongBreak) &&
        stored.sessionsBeforeLongBreak >= 2 &&
        stored.sessionsBeforeLongBreak <= 8
          ? stored.sessionsBeforeLongBreak
          : DEFAULT_PREFERENCES.sessionsBeforeLongBreak,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function loadTimerState(preferences) {
  const defaultMode = "focus";
  try {
    const stored = JSON.parse(localStorage.getItem("mnemo_pomodoro_timer") || "{}");
    const mode = Object.hasOwn(MODES, stored.mode) ? stored.mode : defaultMode;
    const targetTime = Number.isFinite(stored.targetTime) ? stored.targetTime : null;
    const isActive = stored.isActive === true && targetTime !== null;
    const totalSeconds =
      Number.isInteger(stored.totalSeconds) && stored.totalSeconds > 0
        ? stored.totalSeconds
        : preferences[mode] * 60;
    const remainingSeconds = isActive
      ? Math.max(0, Math.ceil((targetTime - Date.now()) / 1000))
      : Number.isInteger(stored.remainingSeconds) && stored.remainingSeconds >= 0
        ? stored.remainingSeconds
        : totalSeconds;

    return {
      mode,
      totalSeconds,
      remainingSeconds,
      isActive,
      targetTime: isActive ? targetTime : null,
      completedFocusSessions:
        Number.isInteger(stored.completedFocusSessions) && stored.completedFocusSessions >= 0
          ? stored.completedFocusSessions
          : 0,
    };
  } catch {
    const totalSeconds = preferences[defaultMode] * 60;
    return {
      mode: defaultMode,
      totalSeconds,
      remainingSeconds: totalSeconds,
      isActive: false,
      targetTime: null,
      completedFocusSessions: 0,
    };
  }
}

export default function PomodoroPage() {
  const { showToast } = useApp();
  const [preferences, setPreferences] = useState(loadPreferences);
  const [initialTimerState] = useState(() => loadTimerState(preferences));
  const [mode, setMode] = useState(initialTimerState.mode);
  const [totalSeconds, setTotalSeconds] = useState(initialTimerState.totalSeconds);
  const [remainingSeconds, setRemainingSeconds] = useState(initialTimerState.remainingSeconds);
  const [isActive, setIsActive] = useState(initialTimerState.isActive);
  const [targetTime, setTargetTime] = useState(initialTimerState.targetTime);
  const [completedFocusSessions, setCompletedFocusSessions] = useState(initialTimerState.completedFocusSessions);
  const completionHandler = useRef(null);

  // Subject association
  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    localStorage.setItem("mnemo_pomodoro_preferences", JSON.stringify(preferences));
  }, [preferences]);

  useEffect(() => {
    if (!isActive) return;
    localStorage.setItem(
      "mnemo_pomodoro_timer",
      JSON.stringify({
        mode,
        totalSeconds,
        remainingSeconds: null,
        isActive,
        targetTime,
        completedFocusSessions,
      })
    );
  }, [mode, totalSeconds, isActive, targetTime, completedFocusSessions]);

  useEffect(() => {
    if (isActive) return;
    localStorage.setItem(
      "mnemo_pomodoro_timer",
      JSON.stringify({
        mode,
        totalSeconds,
        remainingSeconds,
        isActive,
        targetTime,
        completedFocusSessions,
      })
    );
  }, [mode, totalSeconds, remainingSeconds, isActive, targetTime, completedFocusSessions]);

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
        showToast(err.message || "Failed to load study sessions", "error");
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
          completionHandler.current?.();
        } else {
          setRemainingSeconds(diff);
        }
      }, 500);
    } else {
      clearInterval(interval);
    }

    return () => clearInterval(interval);
  }, [isActive, targetTime]);

  const secondsForMode = (newMode) => preferences[newMode] * 60;

  const handleModeChange = (newMode) => {
    setMode(newMode);
    setIsActive(false);
    setTargetTime(null);
    const secs = secondsForMode(newMode);
    setTotalSeconds(secs);
    setRemainingSeconds(secs);
  };

  const handleStart = () => {
    const seconds = remainingSeconds > 0 ? remainingSeconds : totalSeconds;
    setRemainingSeconds(seconds);
    setIsActive(true);
    setTargetTime(Date.now() + seconds * 1000);
  };

  const handlePause = () => {
    if (targetTime) {
      setRemainingSeconds(Math.max(0, Math.ceil((targetTime - Date.now()) / 1000)));
    }
    setIsActive(false);
    setTargetTime(null);
  };

  const handleReset = () => {
    setIsActive(false);
    setTargetTime(null);
    setRemainingSeconds(totalSeconds);
  };

  const handleSessionComplete = async () => {
    const completedMode = mode;
    showToast(`Time is up! Finished ${MODES[completedMode].label}.`, "success");
    let nextFocusCount = completedFocusSessions;

    if (completedMode === "focus") {
      nextFocusCount += 1;
      setCompletedFocusSessions(nextFocusCount);
    }

    const nextMode = completedMode === "focus"
      ? nextFocusCount % preferences.sessionsBeforeLongBreak === 0 ? "longBreak" : "shortBreak"
      : "focus";
    handleModeChange(nextMode);

    // Only persist focus study blocks
    if (completedMode === "focus") {
      try {
        await api.recordStudySession({
          subject_id: selectedSubjectId ? parseInt(selectedSubjectId) : null,
          duration_minutes: preferences.focus,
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

  useEffect(() => {
    completionHandler.current = handleSessionComplete;
  });

  const handleSkip = () => {
    handleModeChange(mode === "focus" ? "shortBreak" : "focus");
  };

  const updatePreference = (name, rawValue) => {
    const value = Number(rawValue);
    const maxValue = name === "focus" ? 180 : name === "sessionsBeforeLongBreak" ? 8 : 60;
    const minValue = name === "sessionsBeforeLongBreak" ? 2 : 1;
    if (!Number.isInteger(value) || value < minValue || value > maxValue) return;

    const updated = { ...preferences, [name]: value };
    setPreferences(updated);
    if (name === mode && !isActive && remainingSeconds === totalSeconds) {
      const seconds = value * 60;
      setTotalSeconds(seconds);
      setRemainingSeconds(seconds);
    }
  };

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const progressPercent = ((totalSeconds - remainingSeconds) / totalSeconds) * 100;

  return (
    <div className="pomodoro-page" style={{ display: "flex", flexDirection: "column", gap: "24px", maxWidth: "800px", margin: "0 auto" }}>
      {/* Top Header */}
      <div style={{ textAlign: "center" }}>
        <h2 style={{ fontSize: "1.5rem", fontWeight: 700, display: "flex", justifyContent: "center", alignItems: "center", gap: "8px" }}>
          <Timer size={22} aria-hidden="true" />
          Pomodoro Study Timer
        </h2>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
          Boost focus and reduce academic fatigue using structured study and break intervals.
        </p>
      </div>

      {/* Main Timer Card */}
      <div
        className="card pomodoro-main-card"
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
                disabled={isActive}
                aria-pressed={isSelected}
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
            {isActive
              ? `${MODES[mode].label.toUpperCase()} IN PROGRESS`
              : remainingSeconds === 0
                ? "SESSION COMPLETE"
                : remainingSeconds < totalSeconds
                  ? "PAUSED"
                  : "READY WHEN YOU ARE"}
          </div>
          <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)", marginTop: "8px" }}>
            Focus session {completedFocusSessions % preferences.sessionsBeforeLongBreak + 1} of {preferences.sessionsBeforeLongBreak}
          </div>
        </div>

        {/* Progress Bar */}
        <div
          role="progressbar"
          aria-label="Timer progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressPercent)}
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
            className="timer-progress-fill"
            style={{
              height: "100%",
              width: `${progressPercent}%`,
              backgroundColor: mode === "focus" ? "var(--primary)" : "var(--success)",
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
              <span>{remainingSeconds < totalSeconds ? "Resume" : "Start"}</span>
            </button>
          )}
          <button onClick={handleSkip} className="btn btn-secondary" title="Skip to the next phase">
            <span>Skip</span>
          </button>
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

      <div className="card">
        <h3 className="card-title">Timer Durations</h3>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "16px" }}>
          Set each phase in minutes. Focus can be 1-180 minutes, breaks 1-60 minutes, and long breaks every 2-8 focus sessions.
        </p>
        <div className="grid-4">
          {[
            ["focus", "Focus", 180],
            ["shortBreak", "Short break", 60],
            ["longBreak", "Long break", 60],
            ["sessionsBeforeLongBreak", "Focus sessions", 8],
          ].map(([key, label, max]) => (
            <label key={key} style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.82rem", color: "var(--text-secondary)" }}>
              {label}
              <input
                className="input"
                type="number"
                min={key === "sessionsBeforeLongBreak" ? 2 : 1}
                max={max}
                step="1"
                value={preferences[key]}
                disabled={isActive}
                onChange={(event) => updatePreference(key, event.target.value)}
                aria-label={key === "sessionsBeforeLongBreak" ? "Focus sessions before a long break" : `${label} duration in minutes`}
              />
            </label>
          ))}
        </div>
        <p style={{ color: "var(--text-muted)", fontSize: "0.78rem", marginTop: "10px" }}>
          Pause the timer before changing durations. Preferences are saved on this device.
        </p>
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
