import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { Sun, Moon, Menu, CheckCircle2, AlertCircle } from "lucide-react";

const TITLE_MAP = {
  "/": "Overview Dashboard",
  "/subjects": "Subjects & Topics",
  "/documents": "Document Library",
  "/chat": "AI Study Assistant",
  "/summaries": "AI Document Summaries",
  "/flashcards": "Study Flashcards",
  "/quizzes": "Practice Quizzes",
  "/highlights": "Highlights & Bookmarks",
  "/progress": "Learning Progress & Analytics",
  "/planner": "Study Planner & Tasks",
  "/pomodoro": "Pomodoro Focus Timer",
  "/settings": "System & AI Settings",
};

export default function TopBar({ onToggleSidebar }) {
  const location = useLocation();
  const { theme, toggleTheme, health } = useApp();

  const navigate = useNavigate();

function handleLogout() {
  localStorage.removeItem("mnemo_token");
  localStorage.removeItem("mnemo_user");

  navigate("/login", { replace: true });
}
  let pageTitle = TITLE_MAP[location.pathname] || "Mnemo AI";
  if (location.pathname.startsWith("/documents/")) {
    pageTitle = "Document Reader";
  }

  return (
    <header className="topbar">
      <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
        <button
          onClick={onToggleSidebar}
          className="btn btn-secondary btn-sm"
          style={{ display: "none" }}
          id="mobile-menu-btn"
          aria-label="Toggle Navigation"
        >
          <Menu size={18} />
        </button>
        <h1 className="topbar-title">{pageTitle}</h1>
      </div>


      <div className="topbar-actions">
        {/* Backend & AI Status */}
        <div
          className={`status-pill ${
            health.backend === "connected" ? "online" : "offline"
          }`}
          title={health.aiMessage || "System status"}
        >
          <span className="status-dot"></span>
          <span>
            {health.backend === "connected"
              ? health.ai
                ? "Backend & AI Ready"
                : "Backend Online (No API Key)"
              : "Backend Offline"}
          </span>
        </div>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          className="btn btn-secondary"
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          aria-label="Toggle Theme"
          style={{ padding: "8px 12px" }}
        >
          {theme === "dark" ? (
            <>
              <Sun size={16} />
              <span style={{ fontSize: "0.8rem" }}>Light</span>
            </>
          ) : (
            <>
              <Moon size={16} />
              <span style={{ fontSize: "0.8rem" }}>Dark</span>
            </>
          )}
        </button>

        {/* Log Out */}
        <button
          type="button"
          onClick={handleLogout}
          className="btn btn-secondary"
        >
          Log out
        </button>
      </div>
    </header>
  );
}

