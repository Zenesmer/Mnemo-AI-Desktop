import { useState, useEffect, useRef, useCallback } from "react";
import { api } from "../services/api";
import { useApp } from "../context/AppContext";
import {
  Layers,
  Plus,
  Trash2,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Shuffle,
  CheckCircle,
  HelpCircle,
  X,
} from "lucide-react";

export default function FlashcardsPage() {
  const { showToast } = useApp();
  const [decks, setDecks] = useState([]);
  const [activeDeck, setActiveDeck] = useState(null);
  const [cards, setCards] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deckLoading, setDeckLoading] = useState(false);
  const [updatingCardId, setUpdatingCardId] = useState(null);
  const [isShuffling, setIsShuffling] = useState(false);
  const deckRequestRef = useRef(0);
  const shuffleTimeoutRef = useRef(null);

  // Generate Deck Modal
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [deckTitle, setDeckTitle] = useState("");
  const [selectedDocId, setSelectedDocId] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [cardCount, setCardCount] = useState(8);
  const [documents, setDocuments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [generating, setGenerating] = useState(false);

  const selectDeck = useCallback(async (deck) => {
    const requestId = ++deckRequestRef.current;
    try {
      setActiveDeck(deck);
      setCards([]);
      setDeckLoading(true);
      const deckCards = await api.getDeckCards(deck.id);
      if (requestId !== deckRequestRef.current) return;
      setCards(deckCards);
      setCurrentIndex(0);
      setIsFlipped(false);
    } catch (err) {
      if (requestId === deckRequestRef.current) {
        showToast(err.message, "error");
      }
    } finally {
      if (requestId === deckRequestRef.current) {
        setDeckLoading(false);
      }
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    async function loadInitialData() {
      try {
        const [dks, docs, subs] = await Promise.all([
          api.getDecks(),
          api.getDocuments(),
          api.getSubjects(),
        ]);
        if (!active) return;
        setDecks(dks);
        setDocuments(docs);
        setSubjects(subs);
        if (dks.length > 0) {
          await selectDeck(dks[0]);
        }
      } catch {
        if (active) {
          showToast("Failed to load flashcard decks", "error");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadInitialData();
    return () => {
      active = false;
      deckRequestRef.current += 1;
      clearTimeout(shuffleTimeoutRef.current);
    };
  }, [selectDeck, showToast]);

  const handleNext = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1 < cards.length ? prev + 1 : 0));
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 >= 0 ? prev - 1 : cards.length - 1));
  };

  const handleShuffle = () => {
    const shuffled = [...cards];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
    }
    setCards(shuffled);
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsShuffling(true);
    clearTimeout(shuffleTimeoutRef.current);
    shuffleTimeoutRef.current = setTimeout(() => setIsShuffling(false), 420);
    showToast("Cards shuffled!", "info");
  };

  const handleUpdateStatus = async (status) => {
    if (cards.length === 0) return;
    const currentCard = cards[currentIndex];
    try {
      setUpdatingCardId(currentCard.id);
      await api.updateCardReview(currentCard.id, status);
      setCards((prev) =>
        prev.map((card) =>
          card.id === currentCard.id ? { ...card, review_status: status } : card
        )
      );
      showToast(status === "known" ? "Marked as Known!" : "Marked for Review", "success");
      handleNext();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setUpdatingCardId(null);
    }
  };

  const handleGenerateDeck = async (e) => {
    e.preventDefault();
    if (!deckTitle.trim()) return;

    try {
      setGenerating(true);
      showToast("Creating flashcards from your selected material...", "info");
      const newDeck = await api.generateFlashcards({
        title: deckTitle.trim(),
        document_id: selectedDocId ? parseInt(selectedDocId) : null,
        subject_id: selectedSubjectId ? parseInt(selectedSubjectId) : null,
        count: parseInt(cardCount),
      });

      showToast("Deck generated successfully!", "success");
      setShowGenerateModal(false);
      setDeckTitle("");
      setSelectedDocId("");
      setSelectedSubjectId("");
      
      const dks = await api.getDecks();
      setDecks(dks);
      selectDeck(newDeck);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteDeck = async (deckId) => {
    if (!window.confirm("Are you sure you want to delete this flashcard deck?")) return;
    try {
      await api.deleteDeck(deckId);
      showToast("Deck deleted.", "info");
      const updated = decks.filter((d) => d.id !== deckId);
      setDecks(updated);
      if (activeDeck?.id === deckId) {
        if (updated.length > 0) {
          selectDeck(updated[0]);
        } else {
          setActiveDeck(null);
          setCards([]);
        }
      }
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const currentCard = cards[currentIndex];
  const knownCards = cards.filter((c) => c.review_status === "known").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Top Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <h2 style={{ fontSize: "1.3rem", fontWeight: 700 }}>Study Flashcards</h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem" }}>
            Active recall practice generated directly from your uploaded materials.
          </p>
        </div>

        <button onClick={() => setShowGenerateModal(true)} className="btn btn-primary">
          <Plus size={16} />
          <span>Generate Deck</span>
        </button>
      </div>

      {/* Grid: Deck list on left, Flashcard study session on right */}
      <div className="flashcard-layout" style={{ display: "grid", gridTemplateColumns: "280px 1fr", gap: "24px" }}>
        {/* Decks Sidebar */}
        <div className="card" style={{ padding: "16px", maxHeight: "650px", overflowY: "auto" }}>
          <div style={{ fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted)", marginBottom: "12px" }}>
            Saved Decks ({decks.length})
          </div>

          {decks.length === 0 ? (
            <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", textAlign: "center", padding: "20px" }}>
              No flashcard decks yet. Click "Generate Deck" to create one.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {decks.map((dk) => (
                <div
                  key={dk.id}
                  onClick={() => !updatingCardId && selectDeck(dk)}
                  aria-disabled={Boolean(updatingCardId)}
                  style={{
                    padding: "12px",
                    borderRadius: "var(--radius-sm)",
                    cursor: "pointer",
                    backgroundColor: activeDeck?.id === dk.id ? "var(--primary-light)" : "var(--bg-card-hover)",
                    border: "1px solid var(--border-color)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: "0.88rem",
                        fontWeight: 600,
                        color: activeDeck?.id === dk.id ? "var(--primary)" : "var(--text-primary)",
                      }}
                    >
                      {dk.title}
                    </div>
                    <div style={{ fontSize: "0.74rem", color: "var(--text-muted)", marginTop: "2px" }}>
                      {dk.card_count || 0} cards • {dk.known_count || 0} known
                    </div>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteDeck(dk.id);
                    }}
                    disabled={Boolean(updatingCardId)}
                    style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer" }}
                    title="Delete deck"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Flashcard Study Board */}
        <div className="card flashcard-board" style={{ display: "flex", flexDirection: "column", alignItems: "center", minHeight: "500px" }}>
          {deckLoading || loading ? (
            <p className="flashcard-empty-state" role="status">Loading flashcards...</p>
          ) : !activeDeck || cards.length === 0 ? (
            <div style={{ margin: "auto", textAlign: "center", padding: "40px" }}>
              <Layers size={48} color="var(--text-muted)" style={{ margin: "0 auto 16px" }} />
              <h3 style={{ fontSize: "1.1rem", fontWeight: 600, marginBottom: "8px" }}>
                Select or Generate a Deck to Start Studying
              </h3>
              <p style={{ fontSize: "0.88rem", color: "var(--text-secondary)", marginBottom: "20px" }}>
                Active recall and spaced repetition improve long-term retention of university coursework.
              </p>
              <button onClick={() => setShowGenerateModal(true)} className="btn btn-primary">
                Generate Flashcards
              </button>
            </div>
          ) : (
            <div style={{ width: "100%", maxWidth: "620px", display: "flex", flexDirection: "column", gap: "20px" }}>
              {/* Deck Progress Bar */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", marginBottom: "6px" }}>
                  <span style={{ fontWeight: 600 }}>
                    Card {currentIndex + 1} of {cards.length}
                  </span>
                  <span style={{ color: "var(--success)", fontWeight: 600 }}>
                    {knownCards} of {cards.length} Mastered
                  </span>
                </div>
                <div
                  style={{
                    height: "8px",
                    width: "100%",
                    backgroundColor: "var(--bg-tag)",
                    borderRadius: "var(--radius-full)",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${((currentIndex + 1) / cards.length) * 100}%`,
                      backgroundColor: "var(--primary)",
                      transition: "width 0.3s ease",
                    }}
                  />
                </div>
              </div>

              {/* The Interactive Flip Card */}
              <div
                className={`flashcard-shell${isFlipped ? " is-flipped" : ""}${isShuffling ? " is-shuffling" : ""}`}
                onClick={() => setIsFlipped((prev) => !prev)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setIsFlipped((prev) => !prev);
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={isFlipped ? "Show question" : "Reveal answer"}
                aria-pressed={isFlipped}
              >
                <div className="flashcard-inner">
                  <div className="flashcard-face flashcard-front" aria-hidden={isFlipped}>
                    <div className="flashcard-face-heading">
                      <span>Question / Prompt</span>
                      <span><RotateCw size={13} /> Click to reveal</span>
                    </div>
                    <div className="flashcard-copy">{currentCard.front}</div>
                    <div className="flashcard-face-footer">
                      <span>Card {currentIndex + 1} of {cards.length}</span>
                      <strong className={`review-status review-status--${currentCard.review_status}`}>
                        {currentCard.review_status}
                      </strong>
                    </div>
                  </div>
                  <div className="flashcard-face flashcard-back" aria-hidden={!isFlipped}>
                    <div className="flashcard-face-heading">
                      <span>Answer / Explanation</span>
                      <span><RotateCw size={13} /> Click to return</span>
                    </div>
                    <div className="flashcard-copy">{currentCard.back}</div>
                    <div className="flashcard-face-footer">
                      <span>{currentCard.source_reference ? `Source: ${currentCard.source_reference}` : "Take a moment to recall"}</span>
                      <strong className={`review-status review-status--${currentCard.review_status}`}>
                        {currentCard.review_status}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Study Control Actions */}
              <div className="flashcard-controls" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button onClick={handlePrev} className="btn btn-secondary" disabled={Boolean(updatingCardId)}>
                    <ChevronLeft size={16} />
                    <span>Prev</span>
                  </button>
                  <button onClick={handleShuffle} className={`btn btn-secondary${isShuffling ? " is-shuffling" : ""}`} title="Shuffle Deck" aria-label="Shuffle deck">
                    <Shuffle size={16} />
                  </button>
                  <button onClick={handleNext} className="btn btn-secondary" disabled={Boolean(updatingCardId)}>
                    <span>Next</span>
                    <ChevronRight size={16} />
                  </button>
                </div>

                <div style={{ display: "flex", gap: "10px" }}>
                  <button
                    onClick={() => handleUpdateStatus("review")}
                    className="btn btn-secondary"
                    style={{ color: "var(--warning)" }}
                    disabled={Boolean(updatingCardId)}
                  >
                    <HelpCircle size={16} />
                    <span>Mark for Review</span>
                  </button>
                  <button
                    onClick={() => handleUpdateStatus("known")}
                    className="btn btn-primary"
                    style={{ backgroundColor: "var(--success)" }}
                    disabled={Boolean(updatingCardId)}
                  >
                    <CheckCircle size={16} />
                    <span>Mark Known</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Generate Flashcards Modal */}
      {showGenerateModal && (
        <div className="modal-overlay" onClick={() => !generating && setShowGenerateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 style={{ fontSize: "1.2rem", fontWeight: 700 }}>Generate Flashcard Deck</h3>
              <button
                onClick={() => setShowGenerateModal(false)}
                style={{ background: "none", border: "none", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleGenerateDeck} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                  Deck Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Operating Systems: Process Scheduling Review"
                  value={deckTitle}
                  onChange={(e) => setDeckTitle(e.target.value)}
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

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                  Number of Flashcards (3 - 25)
                </label>
                <input
                  type="number"
                  min={3}
                  max={25}
                  value={cardCount}
                  onChange={(e) => setCardCount(e.target.value)}
                  className="input"
                />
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
                  {generating ? "Creating deck..." : "Generate Deck"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
