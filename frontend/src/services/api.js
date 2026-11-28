const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

async function requestBlob(endpoint) {
  const token = localStorage.getItem("mnemo_token");
  const response = await fetch(`${API_BASE}${endpoint}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    const responseText = await response.text();
    let detail = responseText || `HTTP ${response.status}`;
    try {
      const errorJson = JSON.parse(responseText);
      detail = errorJson.detail || errorJson.message || responseText;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    throw new Error(detail);
  }
  return response.blob();
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    ...options.headers,
  };
  const token = localStorage.getItem("mnemo_token");
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  // Only set Content-Type to JSON if body is not FormData
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const responseText = await response.text();
    let errorDetail = responseText || `HTTP ${response.status}`;
    try {
      const errorJson = JSON.parse(responseText);
      if (errorJson && typeof errorJson === "object") {
        errorDetail = errorJson.detail || errorJson.message || responseText;
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) {
        throw error;
      }
    }
    throw new Error(errorDetail);
  }

  if (response.status === 204) return null;
  return response.json();
}

export const api = {
  // Authentication
  login: (data) => request("/auth/login", { method: "POST", body: JSON.stringify(data) }),
  register: (data) => request("/auth/register", { method: "POST", body: JSON.stringify(data) }),

  // System Health & AI Model Management
  getHealth: () => request("/health"),
  getDbHealth: () => request("/health/db"),
  getAiHealth: () => request("/health/ai"),
  getModelConfig: () => request("/ai/models"),
  updateModelConfig: (payload) => request("/ai/models", { method: "PUT", body: JSON.stringify(payload) }),
  testActiveModel: () => request("/ai/models/test", { method: "POST" }),

  // Subjects & Topics
  getSubjects: () => request("/subjects"),
  createSubject: (data) => request("/subjects", { method: "POST", body: JSON.stringify(data) }),
  updateSubject: (id, data) => request(`/subjects/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteSubject: (id) => request(`/subjects/${id}`, { method: "DELETE" }),
  createTopic: (subjectId, data) => request(`/subjects/${subjectId}/topics`, { method: "POST", body: JSON.stringify(data) }),
  deleteTopic: (id) => request(`/subjects/topics/${id}`, { method: "DELETE" }),

  // Documents
  getDocuments: (subjectId = null) => request(`/documents${subjectId ? `?subject_id=${subjectId}` : ""}`),
  getDocument: (id) => request(`/documents/${id}`),
  uploadDocument: (formData) => request("/documents/upload", { method: "POST", body: formData }),
  updateDocumentContent: (id, formData) => request(`/documents/${id}/content`, { method: "PUT", body: formData }),
  reindexDocument: (id) => request(`/documents/${id}/reindex`, { method: "POST" }),
  deleteDocument: (id) => request(`/documents/${id}`, { method: "DELETE" }),
  getDocumentChunks: (id) => request(`/documents/${id}/chunks`),


  // RAG Chat & Assistant
  sendMessage: (payload) => request("/chat", { method: "POST", body: JSON.stringify(payload) }),
  getConversations: () => request("/conversations"),
  getMessages: (conversationId) => request(`/conversations/${conversationId}/messages`),
  deleteConversation: (conversationId) => request(`/conversations/${conversationId}`, { method: "DELETE" }),

  // Summaries
  getSummaries: (documentId = null) => request(`/summaries${documentId ? `?document_id=${documentId}` : ""}`),
  generateSummary: (payload) => request("/summaries/generate", { method: "POST", body: JSON.stringify(payload) }),
  deleteSummary: (id) => request(`/summaries/${id}`, { method: "DELETE" }),

  // Flashcards
  getDecks: (subjectId = null) => request(`/flashcards/decks${subjectId ? `?subject_id=${subjectId}` : ""}`),
  getDeckCards: (deckId) => request(`/flashcards/decks/${deckId}/cards`),
  generateFlashcards: (payload) => request("/flashcards/generate", { method: "POST", body: JSON.stringify(payload) }),
  updateCardReview: (cardId, status) => request(`/flashcards/cards/${cardId}/review`, { method: "PUT", body: JSON.stringify({ status }) }),
  deleteDeck: (deckId) => request(`/flashcards/decks/${deckId}`, { method: "DELETE" }),

  // Quizzes
  getQuizzes: (subjectId = null) => request(`/quizzes${subjectId ? `?subject_id=${subjectId}` : ""}`),
  getQuiz: (id) => request(`/quizzes/${id}`),
  generateQuiz: (payload) => request("/quizzes/generate", { method: "POST", body: JSON.stringify(payload) }),
  submitQuizAttempt: (quizId, answers) => request(`/quizzes/${quizId}/attempt`, { method: "POST", body: JSON.stringify({ answers }) }),
  getQuizAttempts: (quizId = null) => request(`/quiz-attempts${quizId ? `?quiz_id=${quizId}` : ""}`),
  deleteQuiz: (id) => request(`/quizzes/${id}`, { method: "DELETE" }),

  // Highlights & Bookmarks
  getHighlights: (documentId = null) => request(`/highlights${documentId ? `?document_id=${documentId}` : ""}`),
  createHighlight: (data) => request("/highlights", { method: "POST", body: JSON.stringify(data) }),
  deleteHighlight: (id) => request(`/highlights/${id}`, { method: "DELETE" }),
  getBookmarks: (documentId = null) => request(`/bookmarks${documentId ? `?document_id=${documentId}` : ""}`),
  createBookmark: (data) => request("/bookmarks", { method: "POST", body: JSON.stringify(data) }),
  deleteBookmark: (id) => request(`/bookmarks/${id}`, { method: "DELETE" }),

  // Study Planner & Tasks
  getTasks: () => request("/tasks"),
  createTask: (data) => request("/tasks", { method: "POST", body: JSON.stringify(data) }),
  updateTask: (id, data) => request(`/tasks/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: "DELETE" }),

  // Pomodoro & Study Sessions
  getStudySessions: () => request("/study-sessions"),
  recordStudySession: (data) => request("/study-sessions", { method: "POST", body: JSON.stringify(data) }),

  // Progress Dashboard
  getProgressSummary: () => request("/progress/summary"),
};
