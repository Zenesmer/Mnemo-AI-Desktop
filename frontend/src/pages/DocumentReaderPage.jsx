import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../services/api";
import { useApp } from "../context/AppContext";
import {
  ArrowLeft,
  Highlighter,
  Bookmark,
  BotMessageSquare,
  Sparkles,
  Trash2,
  X
} from "lucide-react";

export default function DocumentReaderPage() {
  const { id } = useParams();
  const { showToast } = useApp();
  const [document, setDocument] = useState(null);
  const [chunks, setChunks] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);

  // Highlight modal
  const [selectedChunk, setSelectedChunk] = useState(null);
  const [highlightText, setHighlightText] = useState("");
  const [highlightNote, setHighlightNote] = useState("");
  const [highlightColor, setHighlightColor] = useState("#fef08a");

  // Bookmark modal
  const [showBookmarkModal, setShowBookmarkModal] = useState(false);
  const [bookmarkTitle, setBookmarkTitle] = useState("");
  const [bookmarkPage, setBookmarkPage] = useState(1);
  const [bookmarkNote, setBookmarkNote] = useState("");
  const locationLabel = document?.file_type === "pptx" ? "Slide" : "Page";

  useEffect(() => {
    async function loadDocumentData() {
      try {
        setLoading(true);
        const [docData, chunksData, hlData, bmData] = await Promise.all([
          api.getDocument(id),
          api.getDocumentChunks(id),
          api.getHighlights(id),
          api.getBookmarks(id),
        ]);
        setDocument(docData);
        setChunks(chunksData);
        setHighlights(hlData);
        setBookmarks(bmData);
      } catch (err) {
        showToast(err.message || "Failed to load document", "error");
      } finally {
        setLoading(false);
      }
    }
    loadDocumentData();
  }, [id, showToast]);

  const handleCreateHighlight = async (e) => {
    e.preventDefault();
    if (!highlightText.trim()) return;

    try {
      await api.createHighlight({
        document_id: parseInt(id),
        selected_text: highlightText.trim(),
        page_number: selectedChunk ? selectedChunk.page_number : 1,
        note: highlightNote.trim() || null,
        color: highlightColor,
      });
      showToast("Highlight saved to study notes!", "success");
      setSelectedChunk(null);
      setHighlightText("");
      setHighlightNote("");
      const hl = await api.getHighlights(id);
      setHighlights(hl);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleOpenHighlight = (chunk, event) => {
    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const textContainer = event.currentTarget.closest(".reader-chunk")?.querySelector(".reader-chunk-text");
    const selectedText = selection?.toString().trim();

    if (!selectedText || !range || !textContainer?.contains(range.commonAncestorContainer)) {
      showToast("Select the exact text you want to highlight first.", "info");
      return;
    }

    setSelectedChunk(chunk);
    setHighlightText(selectedText);
  };

  const handleCreateBookmark = async (e) => {
    e.preventDefault();
    if (!bookmarkTitle.trim()) return;

    try {
      await api.createBookmark({
        document_id: parseInt(id),
        title: bookmarkTitle.trim(),
        page_number: parseInt(bookmarkPage) || 1,
        note: bookmarkNote.trim() || null,
      });
      showToast("Bookmark created!", "success");
      setShowBookmarkModal(false);
      setBookmarkTitle("");
      setBookmarkNote("");
      const bm = await api.getBookmarks(id);
      setBookmarks(bm);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteHighlight = async (hlId) => {
    try {
      await api.deleteHighlight(hlId);
      showToast("Highlight removed.", "info");
      setHighlights((prev) => prev.filter((h) => h.id !== hlId));
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteBookmark = async (bmId) => {
    try {
      await api.deleteBookmark(bmId);
      showToast("Bookmark removed.", "info");
      setBookmarks((prev) => prev.filter((b) => b.id !== bmId));
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  if (loading) {
    return <p style={{ color: "var(--text-muted)", padding: "20px" }}>Loading document reader...</p>;
  }

  if (!document) {
    return (
      <div className="card" style={{ textAlign: "center", padding: "40px" }}>
        <p>Document not found.</p>
        <Link to="/documents" className="btn btn-secondary" style={{ marginTop: "16px" }}>
          Back to Library
        </Link>
      </div>
    );
  }

  return (
    <div className="document-reader-page" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Top Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Link to="/documents" className="btn btn-secondary btn-sm">
            <ArrowLeft size={16} />
            <span>Library</span>
          </Link>
          <div>
            <h2 style={{ fontSize: "1.3rem", fontWeight: 700 }}>{document.original_name}</h2>
            <div style={{ display: "flex", gap: "10px", fontSize: "0.8rem", color: "var(--text-muted)" }}>
              {document.subject_name && <span>Subject: <strong>{document.subject_name}</strong></span>}
              <span>•</span>
              <span>{document.total_pages} {locationLabel}{document.total_pages === 1 ? "" : "s"}</span>
              <span>•</span>
              <span>{chunks.length} Extracted Chunks</span>
            </div>
          </div>
        </div>

        {/* Action shortcuts */}
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button onClick={() => setShowBookmarkModal(true)} className="btn btn-secondary btn-sm">
            <Bookmark size={14} />
            <span>Bookmark {locationLabel}</span>
          </button>
          <Link to={`/chat?document_id=${document.id}`} className="btn btn-primary btn-sm">
            <BotMessageSquare size={14} />
            <span>Ask AI About This</span>
          </Link>
          <Link to={`/summaries?document_id=${document.id}`} className="btn btn-secondary btn-sm">
            <Sparkles size={14} />
            <span>Summarize</span>
          </Link>
        </div>
      </div>

      {/* Main Reader View + Highlights Sidebar */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: "24px" }}>
        {/* Document Chunks Content */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {chunks.length === 0 ? (
            <div className="card" style={{ textAlign: "center", padding: "40px" }}>
              <p>No text chunks extracted from this document.</p>
            </div>
          ) : (
            chunks.map((chunk) => (
              <div
                key={chunk.id}
                className="card reader-chunk"
                style={{
                  position: "relative",
                  padding: "20px 24px",
                  lineHeight: 1.7,
                  fontSize: "0.95rem",
                }}
              >
                {/* Chunk header badge */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "12px",
                    paddingBottom: "8px",
                    borderBottom: "1px solid var(--border-color)",
                    fontSize: "0.78rem",
                    color: "var(--text-muted)",
                  }}
                >
                  <span style={{ fontWeight: 600 }}>
                    {`${locationLabel} ${chunk.page_number || 1} • ${chunk.section_title || "General Section"}`}
                  </span>

                  <button
                    type="button"
                    onClick={(event) => handleOpenHighlight(chunk, event)}
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: "0.75rem", padding: "2px 8px" }}
                  >
                    <Highlighter size={12} />
                    <span>Highlight Selection</span>
                  </button>
                </div>

                {/* Chunk Text */}
                <p className="reader-chunk-text" style={{ whiteSpace: "pre-line", color: "var(--text-primary)" }}>
                  {chunk.text_content}
                </p>
                <p className="reader-selection-hint">
                  Select text above, then choose Highlight Selection.
                </p>
              </div>
            ))
          )}
        </div>

        {/* Saved Highlights and Bookmarks Drawer */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Highlights */}
          <div className="card">
            <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Highlighter size={16} />
              <span>Saved Highlights ({highlights.length})</span>
            </h3>

            {highlights.length === 0 ? (
              <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "8px" }}>
                Click "Highlight" on any passage to save key quotes.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "12px" }}>
                {highlights.map((h) => (
                  <div
                    key={h.id}
                    style={{
                      padding: "10px",
                      borderRadius: "var(--radius-sm)",
                      backgroundColor: "var(--bg-card-hover)",
                      borderLeft: `4px solid ${h.color || "#fef08a"}`,
                      fontSize: "0.82rem",
                    }}
                  >
                    <p
                      className="saved-highlight-text"
                      style={{ "--highlight-color": h.color || "#fef08a", fontWeight: 500, marginBottom: "4px" }}
                    >
                      "{h.selected_text}"
                    </p>
                    {h.note && (
                      <p style={{ color: "var(--text-secondary)", fontSize: "0.75rem", fontStyle: "italic" }}>
                        Note: {h.note}
                      </p>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between", marginTop: "6px", color: "var(--text-muted)", fontSize: "0.7rem" }}>
                      <span>{locationLabel} {h.page_number || 1}</span>
                      <button
                        onClick={() => handleDeleteHighlight(h.id)}
                        style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer" }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bookmarks */}
          <div className="card">
            <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Bookmark size={16} />
              <span>Bookmarks ({bookmarks.length})</span>
            </h3>

            {bookmarks.length === 0 ? (
              <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "8px" }}>
                Save bookmarks to quickly jump to key {locationLabel.toLowerCase()}s.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "12px" }}>
                {bookmarks.map((b) => (
                  <div
                    key={b.id}
                    style={{
                      padding: "10px",
                      borderRadius: "var(--radius-sm)",
                      backgroundColor: "var(--bg-card-hover)",
                      fontSize: "0.82rem",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
                      <span>{b.title}</span>
                      <button
                        onClick={() => handleDeleteBookmark(b.id)}
                        style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer" }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    {b.note && (
                      <p style={{ color: "var(--text-secondary)", fontSize: "0.75rem", marginTop: "2px" }}>
                        {b.note}
                      </p>
                    )}
                    <span style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>
                      {locationLabel} {b.page_number}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Highlight Modal */}
      {selectedChunk && (
        <div className="modal-overlay" onClick={() => setSelectedChunk(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 style={{ fontSize: "1.15rem", fontWeight: 700 }}>Save Passage Highlight</h3>
              <button onClick={() => setSelectedChunk(null)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateHighlight} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                  Selected Text
                </label>
                <textarea
                  rows={4}
                  readOnly
                  value={highlightText}
                  className="textarea"
                  aria-label="Selected text to highlight"
                />
                <p style={{ color: "var(--text-muted)", fontSize: "0.78rem", marginTop: "5px" }}>
                  Only this selected text will be saved as your highlight.
                </p>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                  Student Study Note (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Important formula for midterms"
                  value={highlightNote}
                  onChange={(e) => setHighlightNote(e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "6px" }}>
                  Highlight Color
                </label>
                <div style={{ display: "flex", gap: "8px" }}>
                  {["#fef08a", "#bbf7d0", "#bfdbfe", "#fbcfe8"].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setHighlightColor(c)}
                      aria-label={`Select ${c} highlight color`}
                      aria-pressed={highlightColor === c}
                      style={{
                        width: "28px",
                        height: "28px",
                        borderRadius: "50%",
                        backgroundColor: c,
                        border: highlightColor === c ? "2px solid var(--text-primary)" : "1px solid var(--border-color)",
                        cursor: "pointer",
                      }}
                    />
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "10px" }}>
                <button type="button" onClick={() => setSelectedChunk(null)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Highlight
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bookmark Modal */}
      {showBookmarkModal && (
        <div className="modal-overlay" onClick={() => setShowBookmarkModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 style={{ fontSize: "1.15rem", fontWeight: 700 }}>Add {locationLabel} Bookmark</h3>
              <button onClick={() => setShowBookmarkModal(false)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateBookmark} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                  Bookmark Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Chapter 3: Dynamic Programming Section"
                  value={bookmarkTitle}
                  onChange={(e) => setBookmarkTitle(e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                  {locationLabel} Number
                </label>
                <input
                  type="number"
                  min={1}
                  max={document.total_pages || 100}
                  value={bookmarkPage}
                  onChange={(e) => setBookmarkPage(e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                  Note (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Reference notes..."
                  value={bookmarkNote}
                  onChange={(e) => setBookmarkNote(e.target.value)}
                  className="textarea"
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "10px" }}>
                <button type="button" onClick={() => setShowBookmarkModal(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Bookmark
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
