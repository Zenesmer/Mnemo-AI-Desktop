import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import { useApp } from "../context/AppContext";
import { Highlighter, Bookmark, Trash2 } from "lucide-react";

export default function HighlightsPage() {
  const { showToast } = useApp();
  const [activeTab, setActiveTab] = useState("highlights"); // highlights, bookmarks
  const [highlights, setHighlights] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [selectedDocFilter, setSelectedDocFilter] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [hl, bm, docs] = await Promise.all([
          api.getHighlights(selectedDocFilter || null),
          api.getBookmarks(selectedDocFilter || null),
          api.getDocuments(),
        ]);
        setHighlights(hl);
        setBookmarks(bm);
        setDocuments(docs);
      } catch {
        showToast("Failed to load study highlights", "error");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [selectedDocFilter, showToast]);

  const handleDeleteHighlight = async (id) => {
    try {
      await api.deleteHighlight(id);
      showToast("Highlight removed.", "info");
      setHighlights((prev) => prev.filter((h) => h.id !== id));
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteBookmark = async (id) => {
    try {
      await api.deleteBookmark(id);
      showToast("Bookmark removed.", "info");
      setBookmarks((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  return (
    <div className="highlights-page" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Top Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <h2 style={{ fontSize: "1.3rem", fontWeight: 700 }}>Highlights & Bookmarks</h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem" }}>
            Review key quotes, formulas, passages, and bookmarked pages from your course materials.
          </p>
        </div>

        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          {/* Filter by Document */}
          <select
            value={selectedDocFilter}
            onChange={(e) => setSelectedDocFilter(e.target.value)}
            className="select"
            style={{ width: "220px" }}
          >
            <option value="">All Materials</option>
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.original_name}
              </option>
            ))}
          </select>

          {/* Tab buttons */}
          <div style={{ display: "flex", backgroundColor: "var(--bg-tag)", padding: "3px", borderRadius: "var(--radius-sm)" }}>
            <button
              onClick={() => setActiveTab("highlights")}
              className={`btn btn-sm ${activeTab === "highlights" ? "btn-primary" : "btn-secondary"}`}
              style={{ border: "none" }}
            >
              <Highlighter size={14} />
              <span>Highlights ({highlights.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("bookmarks")}
              className={`btn btn-sm ${activeTab === "bookmarks" ? "btn-primary" : "btn-secondary"}`}
              style={{ border: "none" }}
            >
              <Bookmark size={14} />
              <span>Bookmarks ({bookmarks.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Content Grid */}
      {loading ? (
        <p style={{ color: "var(--text-muted)" }}>Loading saved items...</p>
      ) : activeTab === "highlights" ? (
        highlights.length === 0 ? (
          <div className="card" style={{ textAlign: "center", padding: "60px 20px" }}>
            <Highlighter size={48} color="var(--text-muted)" style={{ margin: "0 auto 16px" }} />
            <h3 style={{ fontSize: "1.1rem", fontWeight: 600, marginBottom: "8px" }}>
              No highlights saved yet
            </h3>
            <p style={{ color: "var(--text-secondary)", maxWidth: "400px", margin: "0 auto", fontSize: "0.9rem" }}>
              Open any document in the Document Library and click "Highlight" on any passage to save important quotes here.
            </p>
          </div>
        ) : (
          <div className="grid-2">
            {highlights.map((h) => (
              <div
                key={h.id}
                className="card highlight-card"
                style={{
                  borderLeft: `5px solid ${h.color || "#fef08a"}`,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <div>
                  <p
                    className="saved-highlight-text"
                    style={{ "--highlight-color": h.color || "#fef08a", fontSize: "0.95rem", lineHeight: 1.6, fontWeight: 500, color: "var(--text-primary)", marginBottom: "8px" }}
                  >
                    "{h.selected_text}"
                  </p>
                  {h.note && (
                    <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", fontStyle: "italic" }}>
                      Note: {h.note}
                    </p>
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingTop: "10px",
                    borderTop: "1px solid var(--border-color)",
                    fontSize: "0.78rem",
                    color: "var(--text-muted)",
                  }}
                >
                  <span>
                    📄 {h.document_name} • Page {h.page_number || 1}
                  </span>

                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <Link to={`/documents/${h.document_id}`} style={{ fontWeight: 600 }}>
                      Read in Context →
                    </Link>
                    <button
                      onClick={() => handleDeleteHighlight(h.id)}
                      style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer" }}
                      title="Delete highlight"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : bookmarks.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "60px 20px" }}>
          <Bookmark size={48} color="var(--text-muted)" style={{ margin: "0 auto 16px" }} />
          <h3 style={{ fontSize: "1.1rem", fontWeight: 600, marginBottom: "8px" }}>
            No bookmarks created yet
          </h3>
          <p style={{ color: "var(--text-secondary)", maxWidth: "400px", margin: "0 auto", fontSize: "0.9rem" }}>
            Bookmark key pages in the Document Reader to easily return to important chapters later.
          </p>
        </div>
      ) : (
        <div className="grid-3">
          {bookmarks.map((b) => (
            <div
              key={b.id}
              className="card bookmark-card"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: "12px",
              }}
            >
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "6px" }}>
                  <h4 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--text-primary)" }}>
                    {b.title}
                  </h4>
                  <button
                    onClick={() => handleDeleteBookmark(b.id)}
                    style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer" }}
                    title="Delete bookmark"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                {b.note && (
                  <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "8px" }}>
                    {b.note}
                  </p>
                )}
                <span style={{ fontSize: "0.8rem", color: "var(--primary)", fontWeight: 600 }}>
                  Page {b.page_number}
                </span>
              </div>

              <div
                style={{
                  paddingTop: "10px",
                  borderTop: "1px solid var(--border-color)",
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "0.78rem",
                  color: "var(--text-muted)",
                }}
              >
                <span>{b.document_name}</span>
                <Link to={`/documents/${b.document_id}`} style={{ fontWeight: 600 }}>
                  Open →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
