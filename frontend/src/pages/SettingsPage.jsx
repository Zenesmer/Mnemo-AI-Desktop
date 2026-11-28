import { useState, useEffect } from "react";
import { api } from "../services/api";
import { useApp } from "../context/AppContext";
import {
  Server,
  Database,
  BotMessageSquare,
  RotateCw,
  Sun,
  Moon,
  CheckCircle2,
  AlertCircle,
  Cpu,
  Zap,
  Sparkles,
} from "lucide-react";

export default function SettingsPage() {
  const { theme, toggleTheme, showToast } = useApp();
  const [healthData, setHealthData] = useState(null);
  const [dbData, setDbData] = useState(null);
  const [aiData, setAiData] = useState(null);
  const [modelConfig, setModelConfig] = useState(null);
  const [testing, setTesting] = useState(false);
  const [switchingModel, setSwitchingModel] = useState("");
  const [switchingProvider, setSwitchingProvider] = useState(false);
  const [testingModel, setTestingModel] = useState(false);
  const [modelTestResult, setModelTestResult] = useState(null);
  const [installingModel, setInstallingModel] = useState("");

  const installDesktopModel = async (model) => {
    if (!window.mnemoDesktop) {
      showToast("Model installation is managed from the desktop app.", "info");
      return;
    }
    try {
      setInstallingModel(model);
      await window.mnemoDesktop.installModel(model);
      await testSystem();
      showToast(`${model} is installed.`, "success");
    } catch (error) {
      showToast(error.message || `Could not install ${model}.`, "error");
    } finally {
      setInstallingModel("");
    }
  };

  const testSystem = async (showFeedback = false) => {
    try {
      setTesting(true);
      const [h, db, ai, models] = await Promise.all([
        api.getHealth(),
        api.getDbHealth(),
        api.getAiHealth(),
        api.getModelConfig(),
      ]);
      setHealthData(h);
      setDbData(db);
      setAiData(ai);
      setModelConfig(models);
      if (showFeedback) {
        showToast("Diagnostics updated successfully!", "success");
      }
    } catch (err) {
      showToast("Could not reach backend services: " + err.message, "error");
    } finally {
      setTesting(false);
    }
  };

  useEffect(() => {
    testSystem(false);
  }, []);

  const handleSelectLocalModel = async (modelId) => {
    if (switchingModel || modelConfig?.selected_local_model === modelId) return;
    try {
      setSwitchingModel(modelId);
      setModelTestResult(null);
      const updated = await api.updateModelConfig({
        ai_provider: "ollama",
        ollama_model: modelId,
      });
      setModelConfig(updated);
      const ai = await api.getAiHealth();
      setAiData(ai);
      showToast(`Switched active local model to ${modelId}.`, "success");
    } catch (err) {
      showToast(err.message || `Could not switch to ${modelId}.`, "error");
    } finally {
      setSwitchingModel("");
    }
  };

  const handleSwitchProvider = async (provider) => {
    if (switchingProvider || modelConfig?.ai_provider === provider) return;
    try {
      setSwitchingProvider(true);
      setModelTestResult(null);
      const updated = await api.updateModelConfig({ ai_provider: provider });
      setModelConfig(updated);
      const ai = await api.getAiHealth();
      setAiData(ai);
      showToast(
        `Active AI provider set to ${provider === "ollama" ? "Ollama (Local)" : "Gemini"}.`,
        "success"
      );
    } catch (err) {
      showToast(err.message || `Could not switch provider to ${provider}.`, "error");
    } finally {
      setSwitchingProvider(false);
    }
  };

  const handleTestActiveModel = async () => {
    try {
      setTestingModel(true);
      setModelTestResult(null);
      const result = await api.testActiveModel();
      setModelTestResult(result);
      showToast(
        `${result.model} responded in ${result.latency_ms} ms.`,
        "success"
      );
    } catch (err) {
      setModelTestResult({ ok: false, error: err.message });
      showToast(err.message || "Model test failed.", "error");
    } finally {
      setTestingModel(false);
    }
  };

  const ollamaStatus = modelConfig?.ollama_status || aiData?.ollama;
  const geminiStatus = modelConfig?.gemini_status || aiData?.gemini;
  const embeddingStatus = modelConfig?.embedding_status || aiData?.embedding;
  const localModels = modelConfig?.available_models || [];

  return (
    <div className="settings-page" style={{ display: "flex", flexDirection: "column", gap: "24px", maxWidth: "900px" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ fontSize: "1.3rem", fontWeight: 700 }}>System Settings & Diagnostics</h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem" }}>
            Monitor backend server status, database connections, and AI model management.
          </p>
        </div>

        <button onClick={() => testSystem(true)} disabled={testing} className="btn btn-secondary">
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
                {dbData?.dialect === "sqlite"
                  ? dbData.is_fallback ? "SQLite (Local fallback)" : "SQLite"
                  : "PostgreSQL"}
              </span>
            </div>
          </div>
        </div>

        {/* AI & Embeddings */}
        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
            <BotMessageSquare size={20} color="var(--warning)" />
            <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>AI Study Services</h3>
          </div>
          <div style={{ fontSize: "0.85rem", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Service status:</span>
              <strong style={{ color: aiData?.ai_ready ? "var(--success)" : "var(--warning)" }}>
                {aiData?.ai_ready ? "READY" : "NOT READY"}
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>
                {aiData?.selected_provider === "ollama" ? "Active model:" : "Text and study tools:"}
              </span>
              <span style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                {aiData?.selected_provider === "ollama"
                  ? aiData?.selected_local_model || aiData?.ollama?.model || "qwen3:8b"
                  : aiData?.gemini_api_configured ? aiData?.gemini_model || "Gemini" : "Needs configuration"}
              </span>
            </div>
            {embeddingStatus && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--text-muted)" }}>Local embeddings:</span>
                <span style={{ fontSize: "0.8rem", color: embeddingStatus.model_installed ? "var(--success)" : "var(--warning)" }}>
                  {embeddingStatus.model_installed
                    ? embeddingStatus.model
                    : "Model not installed"}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* AI Model Management */}
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
              <Cpu size={19} color="var(--primary)" />
              <h3 className="card-title" style={{ margin: 0 }}>AI Model Management</h3>
            </div>
            <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", margin: 0 }}>
              Select your local Ollama model or optional cloud provider. Changes persist across restarts.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleTestActiveModel}
            disabled={testingModel || !aiData?.ai_ready}
          >
            <Zap size={14} />
            <span>{testingModel ? "Testing Model..." : "Test Active Model"}</span>
          </button>
        </div>

        {/* Provider & Connection Status */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "12px",
            padding: "12px 14px",
            borderRadius: "var(--radius-sm)",
            backgroundColor: "var(--bg-secondary)",
            border: "1px solid var(--border-color)",
            fontSize: "0.84rem",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ color: "var(--text-muted)", fontSize: "0.78rem" }}>Local AI Provider</span>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <strong>Ollama</strong>
              <span
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: ollamaStatus?.available ? "var(--success)" : "var(--danger)",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                {ollamaStatus?.available ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                {ollamaStatus?.available ? "Running" : "Not reachable"}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ color: "var(--text-muted)", fontSize: "0.78rem" }}>Active Provider & Model</span>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <strong>
                {modelConfig?.ai_provider === "gemini"
                  ? `Gemini (${geminiStatus?.model || "Cloud"})`
                  : `Ollama (${modelConfig?.selected_local_model || "qwen3:8b"})`}
              </strong>
              {geminiStatus?.available && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={switchingProvider}
                  onClick={() =>
                    handleSwitchProvider(
                      modelConfig?.ai_provider === "ollama" ? "gemini" : "ollama"
                    )
                  }
                  style={{ fontSize: "0.74rem", padding: "3px 8px" }}
                >
                  {modelConfig?.ai_provider === "ollama" ? "Switch to Gemini" : "Switch to Ollama"}
                </button>
              )}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ color: "var(--text-muted)", fontSize: "0.78rem" }}>Embeddings Model</span>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <strong>{embeddingStatus?.model || "nomic-embed-text"}</strong>
              <span
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: embeddingStatus?.model_installed ? "var(--success)" : "var(--warning)",
                }}
              >
                {embeddingStatus?.model_installed ? "Installed" : "Not installed"}
              </span>
            </div>
          </div>
        </div>

        {/* Available Local Models */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "14px" }}>
          {localModels.map((model) => {
            const isSelected =
              modelConfig?.ai_provider === "ollama" &&
              modelConfig?.selected_local_model === model.id;
            const isInstalled = Boolean(model.installed);

            return (
              <div
                key={model.id}
                style={{
                  padding: "16px",
                  borderRadius: "var(--radius-sm)",
                  border: isSelected
                    ? "1.5px solid var(--primary)"
                    : "1px solid var(--border-color)",
                  backgroundColor: "var(--bg-primary)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <Sparkles size={15} color={isSelected ? "var(--primary)" : "var(--text-muted)"} />
                      <strong style={{ fontSize: "0.96rem" }}>{model.name}</strong>
                      <code style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>{model.id}</code>
                    </div>

                    <span
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: "999px",
                        backgroundColor: isSelected
                          ? "rgba(79, 70, 229, 0.12)"
                          : isInstalled
                            ? "rgba(16, 185, 129, 0.12)"
                            : "rgba(245, 158, 11, 0.12)",
                        color: isSelected
                          ? "var(--primary)"
                          : isInstalled
                            ? "var(--success)"
                            : "var(--warning)",
                      }}
                    >
                      {isSelected ? "Active" : isInstalled ? "Installed" : "Not Installed"}
                    </span>
                  </div>

                  <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: 0 }}>
                    {model.summary}
                  </p>

                  <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.78rem", color: "var(--text-muted)", display: "flex", flexDirection: "column", gap: "3px" }}>
                    {(model.highlights || []).map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${isSelected ? "btn-primary" : "btn-secondary"}`}
                    disabled={!isInstalled || isSelected || Boolean(switchingModel)}
                    onClick={() => handleSelectLocalModel(model.id)}
                  >
                    {switchingModel === model.id
                      ? "Switching..."
                      : isSelected
                        ? "Selected"
                        : isInstalled
                          ? `Use ${model.name}`
                          : "Unavailable"}
                  </button>

                  {window.mnemoDesktop && !isInstalled && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={Boolean(installingModel)}
                      onClick={() => installDesktopModel(model.id)}
                    >
                      {installingModel === model.id ? `Installing ${model.id}...` : `Install ${model.id}`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {window.mnemoDesktop && !embeddingStatus?.model_installed && (
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ fontSize: "0.82rem", color: "var(--warning)" }}>
              Local embeddings require <code>nomic-embed-text</code>.
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={Boolean(installingModel)}
              onClick={() => installDesktopModel("nomic-embed-text")}
            >
              {installingModel === "nomic-embed-text"
                ? "Installing nomic-embed-text..."
                : "Install nomic-embed-text"}
            </button>
          </div>
        )}

        {modelTestResult && (
          <div
            style={{
              padding: "10px 14px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-color)",
              backgroundColor: "var(--bg-secondary)",
              fontSize: "0.82rem",
              color: modelTestResult.ok ? "var(--success)" : "var(--danger)",
            }}
          >
            {modelTestResult.ok
              ? `Model check passed on ${modelTestResult.model} in ${modelTestResult.latency_ms} ms.`
              : `Model check failed: ${modelTestResult.error}`}
          </div>
        )}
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
    </div>
  );
}
