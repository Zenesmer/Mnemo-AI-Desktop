import { useState, useEffect, useRef } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { api } from "../services/api";
import { useApp } from "../context/AppContext";
import MarkdownContent from "../components/MarkdownContent";
import {
  Send,
  BotMessageSquare,
  User,
  Plus,
  Trash2,
} from "lucide-react";

export default function ChatPage() {
  const [searchParams] = useSearchParams();
  const preselectedDocId = searchParams.get("document_id");

  const { showToast } = useApp();
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputQuery, setInputQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState(null);

  // Filters & Modes
  const [subjects, setSubjects] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedDocumentId, setSelectedDocumentId] = useState(preselectedDocId || "");
  const [studyMode, setStudyMode] = useState("standard"); // standard, simple, step_by_step, examples

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Load initial dropdowns & conversations
  useEffect(() => {
    async function init() {
      try {
        const [subs, docs, convs, aiHealth] = await Promise.all([
          api.getSubjects(),
          api.getDocuments(),
          api.getConversations(),
          api.getAiHealth(),
        ]);
        setSubjects(subs);
        setDocuments(docs);
        setConversations(convs);
        setAiStatus(aiHealth);

        if (convs.length > 0) {
          setActiveConversationId(convs[0].id);
        }
      } catch {
        showToast("Error loading study assistant.", "error");
      }
    }
    init();
  }, [showToast]);

  // Load messages when active conversation changes
  useEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      return;
    }
    async function loadMessages() {
      try {
        const msgs = await api.getMessages(activeConversationId);
        setMessages(msgs);
      } catch {
        showToast("Failed to load conversation history.", "error");
      }
    }
    loadMessages();
  }, [activeConversationId, showToast]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputQuery.trim() || loading) return;

    const userText = inputQuery.trim();
    setInputQuery("");

    // Optimistic user message
    const tempUserMsg = {
      id: Date.now(),
      conversation_id: activeConversationId || 0,
      role: "user",
      content: userText,
      sources: null,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    setLoading(true);

    try {
      const response = await api.sendMessage({
        message: userText,
        conversation_id: activeConversationId || null,
        subject_id: selectedSubjectId ? parseInt(selectedSubjectId) : null,
        document_id: selectedDocumentId ? parseInt(selectedDocumentId) : null,
        mode: studyMode,
      });

      setActiveConversationId(response.conversation_id);
      setMessages((prev) => [...prev, response.message]);

      // Refresh conversations list if new
      if (!activeConversationId) {
        const convs = await api.getConversations();
        setConversations(convs);
      }
    } catch (err) {
      showToast(err.message, "error");
      // Add error message to chat
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          conversation_id: activeConversationId || 0,
          role: "assistant",
          content: `⚠️ Error: ${err.message}`,
          sources: null,
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleNewConversation = () => {
    setActiveConversationId(null);
    setMessages([]);
  };

  const handleDeleteConversation = async (convId, e) => {
    e.stopPropagation();
    try {
      await api.deleteConversation(convId);
      showToast("Chat cleared.", "info");
      const updated = conversations.filter((c) => c.id !== convId);
      setConversations(updated);
      if (activeConversationId === convId) {
        setActiveConversationId(updated.length > 0 ? updated[0].id : null);
      }
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  return (
    <div
      className="chat-layout"
      style={{
        display: "grid",
        gridTemplateColumns: "260px 1fr",
        gap: "24px",
        height: "calc(100vh - 130px)",
      }}
    >
      {/* Sessions Sidebar */}
      <div
        className="card chat-history"
        style={{
          display: "flex",
          flexDirection: "column",
          padding: "16px",
          height: "100%",
          overflow: "hidden",
        }}
      >
        <button
          onClick={handleNewConversation}
          className="btn btn-primary"
          style={{ width: "100%", marginBottom: "16px" }}
        >
          <Plus size={16} />
          <span>New Session</span>
        </button>

        <div style={{ fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted)", marginBottom: "8px" }}>
          Chat History
        </div>

        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "6px" }}>
          {conversations.length === 0 ? (
            <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", textAlign: "center", marginTop: "20px" }}>
              No chat history yet.
            </p>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                onClick={() => setActiveConversationId(c.id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 12px",
                  borderRadius: "var(--radius-sm)",
                  cursor: "pointer",
                  fontSize: "0.85rem",
                  fontWeight: activeConversationId === c.id ? 600 : 400,
                  backgroundColor: activeConversationId === c.id ? "var(--primary-light)" : "transparent",
                  color: activeConversationId === c.id ? "var(--primary)" : "var(--text-primary)",
                }}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {c.title}
                </span>
                <button
                  onClick={(e) => handleDeleteConversation(c.id, e)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--text-muted)",
                    display: "flex",
                    alignItems: "center",
                  }}
                  title="Delete chat"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Interface */}
      <div
        className="card chat-panel"
        style={{
          display: "flex",
          flexDirection: "column",
          padding: 0,
          height: "100%",
          overflow: "hidden",
        }}
      >
        {/* Scope and Mode Controls Header */}
        <div
          className="chat-toolbar"
          style={{
            padding: "12px 20px",
            borderBottom: "1px solid var(--border-color)",
            backgroundColor: "var(--bg-card)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 600 }}>Scope:</span>
            {/* Subject Selector */}
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="select"
              style={{ width: "160px", padding: "6px 10px", fontSize: "0.8rem" }}
            >
              <option value="">All Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            {/* Document Selector */}
            <select
              value={selectedDocumentId}
              onChange={(e) => setSelectedDocumentId(e.target.value)}
              className="select"
              style={{ width: "180px", padding: "6px 10px", fontSize: "0.8rem" }}
            >
              <option value="">All Materials</option>
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.original_name}
                </option>
              ))}
            </select>
          </div>

          {aiStatus && (
            <span
              title={aiStatus.message}
              style={{
                marginLeft: "auto",
                fontSize: "0.72rem",
                fontWeight: 700,
                color: aiStatus.ai_ready ? "var(--success)" : "var(--warning)",
              }}
            >
              {aiStatus.ai_ready
                ? `${aiStatus.selected_provider === "ollama" ? `Ollama (${aiStatus.selected_local_model || aiStatus.ollama?.model || "qwen3:8b"})` : "Gemini"} · Ready`
                : `${aiStatus.selected_provider === "ollama" ? `Ollama (${aiStatus.selected_local_model || "qwen3:8b"})` : "AI"} · Not Ready`}
            </span>
          )}

          {/* Explanation Mode Buttons */}
          <div style={{ display: "flex", gap: "6px" }}>
            {[
              { id: "standard", label: "Standard" },
              { id: "simple", label: "Explain Simply" },
              { id: "step_by_step", label: "Step-by-Step" },
              { id: "examples", label: "With Examples" },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setStudyMode(m.id)}
                className={`btn btn-sm ${studyMode === m.id ? "btn-primary" : "btn-secondary"}`}
                style={{ fontSize: "0.75rem", padding: "4px 8px" }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Messages Scroll Area */}
        <div className="chat-messages" style={{ flex: 1, overflowY: "auto", padding: "24px", display: "flex", flexDirection: "column", gap: "20px" }}>
          {messages.length === 0 ? (
            <div style={{ margin: "auto", textAlign: "center", maxWidth: "460px" }}>
              <div
                style={{
                  width: "56px",
                  height: "56px",
                  borderRadius: "var(--radius-lg)",
                  backgroundColor: "rgba(79, 70, 229, 0.12)",
                  color: "var(--primary)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 16px",
                }}
              >
                <BotMessageSquare size={32} />
              </div>
              <h3 style={{ fontSize: "1.2rem", fontWeight: 700, marginBottom: "8px" }}>
                Ask anything about your study materials
              </h3>
              <p style={{ fontSize: "0.88rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                Mnemo AI uses semantic vector retrieval (RAG) to locate relevant passages from your uploaded documents and grounds its answers in verified evidence.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`chat-message${isUser ? " chat-message--user" : ""}`}
                  style={{
                    display: "flex",
                    gap: "12px",
                    alignItems: "flex-start",
                    flexDirection: isUser ? "row-reverse" : "row",
                  }}
                >
                  <div
                    className="chat-avatar"
                    style={{
                      width: "34px",
                      height: "34px",
                      borderRadius: "50%",
                      backgroundColor: isUser ? "var(--primary)" : "var(--bg-tag)",
                      color: isUser ? "white" : "var(--text-primary)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {isUser ? <User size={18} /> : <BotMessageSquare size={18} />}
                  </div>

                  <div
                    className="chat-message-content"
                    style={{
                      maxWidth: "75%",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      alignItems: isUser ? "flex-end" : "flex-start",
                    }}
                  >
                    <div
                      className={`chat-bubble${isUser ? " chat-bubble--user" : " chat-bubble--assistant"}`}
                      style={{
                        padding: "12px 18px",
                        borderRadius: "var(--radius-md)",
                        backgroundColor: isUser ? "var(--primary)" : "var(--bg-card-hover)",
                        color: isUser ? "white" : "var(--text-primary)",
                        fontSize: "0.92rem",
                        lineHeight: 1.6,
                        whiteSpace: "pre-line",
                        border: isUser ? "none" : "1px solid var(--border-color)",
                      }}
                    >
                      {isUser ? msg.content : <MarkdownContent>{msg.content}</MarkdownContent>}
                    </div>

                    {/* Grounded Source Citations (below assistant responses) */}
                    {!isUser && msg.sources && msg.sources.length > 0 && (
                      <div
                        style={{
                          width: "100%",
                          marginTop: "4px",
                          display: "flex",
                          flexDirection: "column",
                          gap: "8px",
                        }}
                      >
                        <div style={{ fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted)" }}>
                          Verified Source Citations ({msg.sources.length})
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "8px" }}>
                          {msg.sources.map((src, sIdx) => (
                            <div
                              key={sIdx}
                              style={{
                                padding: "8px 12px",
                                borderRadius: "var(--radius-sm)",
                                backgroundColor: "var(--bg-card)",
                                border: "1px solid var(--border-color)",
                                borderLeft: "3px solid var(--primary)",
                                fontSize: "0.8rem",
                              }}
                            >
                              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                                <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                                  📄 {src.document_name}
                                </span>
                                <span style={{ color: "var(--primary)", fontWeight: 600, fontSize: "0.72rem" }}>
                                  {src.source_type === "pptx" ? "Slide" : "Page"} {src.page_number}
                                </span>
                              </div>
                              <p style={{ color: "var(--text-secondary)", fontSize: "0.76rem", fontStyle: "italic" }}>
                                "{src.excerpt}"
                              </p>
                              {src.document_id && (
                                <Link
                                  to={`/documents/${src.document_id}`}
                                  style={{
                                    display: "inline-block",
                                    marginTop: "4px",
                                    fontSize: "0.72rem",
                                    fontWeight: 600,
                                  }}
                                >
                                  Open Source Document →
                                </Link>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {loading && (
            <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
              <div
                style={{
                  width: "34px",
                  height: "34px",
                  borderRadius: "50%",
                  backgroundColor: "var(--bg-tag)",
                  color: "var(--text-primary)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <BotMessageSquare size={18} />
              </div>
              <div style={{ fontSize: "0.88rem", color: "var(--text-muted)", fontStyle: "italic" }}>
                Searching course materials & generating grounded answer...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Chat Input Bar */}
        <form
          className="chat-composer"
          onSubmit={handleSendMessage}
          style={{
            padding: "16px 20px",
            borderTop: "1px solid var(--border-color)",
            backgroundColor: "var(--bg-card)",
            display: "flex",
            gap: "12px",
          }}
        >
          <input
            type="text"
            required
            placeholder="Ask a question grounded in your course materials..."
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            disabled={loading}
            className="input"
            style={{ flex: 1 }}
          />
          <button type="submit" disabled={loading || !inputQuery.trim()} className="btn btn-primary">
            <Send size={16} />
            <span>Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
}
