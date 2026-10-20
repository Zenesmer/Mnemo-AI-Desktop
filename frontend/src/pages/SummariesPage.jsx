import React, { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { api } from "../services/api";
import { useApp } from "../context/AppContext";
import { Sparkles, FileText, Trash2, BookOpen, Clock, Copy, Check } from "lucide-react";

export default function SummariesPage() {
  const [searchParams] = useSearchParams();
  const preselectedDocId = searchParams.get("document_id");

  const { showToast } = useApp();
  const [documents, setDocuments] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState(preselectedDocId || "");
  const [summaryType, setSummaryType] = useState("detailed");
  const [summaries, setSummaries] = useState([]);
  const [activeSummary, setActiveSummary] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const loadData = async () => {
    try {
      const [docs, sums] = await Promise.all([
        api.getDocuments(),
        api.getSummaries(),
      ]);
      setDocuments(docs);
      setSummaries(sums);
      if (sums.length > 0 && !activeSummary) {
        setActiveSummary(sums[0]);
      }
    } catch (err) {
      showToast("Failed to load summaries", "error");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!selectedDocId) {
      showToast("Please choose a document to summarize.", "error");
      return;
    }

    try {
      setGenerating(true);
      showToast("Creating a summary from your selected material...", "info");
      const result = await api.generateSummary({
        document_id: parseInt(selectedDocId),
        summary_type: summaryType,
      });
      showToast("Summary created!", "success");
      setSummaries((prev) => [result, ...prev]);
      setActiveSummary(result);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteSummary(id);
      showToast("Summary deleted.", "info");
      const updated = summaries.filter((s) => s.id !== id);
      setSummaries(updated);
      if (activeSummary && activeSummary.id === id) {
        setActiveSummary(updated.length > 0 ? updated[0] : null);
      }
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleCopy = () => {
    if (!activeSummary) return;
    navigator.clipboard.writeText(activeSummary.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    showToast("Summary copied to clipboard!", "success");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Header and Generator Form */}
      <div className="card">
        <h2 style={{ fontSize: "1.3rem", fontWeight: 700, marginBottom: "8px" }}>
          AI Document Summarizer
        </h2>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem", marginBottom: "20px" }}>
          Generate structured, high-yield academic summaries from your course materials.
        </p>

        <form
          onSubmit={handleGenerate}
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 200px auto",
            gap: "16px",
            alignItems: "flex-end",
          }}
        >
          <div>
            <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "6px" }}>
              Select Document *
            </label>
            <select
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              required
              className="select"
            >
              <option value="">-- Choose Course Material --</option>
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.original_name} ({d.file_type.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "6px" }}>
              Summary Type
            </label>
            <select
              value={summaryType}
              onChange={(e) => setSummaryType(e.target.value)}
              className="select"
            >
              <option value="short">Short (Executive)</option>
              <option value="detailed">Detailed Analysis</option>
              <option value="key_concepts">Key Concepts & Principles</option>
              <option value="revision_notes">Revision Notes & Formulas</option>
            </select>
          </div>

          <button type="submit" disabled={generating || !selectedDocId} className="btn btn-primary">
            <Sparkles size={16} />
            <span>{generating ? "Summarizing..." : "Generate"}</span>
          </button>
        </form>
      </div>

      {/* Main Content Layout: History on Left, Active Summary on Right */}
      <div style={{ display: "grid", gridTemplateColumns: "280px 1fr", gap: "24px" }}>
        {/* Past Summaries Sidebar */}
        <div className="card" style={{ padding: "16px", maxHeight: "600px", overflowY: "auto" }}>
          <div style={{ fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted)", marginBottom: "12px" }}>
            Saved Summaries ({summaries.length})
          </div>

          {summaries.length === 0 ? (
            <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", textAlign: "center", padding: "20px" }}>
              No summaries generated yet.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {summaries.map((s) => (
                <div
                  key={s.id}
                  onClick={() => setActiveSummary(s)}
                  style={{
                    padding: "10px 12px",
                    borderRadius: "var(--radius-sm)",
                    cursor: "pointer",
                    backgroundColor: activeSummary?.id === s.id ? "var(--primary-light)" : "var(--bg-card-hover)",
                    border: "1px solid var(--border-color)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: "0.85rem",
                        fontWeight: 600,
                        color: activeSummary?.id === s.id ? "var(--primary)" : "var(--text-primary)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {s.title}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "2px" }}>
                      {new Date(s.created_at).toLocaleDateString()}
                    </div>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(s.id);
                    }}
                    style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer", padding: "2px" }}
                    title="Delete summary"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Summary Reader */}
        <div className="card" style={{ minHeight: "400px" }}>
          {!activeSummary ? (
            <div style={{ textAlign: "center", padding: "60px 20px" }}>
              <FileText size={48} color="var(--text-muted)" style={{ margin: "0 auto 16px" }} />
              <p style={{ fontWeight: 600 }}>Select a summary to view or generate a new one</p>
            </div>
          ) : (
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingBottom: "16px",
                  borderBottom: "1px solid var(--border-color)",
                  marginBottom: "20px",
                }}
              >
                <div>
                  <h3 style={{ fontSize: "1.2rem", fontWeight: 700 }}>{activeSummary.title}</h3>
                  <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "4px" }}>
                    Source: <strong>{activeSummary.document_name}</strong> •{" "}
                    {new Date(activeSummary.created_at).toLocaleString()}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  <button onClick={handleCopy} className="btn btn-secondary btn-sm">
                    {copied ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                    <span>{copied ? "Copied" : "Copy"}</span>
                  </button>
                  <Link
                    to={`/documents/${activeSummary.document_id}`}
                    className="btn btn-secondary btn-sm"
                  >
                    <BookOpen size={14} />
                    <span>View Source</span>
                  </Link>
                </div>
              </div>

              {/* Summary Text Content */}
              <div
                style={{
                  fontSize: "0.95rem",
                  lineHeight: 1.8,
                  whiteSpace: "pre-line",
                  color: "var(--text-primary)",
                }}
              >
                {activeSummary.content}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
