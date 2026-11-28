import { useState, useEffect } from "react";
import { api } from "../services/api";
import { useApp } from "../context/AppContext";
import {
  GraduationCap,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  ArrowRight,
  RotateCcw,
  X,
  Award
} from "lucide-react";

export default function QuizzesPage() {
  const { showToast } = useApp();
  const [quizzes, setQuizzes] = useState([]);
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [userAnswers, setUserAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Past Attempts
  const [attempts, setAttempts] = useState([]);
  const [activeTab, setActiveTab] = useState("quizzes"); // quizzes, attempts

  // Generate Quiz Modal
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [quizTitle, setQuizTitle] = useState("");
  const [selectedDocId, setSelectedDocId] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [questionCount, setQuestionCount] = useState(5);
  const [questionType, setQuestionType] = useState("mcq");
  const [difficulty, setDifficulty] = useState("mixed");
  const [documents, setDocuments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [generating, setGenerating] = useState(false);

  const loadData = async () => {
    try {
      const [qz, docs, subs, atts] = await Promise.all([
        api.getQuizzes(),
        api.getDocuments(),
        api.getSubjects(),
        api.getQuizAttempts(),
      ]);
      setQuizzes(qz);
      setDocuments(docs);
      setSubjects(subs);
      setAttempts(atts);
    } catch {
      showToast("Failed to load quizzes", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleStartQuiz = async (qId) => {
    try {
      const q = await api.getQuiz(qId);
      setActiveQuiz(q);
      setUserAnswers({});
      setQuizResult(null);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleSelectOption = (questionId, option) => {
    setUserAnswers((prev) => ({
      ...prev,
      [questionId]: option,
    }));
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    const answeredCount = Object.keys(userAnswers).length;
    if (answeredCount < activeQuiz.questions.length) {
      if (!window.confirm(`You answered ${answeredCount} of ${activeQuiz.questions.length} questions. Submit anyway?`)) {
        return;
      }
    }

    const payload = Object.entries(userAnswers).map(([qId, ans]) => ({
      question_id: parseInt(qId),
      selected_answer: ans,
    }));

    try {
      setSubmitting(true);
      const result = await api.submitQuizAttempt(activeQuiz.id, payload);
      setQuizResult(result);
      showToast(`Quiz completed! Score: ${result.score}/${result.total_questions} (${result.percentage}%)`, "success");
      // Refresh attempts
      const atts = await api.getQuizAttempts();
      setAttempts(atts);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateQuiz = async (e) => {
    e.preventDefault();
    if (!quizTitle.trim()) return;

    try {
      setGenerating(true);
      showToast("Creating practice questions from your selected material...", "info");
      const newQuiz = await api.generateQuiz({
        title: quizTitle.trim(),
        document_id: selectedDocId ? parseInt(selectedDocId) : null,
        subject_id: selectedSubjectId ? parseInt(selectedSubjectId) : null,
        question_count: parseInt(questionCount),
        question_type: questionType,
        difficulty,
      });

      showToast("Quiz generated successfully!", "success");
      setShowGenerateModal(false);
      setQuizTitle("");
      setSelectedDocId("");
      setSelectedSubjectId("");

      const qz = await api.getQuizzes();
      setQuizzes(qz);
      handleStartQuiz(newQuiz.id);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteQuiz = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm("Delete this practice quiz?")) return;
    try {
      await api.deleteQuiz(id);
      showToast("Quiz deleted.", "info");
      setQuizzes((prev) => prev.filter((q) => q.id !== id));
      if (activeQuiz?.id === id) {
        setActiveQuiz(null);
        setQuizResult(null);
      }
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  return (
    <div className="quiz-page" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <h2 style={{ fontSize: "1.3rem", fontWeight: 700 }}>Practice Quizzes</h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem" }}>
            Multiple-choice and true/false practice exams with verified explanations.
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={() => setActiveTab(activeTab === "quizzes" ? "attempts" : "quizzes")}
            className="btn btn-secondary"
          >
            {activeTab === "quizzes" ? `View Past Attempts (${attempts.length})` : "View Quiz Library"}
          </button>
          <button onClick={() => setShowGenerateModal(true)} className="btn btn-primary">
            <Plus size={16} />
            <span>Generate Quiz</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card quiz-history-card" role="status">
          Loading your quiz library...
        </div>
      ) : activeTab === "attempts" ? (
        /* Past Attempts Log */
        <div className="card quiz-history-card">
          <h3 className="card-title">Attempt History & Scores</h3>
          {attempts.length === 0 ? (
            <p style={{ color: "var(--text-muted)", padding: "20px 0" }}>No past quiz attempts found.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "16px" }}>
              {attempts.map((att) => (
                <div
                  key={att.id}
                  style={{
                    padding: "16px",
                    borderRadius: "var(--radius-sm)",
                    backgroundColor: "var(--bg-card-hover)",
                    border: "1px solid var(--border-color)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                    <div
                      style={{
                        width: "44px",
                        height: "44px",
                        borderRadius: "50%",
                        backgroundColor: att.percentage >= 70 ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)",
                        color: att.percentage >= 70 ? "var(--success)" : "var(--danger)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: 700,
                        fontSize: "0.95rem",
                      }}
                    >
                      {att.percentage}%
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "0.95rem" }}>
                        Scored {att.score} out of {att.total_questions} correct
                      </div>
                      <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        Completed on {new Date(att.completed_at).toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeQuiz ? (
        /* Active Quiz Taking or Result View */
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Back button and Quiz title banner */}
          <div className="card quiz-active-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <button
                onClick={() => {
                  setActiveQuiz(null);
                  setQuizResult(null);
                }}
                className="btn btn-secondary btn-sm"
                style={{ marginBottom: "8px" }}
              >
                ← Back to Quiz List
              </button>
              <h3 style={{ fontSize: "1.2rem", fontWeight: 700 }}>{activeQuiz.title}</h3>
              <p style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                {activeQuiz.questions.length} Practice Questions
              </p>
            </div>

            {quizResult && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "10px 18px",
                  borderRadius: "var(--radius-md)",
                  backgroundColor: quizResult.percentage >= 70 ? "var(--success-light)" : "var(--warning-light)",
                  color: quizResult.percentage >= 70 ? "var(--success-text)" : "var(--warning-text)",
                  fontWeight: 700,
                }}
              >
                <Award size={24} />
                <div>
                  <div style={{ fontSize: "1.2rem" }}>{quizResult.percentage}%</div>
                  <div style={{ fontSize: "0.75rem" }}>{quizResult.score} / {quizResult.total_questions} Correct</div>
                </div>
              </div>
            )}
          </div>

          {/* Questions List */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {(quizResult ? quizResult.answers : activeQuiz.questions).map((q, idx) => {
              const qId = q.question_id || q.id;
              const originalQuestion = activeQuiz?.questions.find((question) => question.id === qId);
              const options = q.options || originalQuestion?.options || ["True", "False"];
              const selectedAnswer = quizResult ? q.selected_answer : userAnswers[qId];

              return (
                <div
                  key={qId}
                  className="card quiz-question-card"
                  style={{
                    borderLeft: quizResult
                      ? q.is_correct
                        ? "4px solid var(--success)"
                        : "4px solid var(--danger)"
                      : "1px solid var(--border-color)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px" }}>
                    <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--text-muted)" }}>
                      QUESTION {idx + 1}
                    </span>

                    {quizResult && (
                      <span
                        style={{
                          fontSize: "0.8rem",
                          fontWeight: 700,
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          color: q.is_correct ? "var(--success)" : "var(--danger)",
                        }}
                      >
                        {q.is_correct ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                        {q.is_correct ? "CORRECT" : "INCORRECT"}
                      </span>
                    )}
                  </div>

                  <h4 style={{ fontSize: "1.05rem", fontWeight: 600, marginBottom: "16px", color: "var(--text-primary)" }}>
                    {q.question_text || originalQuestion?.question_text}
                  </h4>

                  {/* Options */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {options.map((opt, oIdx) => {
                      const isSelected = selectedAnswer === opt;
                      let optionBorder = "1px solid var(--border-color)";
                      let optionBg = "var(--bg-card-hover)";

                      if (quizResult) {
                        if (opt === q.correct_answer) {
                          optionBorder = "2px solid var(--success)";
                          optionBg = "var(--success-light)";
                        } else if (isSelected && !q.is_correct) {
                          optionBorder = "2px solid var(--danger)";
                          optionBg = "var(--danger-light)";
                        }
                      } else if (isSelected) {
                        optionBorder = "2px solid var(--primary)";
                        optionBg = "var(--primary-light)";
                      }

                      return (
                        <label
                          key={oIdx}
                          className={`quiz-option${!quizResult ? " quiz-option--interactive" : ""}${isSelected ? " is-selected" : ""}${quizResult && opt === q.correct_answer ? " is-correct" : ""}${quizResult && isSelected && !q.is_correct ? " is-incorrect" : ""}`}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "12px",
                            padding: "12px 16px",
                            borderRadius: "var(--radius-sm)",
                            border: optionBorder,
                            backgroundColor: optionBg,
                            cursor: quizResult ? "default" : "pointer",
                            transition: "all var(--transition-fast)",
                          }}
                        >
                          <input
                            type="radio"
                            name={`question_${qId}`}
                            value={opt}
                            disabled={!!quizResult}
                            checked={isSelected}
                            onChange={() => handleSelectOption(qId, opt)}
                          />
                          <span style={{ fontSize: "0.92rem", fontWeight: isSelected ? 600 : 400 }}>
                            {opt}
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  {/* Result Explanation */}
                  {quizResult && (
                    <div
                      style={{
                        marginTop: "16px",
                        padding: "12px 16px",
                        borderRadius: "var(--radius-sm)",
                        backgroundColor: "var(--bg-tag)",
                        fontSize: "0.85rem",
                        lineHeight: 1.5,
                      }}
                    >
                      <div style={{ fontWeight: 700, marginBottom: "4px", color: "var(--text-primary)" }}>
                        Explanation & Grounded Evidence:
                      </div>
                      <p style={{ color: "var(--text-secondary)" }}>{q.explanation}</p>
                      {q.source_reference && (
                        <div style={{ marginTop: "6px", fontSize: "0.76rem", color: "var(--text-muted)" }}>
                          Source Reference: <strong>{q.source_reference}</strong>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Submission bar */}
          {!quizResult ? (
            <div className="card quiz-submit-bar" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "0.88rem", color: "var(--text-muted)" }}>
                Answered {Object.keys(userAnswers).length} of {activeQuiz.questions.length} questions
              </span>
              <button
                onClick={handleSubmitQuiz}
                disabled={submitting}
                className="btn btn-primary"
                style={{ padding: "10px 24px" }}
              >
                {submitting ? "Evaluating Score..." : "Submit Quiz"}
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", justifyContent: "center", gap: "12px" }}>
              <button
                onClick={() => handleStartQuiz(activeQuiz.id)}
                className="btn btn-secondary"
              >
                <RotateCcw size={16} />
                <span>Retake Quiz</span>
              </button>
              <button
                onClick={() => {
                  setActiveQuiz(null);
                  setQuizResult(null);
                }}
                className="btn btn-primary"
              >
                <span>Back to Library</span>
                <ArrowRight size={16} />
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Quiz Library Grid */
        <div className="grid-3 quiz-library-grid">
          {quizzes.length === 0 ? (
            <div className="card" style={{ gridColumn: "1 / -1", textAlign: "center", padding: "60px 20px" }}>
              <GraduationCap size={48} color="var(--text-muted)" style={{ margin: "0 auto 16px" }} />
              <h3 style={{ fontSize: "1.1rem", fontWeight: 600, marginBottom: "8px" }}>
                No practice quizzes generated yet
              </h3>
              <p style={{ color: "var(--text-secondary)", maxWidth: "420px", margin: "0 auto 20px", fontSize: "0.9rem" }}>
                Generate test questions from your lecture materials to evaluate your mastery before university exams.
              </p>
              <button onClick={() => setShowGenerateModal(true)} className="btn btn-primary">
                Generate First Quiz
              </button>
            </div>
          ) : (
            quizzes.map((qz) => (
              <div
                key={qz.id}
                onClick={() => handleStartQuiz(qz.id)}
                className="card quiz-library-card"
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
                    event.preventDefault();
                    handleStartQuiz(qz.id);
                  }
                }}
                style={{
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: "16px",
                }}
              >
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px" }}>
                    <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-primary)" }}>
                      {qz.title}
                    </h3>
                    <button
                      onClick={(e) => handleDeleteQuiz(qz.id, e)}
                      style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer" }}
                      title="Delete quiz"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                    {qz.question_count} Practice Questions
                  </p>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingTop: "12px",
                    borderTop: "1px solid var(--border-color)",
                    fontSize: "0.78rem",
                    color: "var(--primary)",
                    fontWeight: 600,
                  }}
                >
                  <span>Start Practice Exam</span>
                  <ArrowRight size={14} />
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Generate Quiz Modal */}
      {showGenerateModal && (
        <div className="modal-overlay" onClick={() => !generating && setShowGenerateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 style={{ fontSize: "1.2rem", fontWeight: 700 }}>Generate Practice Quiz</h3>
              <button
                onClick={() => setShowGenerateModal(false)}
                style={{ background: "none", border: "none", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleGenerateQuiz} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                  Quiz Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Midterm Preparation: Algorithms & Trees"
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                  Source Document (Recommended)
                </label>
                <select
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  className="select"
                >
                  <option value="">-- Or choose by Subject below --</option>
                  {documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.original_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                  Source Subject
                </label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="select"
                >
                  <option value="">-- Choose Subject --</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                    Questions (3 - 20)
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={20}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(e.target.value)}
                    className="input"
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                    Question Type
                  </label>
                  <select
                    value={questionType}
                    onChange={(e) => setQuestionType(e.target.value)}
                    className="select"
                  >
                    <option value="mcq">Multiple Choice</option>
                    <option value="true_false">True / False</option>
                    <option value="mixed">Mixed Types</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                  Difficulty Level
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="select"
                >
                  <option value="mixed">Mixed (Basic, Intermediate & Advanced)</option>
                  <option value="basic">Basic (Definitions & Direct Facts)</option>
                  <option value="intermediate">Intermediate (Concepts & Comparisons)</option>
                  <option value="advanced">Advanced (Application & Analysis)</option>
                </select>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "10px" }}>
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => setShowGenerateModal(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={generating} className="btn btn-primary">
                  {generating ? "Generating Exam Questions..." : "Generate Quiz"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
