import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../services/api";
import { useApp } from "../context/AppContext";
import {
  Upload,
  FileText,
  Presentation,
  Trash2,
  BookOpen,
  BotMessageSquare,
  CheckCircle,
  Clock
} from "lucide-react";

export default function DocumentsPage() {
  const { showToast } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [documents, setDocuments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState(() => searchParams.get("subject_id") || "");
  const [loading, setLoading] = useState(true);

  // Upload state
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadSubjectId, setUploadSubjectId] = useState(() => searchParams.get("subject_id") || "");
  const [uploadTopicId, setUploadTopicId] = useState(() => searchParams.get("topic_id") || "");
  const [isUploading, setIsUploading] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(() => searchParams.get("upload") === "1");

  const closeUploadModal = () => {
    setShowUploadModal(false);
    setUploadFile(null);
    setSearchParams({});
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [docs, subs] = await Promise.all([
        api.getDocuments(selectedSubjectFilter || null),
        api.getSubjects(),
      ]);
      setDocuments(docs);
      setSubjects(subs);
    } catch (err) {
      showToast(err.message || "Failed to load documents", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    async function fetchData() {
      try {
        const [docs, subs] = await Promise.all([
          api.getDocuments(selectedSubjectFilter || null),
          api.getSubjects(),
        ]);
        if (active) {
          setDocuments(docs);
          setSubjects(subs);
        }
      } catch (err) {
        if (active) {
          showToast(err.message || "Failed to load documents", "error");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchData();
    return () => {
      active = false;
    };
  }, [selectedSubjectFilter, showToast]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!uploadFile) {
      showToast("Please choose a file to upload.", "error");
      return;
    }

    const formData = new FormData();
    formData.append("file", uploadFile);
    if (uploadSubjectId) {
      formData.append("subject_id", uploadSubjectId);
    }
    if (uploadTopicId) {
      formData.append("topic_id", uploadTopicId);
    }

    try {
      setIsUploading(true);
      showToast("Uploading and processing document...", "info");
      await api.uploadDocument(formData);
      showToast("Document indexed and ready for study!", "success");
      setUploadFile(null);
      setUploadSubjectId("");
      setUploadTopicId("");
      closeUploadModal();
      loadData();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setIsUploading(false);
    }
  };


  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete '${name}' and its vector retrieval embeddings?`)) {
      return;
    }
    try {
      await api.deleteDocument(id);
      showToast("Document deleted successfully.", "info");
      loadData();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const formatBytes = (bytes) => {
    if (!bytes || bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  return (
    <div className="documents-page" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Top action bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <h2 style={{ fontSize: "1.3rem", fontWeight: 700 }}>Document Library</h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem" }}>
            Upload study materials (PDF, DOCX, PPTX, TXT).
          </p>
        </div>

        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          {/* Subject Filter */}
          <select
            value={selectedSubjectFilter}
            onChange={(e) => {
              setLoading(true);
              setSelectedSubjectFilter(e.target.value);
            }}
            className="select"
            style={{ width: "200px" }}
          >
            <option value="">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <button onClick={() => setShowUploadModal(true)} className="btn btn-primary">
            <Upload size={16} />
            <span>Upload Document</span>
          </button>
        </div>
      </div>

      {/* Document List */}
      {loading ? (
        <p style={{ color: "var(--text-muted)" }}>Loading documents...</p>
      ) : documents.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "60px 20px" }}>
          <FileText size={48} color="var(--text-muted)" style={{ margin: "0 auto 16px" }} />
          <h3 style={{ fontSize: "1.1rem", fontWeight: 600, marginBottom: "8px" }}>
            No documents uploaded yet
          </h3>
          <p style={{ color: "var(--text-secondary)", maxWidth: "420px", margin: "0 auto 20px", fontSize: "0.9rem" }}>
            Upload your lecture slides, class notes, or handouts to enable AI study questions, summaries, and flashcards.
          </p>
          <button onClick={() => setShowUploadModal(true)} className="btn btn-primary">
            <Upload size={16} />
            <span>Upload First Document</span>
          </button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="card document-card"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "16px 24px",
                flexWrap: "wrap",
                gap: "16px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "16px", minWidth: "260px" }}>
                <div
                  style={{
                    width: "42px",
                    height: "42px",
                    borderRadius: "var(--radius-md)",
                    backgroundColor: "rgba(79, 70, 229, 0.1)",
                    color: "var(--primary)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  {doc.file_type === "pptx" ? <Presentation size={22} /> : <FileText size={22} />}
                </div>
                <div>
                  <h4 style={{ fontSize: "1rem", fontWeight: 600, color: "var(--text-primary)" }}>
                    {doc.original_name}
                  </h4>
                  <div style={{ display: "flex", gap: "12px", alignItems: "center", marginTop: "4px", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    <span>{doc.file_type.toUpperCase()}</span>
                    <span>•</span>
                    <span>{formatBytes(doc.file_size)}</span>
                    <span>•</span>
                    <span>{`${doc.total_pages} ${doc.file_type === "pptx"
                        ? (doc.total_pages === 1 ? "slide" : "slides")
                        : (doc.total_pages === 1 ? "page" : "pages")}`}</span>
                    <span>•</span>
                    <span>{doc.total_chunks} vector chunks</span>
                  </div>
                </div>
              </div>

              {doc.status === "failed" && doc.error_message && (
                <p style={{ width: "100%", color: "var(--danger)", fontSize: "0.78rem" }}>
                  {doc.error_message}
                </p>
              )}

              {/* Status and Subject Tags */}
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                {doc.subject_name ? (
                  <span
                    style={{
                      fontSize: "0.8rem",
                      backgroundColor: "var(--primary-light)",
                      color: "var(--primary-text)",
                      padding: "4px 10px",
                      borderRadius: "var(--radius-full)",
                      fontWeight: 600,
                    }}
                  >
                    {doc.subject_name}
                  </span>
                ) : (
                  <span className="status-pill">Independent material</span>
                )}
                {doc.topic_name && <span className="status-pill">{doc.topic_name}</span>}

                <span
                  style={{
                    fontSize: "0.78rem",
                    padding: "4px 8px",
                    borderRadius: "var(--radius-sm)",
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    backgroundColor:
                      doc.status === "ready"
                        ? "var(--success-light)"
                        : doc.status === "failed"
                        ? "var(--danger-light)"
                        : "var(--warning-light)",
                    color:
                      doc.status === "ready"
                        ? "var(--success-text)"
                        : doc.status === "failed"
                        ? "var(--danger-text)"
                        : "var(--warning-text)",
                  }}
                >
                  {doc.status === "ready" ? <CheckCircle size={12} /> : <Clock size={12} />}
                  {doc.status.toUpperCase()}
                </span>
              </div>

              {/* Action Buttons */}
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Link
                  to={`/documents/${doc.id}`}
                  className="btn btn-secondary btn-sm"
                  title="Read and highlight text"
                >
                  <BookOpen size={14} />
                  <span>Read</span>
                </Link>

                <Link
                  to={`/chat?document_id=${doc.id}`}
                  className="btn btn-secondary btn-sm"
                  title="Ask AI questions about this document"
                >
                  <BotMessageSquare size={14} />
                  <span>Ask AI</span>
                </Link>

                <button
                  onClick={() => handleDelete(doc.id, doc.original_name)}
                  className="btn btn-secondary btn-sm"
                  style={{ color: "var(--danger)" }}
                  title="Delete document and vector index"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="modal-overlay" onClick={() => !isUploading && closeUploadModal()}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: "1.2rem", fontWeight: 700, marginBottom: "8px" }}>
              Add Study Source
            </h3>
            <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "20px" }}>
              Files are processed locally and indexed for grounded AI answers.
            </p>

            <form
              onSubmit={handleUpload}
              style={{ display: "flex", flexDirection: "column", gap: "16px" }}
            >
              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "6px" }}>
                  Select File (PDF, DOCX, PPTX, TXT) *
                </label>
                <input
                  type="file"
                  required
                  accept=".pdf,.docx,.pptx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain"
                  onChange={(e) => setUploadFile(e.target.files[0])}
                  className="input"
                  style={{ cursor: "pointer" }}
                />
                {uploadFile && (
                  <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", marginTop: "6px" }}>
                    {uploadFile.name} · {(uploadFile.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                )}
                <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "4px" }}>
                  Max size: 25MB. Selectable PDF text and PPTX text, including slide titles and tables, are extracted; scanned PDFs, embedded slide images, and diagrams are not processed.
                </p>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "6px" }}>
                  Associate with Subject (Recommended)
                </label>
                <select
                  value={uploadSubjectId}
                  onChange={(e) => {
                    setUploadSubjectId(e.target.value);
                    setUploadTopicId("");
                  }}
                  className="select"
                >
                  <option value="">No subject (General material)</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "6px" }}>
                  Topic (Optional)
                </label>
                <select
                  value={uploadTopicId}
                  onChange={(e) => setUploadTopicId(e.target.value)}
                  className="select"
                  disabled={!uploadSubjectId}
                >
                  <option value="">No topic</option>
                  {subjects
                    .find((subject) => String(subject.id) === uploadSubjectId)
                    ?.topics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.name}
                      </option>
                    ))}
                </select>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "12px" }}>
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={closeUploadModal}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={isUploading} className="btn btn-primary">
                  {isUploading
                    ? "Extracting & Embedding..."
                    : "Upload & Index"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
