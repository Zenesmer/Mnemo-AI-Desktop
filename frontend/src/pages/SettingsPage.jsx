import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useApp } from "../context/AppContext";
import {
  Settings,
  Server,
  Database,
  BotMessageSquare,
  KeyRound,
  RotateCw,
  Sun,
  Moon,
  ExternalLink,
  CheckCircle2,
  AlertCircle
} from "lucide-react";

export default function SettingsPage() {
  const { theme, toggleTheme, showToast } = useApp();
  const [healthData, setHealthData] = useState(null);
  const [dbData, setDbData] = useState(null);
  const [aiData, setAiData] = useState(null);
  const [testing, setTesting] = useState(false);

  const testSystem = async () => {
    try {
      setTesting(true);
      const [h, db, ai] = await Promise.all([
        api.getHealth(),
        api.getDbHealth(),
        api.getAiHealth(),
      ]);
      setHealthData(h);
      setDbData(db);
      setAiData(ai);
      showToast("Diagnostics updated successfully!", "success");
    } catch (err) {
      showToast("Could not reach backend services: " + err.message, "error");
    } finally {
      setTesting(false);
    }
  };

  useEffect(() => {
    testSystem();
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px", maxWidth: "900px" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ fontSize: "1.3rem", fontWeight: 700 }}>System Settings & Diagnostics</h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem" }}>
            Monitor backend server status, database connections, and Google Gemini API readiness.
          </p>
        </div>

        <button onClick={testSystem} disabled={testing} className="btn btn-secondary">
          <RotateCw size={16} />
          <span>{testing ? "Testing..." : "Run Diagnostics"}</span>
        </button>
      </div>

      {/* Diagnostics Cards */}
      <div className="grid-3">
        {/* Backend Server */}
        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
            <Server size={20} color="var(--primary)" />
            <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>FastAPI Server</h3>
          </div>
          <div style={{ fontSize: "0.85rem", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Status:</span>
              <strong style={{ color: healthData ? "var(--success)" : "var(--danger)" }}>
                {healthData ? "ONLINE" : "OFFLINE"}
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Version:</span>
              <span>{healthData?.version || "1.0.0"}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Environment:</span>
              <span>{healthData?.environment || "development"}</span>
            </div>
          </div>
        </div>

        {/* Database */}
        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
            <Database size={20} color="var(--success)" />
            <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>Database Engine</h3>
          </div>
          <div style={{ fontSize: "0.85rem", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Status:</span>
              <strong style={{ color: dbData?.status === "connected" ? "var(--success)" : "var(--danger)" }}>
                {dbData?.status === "connected" ? "CONNECTED" : "DISCONNECTED"}
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Dialect:</span>
              <span>{dbData?.dialect ? dbData.dialect.toUpperCase() : "N/A"}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Mode:</span>
              <span style={{ fontSize: "0.78rem" }}>
                {dbData?.is_fallback ? "SQLite (Local fallback)" : "PostgreSQL"}
              </span>
            </div>
          </div>
        </div>

        {/* AI & Embeddings */}
        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
            <BotMessageSquare size={20} color="var(--warning)" />
            <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>Google Gemini AI</h3>
          </div>
          <div style={{ fontSize: "0.85rem", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>API Key:</span>
              <strong style={{ color: aiData?.gemini_api_configured ? "var(--success)" : "var(--warning)" }}>
                {aiData?.gemini_api_configured ? "CONFIGURED" : "NOT SET"}
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Model:</span>
              <span style={{ fontSize: "0.8rem" }}>{aiData?.gemini_model || "gemini-2.5-flash"}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Embeddings:</span>
              <span style={{ fontSize: "0.8rem" }}>{aiData?.embedding_model || "text-embedding-004"}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Theme Preferences */}
      <div className="card">
        <h3 className="card-title" style={{ marginBottom: "12px" }}>
          Interface Theme
        </h3>
        <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "16px" }}>
          Choose your preferred academic reading appearance. Persists across browser refreshes.
        </p>
        <div style={{ display: "flex", gap: "12px" }}>
          <button
            onClick={() => theme !== "light" && toggleTheme()}
            className={`btn ${theme === "light" ? "btn-primary" : "btn-secondary"}`}
          >
            <Sun size={16} />
            <span>Light Academic Theme</span>
          </button>
          <button
            onClick={() => theme !== "dark" && toggleTheme()}
            className={`btn ${theme === "dark" ? "btn-primary" : "btn-secondary"}`}
          >
            <Moon size={16} />
            <span>Dark Night Theme</span>
          </button>
        </div>
      </div>

      {/* Setup Instructions for Gemini API Key */}
      <div className="card" style={{ borderLeft: "4px solid var(--primary)" }}>
        <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <KeyRound size={18} />
          <span>Configuring Your Google Gemini API Key</span>
        </h3>
        <p style={{ fontSize: "0.88rem", color: "var(--text-secondary)", lineHeight: 1.6, marginTop: "8px" }}>
          To enable live source-grounded answers, AI summaries, and automated quiz generation:
        </p>
        <ol style={{ paddingLeft: "20px", marginTop: "12px", fontSize: "0.85rem", lineHeight: 1.7, color: "var(--text-primary)" }}>
          <li>
            Get a free Gemini API key from{" "}
            <a href="https://aistudio.google.com/" target="_blank" rel="noreferrer" style={{ fontWeight: 600 }}>
              Google AI Studio <ExternalLink size={12} style={{ display: "inline" }} />
            </a>.
          </li>
          <li>
            Open your backend configuration file at <code>backend/.env</code> in VS Code.
          </li>
          <li>
            Set <code>GEMINI_API_KEY=your_actual_api_key_here</code>.
          </li>
          <li>
            Restart the FastAPI server. Click <strong>"Run Diagnostics"</strong> above to confirm.
          </li>
        </ol>
      </div>

      {/* Setup Instructions for PostgreSQL */}
      <div className="card" style={{ borderLeft: "4px solid var(--success)" }}>
        <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Database size={18} />
          <span>PostgreSQL Configuration</span>
        </h3>
        <p style={{ fontSize: "0.88rem", color: "var(--text-secondary)", lineHeight: 1.6, marginTop: "8px" }}>
          Mnemo AI automatically defaults to PostgreSQL (port 5432) and smoothly falls back to SQLite if PostgreSQL password authentication is pending.
        </p>
        <ol style={{ paddingLeft: "20px", marginTop: "12px", fontSize: "0.85rem", lineHeight: 1.7, color: "var(--text-primary)" }}>
          <li>
            Ensure PostgreSQL is running on Windows (service <code>postgresql-x64-18</code>).
          </li>
          <li>
            Set your PostgreSQL password in <code>backend/.env</code>:
            <br />
            <code>DATABASE_URL=postgresql+psycopg://postgres:&lt;password&gt;@localhost:5432/mnemo_ai</code>
          </li>
          <li>
            Restart the backend to automatically migrate all 17 normalized study tables to PostgreSQL.
          </li>
        </ol>
      </div>
    </div>
  );
}

