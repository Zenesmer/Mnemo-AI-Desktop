import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { useApp } from "../context/AppContext";
import { Plus, Trash2, Folder, BookOpen, Layers, X, Tag, Upload } from "lucide-react";

const PRESET_COLORS = ["#648568", "#8CC9F7", "#8DDCC0", "#F3BC64", "#F28BA8", "#A78BFA", "#B9C99A"];

export default function SubjectsPage() {
  const { showToast } = useApp();
  const navigate = useNavigate();
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  // New Subject Modal
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [newSubName, setNewSubName] = useState("");
  const [newSubDesc, setNewSubDesc] = useState("");
  const [newSubColor, setNewSubColor] = useState(PRESET_COLORS[0]);

  // New Topic Modal
  const [selectedSubForTopic, setSelectedSubForTopic] = useState(null);
  const [newTopicName, setNewTopicName] = useState("");
  const [newTopicDesc, setNewTopicDesc] = useState("");

  const loadSubjects = async () => {
    try {
      setLoading(true);
      const data = await api.getSubjects();
      setSubjects(data);
    } catch (err) {
      showToast(err.message || "Failed to load subjects", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubjects();
  }, []);

  const handleCreateSubject = async (e) => {
    e.preventDefault();
    if (!newSubName.trim()) return;

    try {
      await api.createSubject({
        name: newSubName.trim(),
        description: newSubDesc.trim() || null,
        color: newSubColor,
      });
      showToast("Subject created successfully!", "success");
      setShowSubjectModal(false);
      setNewSubName("");
      setNewSubDesc("");
      loadSubjects();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteSubject = async (id, name) => {
    if (!window.confirm(`Delete '${name}'? Documents and study records will be kept in the library without this subject.`)) {
      return;
    }
    try {
      await api.deleteSubject(id);
      showToast("Subject deleted. Documents and study records were preserved.", "info");
      loadSubjects();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleCreateTopic = async (e) => {
    e.preventDefault();
    if (!newTopicName.trim() || !selectedSubForTopic) return;

    try {
      await api.createTopic(selectedSubForTopic.id, {
        name: newTopicName.trim(),
        description: newTopicDesc.trim() || null,
      });
      showToast("Topic added!", "success");
      setSelectedSubForTopic(null);
      setNewTopicName("");
      setNewTopicDesc("");
      loadSubjects();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteTopic = async (topicId) => {
    try {
      await api.deleteTopic(topicId);
      showToast("Topic removed.", "info");
      loadSubjects();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  return (
    <div className="subjects-page" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Header action */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ fontSize: "1.3rem", fontWeight: 700 }}>Course Subjects</h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem" }}>
            Organize your course notes, quizzes, and flashcards by university subject.
          </p>
        </div>
        <button onClick={() => setShowSubjectModal(true)} className="btn btn-primary">
          <Plus size={16} />
          <span>New Subject</span>
        </button>
      </div>

      {/* Grid of Subjects */}
      {loading ? (
        <p style={{ color: "var(--text-muted)" }}>Loading subjects...</p>
      ) : subjects.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "60px 20px" }}>
          <Folder size={48} color="var(--text-muted)" style={{ margin: "0 auto 16px" }} />
          <h3 style={{ fontSize: "1.1rem", fontWeight: 600, marginBottom: "8px" }}>
            No subjects created yet
          </h3>
          <p style={{ color: "var(--text-secondary)", maxWidth: "400px", margin: "0 auto 20px", fontSize: "0.9rem" }}>
            Add your academic subjects (e.g. "Data Structures", "Operating Systems", "Artificial Intelligence") to organize study resources.
          </p>
          <button onClick={() => setShowSubjectModal(true)} className="btn btn-primary">
            <Plus size={16} />
            <span>Create First Subject</span>
          </button>
        </div>
      ) : (
        <div className="grid-3">
          {subjects.map((sub) => (
            <div key={sub.id} className="card subject-card" style={{ "--subject-accent": sub.color || "var(--primary)", display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div
                    style={{
                      width: "14px",
                      height: "14px",
                      borderRadius: "4px",
                      backgroundColor: sub.color || "var(--primary)",
                    }}
                  ></div>
                  <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-primary)" }}>
                    {sub.name}
                  </h3>
                </div>
                <button
                  onClick={() => handleDeleteSubject(sub.id, sub.name)}
                  className="btn btn-secondary btn-sm"
                  style={{ color: "var(--danger)" }}
                  title="Delete subject"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {sub.description && (
                <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", lineHeight: 1.4 }}>
                  {sub.description}
                </p>
              )}

              {/* Topics section */}
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <span style={{ fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted)" }}>
                    Topics ({sub.topics.length})
                  </span>
                  <button
                    onClick={() => setSelectedSubForTopic(sub)}
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: "0.72rem", padding: "2px 8px" }}
                  >
                    + Add Topic
                  </button>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  {sub.topics.length === 0 ? (
                    <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                      No topics added yet.
                    </span>
                  ) : (
                    sub.topics.map((t) => (
                      <span
                        key={t.id}
                        style={{
                          fontSize: "0.78rem",
                          backgroundColor: "var(--bg-tag)",
                          color: "var(--text-secondary)",
                          padding: "3px 8px",
                          borderRadius: "var(--radius-sm)",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        {t.name}
                        <button
                          type="button"
                          onClick={() => navigate(`/documents?subject_id=${sub.id}&topic_id=${t.id}&upload=1`)}
                          aria-label={`Upload material to ${t.name}`}
                          title={`Upload material to ${t.name}`}
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            color: "var(--primary)",
                            display: "flex",
                            alignItems: "center",
                          }}
                        >
                          <Upload size={12} />
                        </button>
                        <button
                          onClick={() => handleDeleteTopic(t.id)}
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            color: "var(--text-muted)",
                            display: "flex",
                            alignItems: "center",
                          }}
                          title="Remove topic"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>

              {/* Footer info */}
              <div
                style={{
                  paddingTop: "12px",
                  borderTop: "1px solid var(--border-color)",
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "0.78rem",
                  color: "var(--text-muted)",
                }}
              >
                <span>{sub.document_count || 0} Materials</span>
                <span>{new Date(sub.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Subject Modal */}
      {showSubjectModal && (
        <div className="modal-overlay" onClick={() => setShowSubjectModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
              <h3 style={{ fontSize: "1.2rem", fontWeight: 700 }}>Create New Subject</h3>
              <button
                onClick={() => setShowSubjectModal(false)}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)" }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateSubject} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "6px" }}>
                  Subject Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CSE 299 Junior Design Project"
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "6px" }}>
                  Description (Optional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Course objectives, instructor details, syllabus..."
                  value={newSubDesc}
                  onChange={(e) => setNewSubDesc(e.target.value)}
                  className="textarea"
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "8px" }}>
                  Color Badge
                </label>
                <div style={{ display: "flex", gap: "10px" }}>
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewSubColor(c)}
                      style={{
                        width: "30px",
                        height: "30px",
                        borderRadius: "50%",
                        backgroundColor: c,
                        border: newSubColor === c ? "3px solid white" : "none",
                        outline: newSubColor === c ? `2px solid ${c}` : "none",
                        cursor: "pointer",
                      }}
                    />
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "12px" }}>
                <button type="button" onClick={() => setShowSubjectModal(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Subject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Topic Modal */}
      {selectedSubForTopic && (
        <div className="modal-overlay" onClick={() => setSelectedSubForTopic(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
              <div>
                <h3 style={{ fontSize: "1.2rem", fontWeight: 700 }}>Add Topic</h3>
                <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                  Subject: <strong>{selectedSubForTopic.name}</strong>
                </p>
              </div>
              <button
                onClick={() => setSelectedSubForTopic(null)}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)" }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateTopic} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "6px" }}>
                  Topic Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Chapter 4: Relational Database Normalization"
                  value={newTopicName}
                  onChange={(e) => setNewTopicName(e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "6px" }}>
                  Description (Optional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Topic focus, key concepts..."
                  value={newTopicDesc}
                  onChange={(e) => setNewTopicDesc(e.target.value)}
                  className="textarea"
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "12px" }}>
                <button type="button" onClick={() => setSelectedSubForTopic(null)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Add Topic
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
