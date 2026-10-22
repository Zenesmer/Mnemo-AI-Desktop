import { useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { Sun, Moon, Menu } from "lucide-react";

export default function TopBar({ onToggleSidebar }) {
  const { theme, toggleTheme, health } = useApp();

  const navigate = useNavigate();

  function handleLogout() {
    localStorage.removeItem("mnemo_token");
    localStorage.removeItem("mnemo_user");

    navigate("/login", { replace: true });
  }

  return (
    <header className="topbar">
      <div className="topbar-leading">
        <button
          onClick={onToggleSidebar}
          className="btn btn-secondary btn-sm"
          style={{ display: "none" }}
          id="mobile-menu-btn"
          aria-label="Toggle Navigation"
        >
          <Menu size={18} />
        </button>
      </div>
      <h1 className="topbar-title" aria-label="Mnemo AI">
        <img src="/mnemo-logo.png" alt="" className="topbar-logo" />
        <span>Mnemo <span className="topbar-brand-accent">AI</span></span>
      </h1>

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
