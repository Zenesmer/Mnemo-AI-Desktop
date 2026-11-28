import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { api } from "../services/api";

const AppContext = createContext();

export function AppProvider({ children }) {
  // Theme state
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("mnemo_theme") || "dark";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("mnemo_theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  // Toast notifications
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  // System Health
  const [health, setHealth] = useState({
    backend: "checking",
    db: "checking",
    ai: false,
    aiMessage: "",
  });

  const checkHealth = async () => {
    try {
      await api.getHealth();
      const dbRes = await api.getDbHealth().catch(() => ({ status: "error" }));
      const aiRes = await api.getAiHealth().catch(() => ({
        ai_ready: false,
        gemini_api_configured: false,
      }));

      setHealth({
        backend: "connected",
        db: dbRes.status,
        ai: aiRes.ai_ready ?? aiRes.gemini_api_configured,
        aiMessage: aiRes.message,
      });
    } catch {
      setHealth({
        backend: "disconnected",
        db: "error",
        ai: false,
        aiMessage: "Backend offline",
      });
    }
  };

  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        showToast,
        health,
        checkHealth,
      }}
    >
      {children}
      {/* Toast UI */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
