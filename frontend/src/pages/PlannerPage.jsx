import { useState, useEffect } from "react";
import { api } from "../services/api";
import { useApp } from "../context/AppContext";
import {
  CalendarCheck,
  Plus,
  Trash2,
  CheckCircle,
  Circle,
  Clock,
  X
} from "lucide-react";

export default function PlannerPage() {
  const { showToast } = useApp();
  const [tasks, setTasks] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [filterTab, setFilterTab] = useState("pending"); // all, pending, completed, overdue
  const [loading, setLoading] = useState(true);

  // New Task Modal
  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("medium");

  const loadData = async () => {
    try {
      const [ts, subs] = await Promise.all([api.getTasks(), api.getSubjects()]);
      setTasks(ts);
      setSubjects(subs);
    } catch {
      showToast("Failed to load tasks", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleTask = async (task) => {
    try {
      const updatedStatus = !task.is_completed;
      await api.updateTask(task.id, { is_completed: updatedStatus });
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, is_completed: updatedStatus } : t))
      );
      showToast(updatedStatus ? "Task marked completed!" : "Task marked pending", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      await api.createTask({
        title: title.trim(),
        description: description.trim() || null,
        subject_id: subjectId ? parseInt(subjectId) : null,
        due_date: dueDate ? new Date(dueDate).toISOString() : null,
        priority: priority,
      });
      showToast("Study task created!", "success");
      setShowModal(false);
      setTitle("");
      setDescription("");
      setSubjectId("");
      setDueDate("");
      setPriority("medium");
      loadData();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteTask = async (id) => {
    try {
      await api.deleteTask(id);
      showToast("Task deleted.", "info");
      setTasks((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  // Filter tasks based on tab
  const now = new Date();
  const filteredTasks = tasks.filter((t) => {
    if (filterTab === "pending") return !t.is_completed;
    if (filterTab === "completed") return t.is_completed;
    if (filterTab === "overdue") {
      return !t.is_completed && t.due_date && new Date(t.due_date) < now;
    }
    return true; // all
  });

  const getPriorityColor = (p) => {
    if (p === "high") return "var(--danger)";
    if (p === "medium") return "var(--warning)";
    return "var(--primary)";
  };

  return (
    <div className="planner-page" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Top Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <h2 style={{ fontSize: "1.3rem", fontWeight: 700 }}>Study Planner & To-Do List</h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem" }}>
            Manage university deadlines, assignments, exam preparation, and reading tasks.
          </p>
        </div>

        <button onClick={() => setShowModal(true)} className="btn btn-primary">
          <Plus size={16} />
          <span>Add Study Task</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="planner-tabs" style={{ display: "flex", gap: "8px", borderBottom: "1px solid var(--border-color)", paddingBottom: "12px" }}>
        {[
          { id: "pending", label: "Pending" },
          { id: "overdue", label: "Overdue" },
          { id: "completed", label: "Completed" },
          { id: "all", label: "All Tasks" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilterTab(tab.id)}
            className={`btn btn-sm ${filterTab === tab.id ? "btn-primary" : "btn-secondary"}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Task List */}
      {loading ? (
        <p style={{ color: "var(--text-muted)" }}>Loading tasks...</p>
      ) : filteredTasks.length === 0 ? (
        <div className="card planner-empty" style={{ textAlign: "center", padding: "60px 20px" }}>
          <CalendarCheck size={48} color="var(--text-muted)" style={{ margin: "0 auto 16px" }} />
          <h3 style={{ fontSize: "1.1rem", fontWeight: 600, marginBottom: "8px" }}>
            No tasks in this view
          </h3>
          <p style={{ color: "var(--text-secondary)", maxWidth: "400px", margin: "0 auto", fontSize: "0.9rem" }}>
            Create tasks to schedule your lecture readings, coursework milestones, and quiz practices.
          </p>
        </div>
      ) : (
        <div className="planner-task-list" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {filteredTasks.map((t) => {
            const isOverdue = !t.is_completed && t.due_date && new Date(t.due_date) < now;

            return (
              <div
                key={t.id}
                className={`card planner-task-card${isOverdue ? " is-overdue" : ""}${t.is_completed ? " is-completed" : ""}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "16px 20px",
                  opacity: t.is_completed ? 0.65 : 1,
                  borderLeft: isOverdue ? "4px solid var(--danger)" : "1px solid var(--border-color)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "14px", flex: 1 }}>
                  <button
                    onClick={() => handleToggleTask(t)}
                    aria-label={t.is_completed ? `Mark ${t.title} as pending` : `Complete ${t.title}`}
                    aria-pressed={t.is_completed}
                    style={{
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      color: t.is_completed ? "var(--success)" : "var(--text-muted)",
                      display: "flex",
                      alignItems: "center",
                    }}
                  >
                    {t.is_completed ? <CheckCircle size={22} /> : <Circle size={22} />}
                  </button>

                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: "0.95rem",
                        fontWeight: 600,
                        textDecoration: t.is_completed ? "line-through" : "none",
                        color: "var(--text-primary)",
                      }}
                    >
                      {t.title}
                    </div>
                    {t.description && (
                      <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", marginTop: "2px" }}>
                        {t.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Metadata & Actions */}
                <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                  {t.subject_name && (
                    <span
                      className={`planner-priority planner-priority--${t.priority}`}
                      style={{
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        backgroundColor: "var(--bg-tag)",
                        color: "var(--text-secondary)",
                        padding: "3px 8px",
                        borderRadius: "var(--radius-sm)",
                      }}
                    >
                      {t.subject_name}
                    </span>
                  )}

                  <span
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      color: getPriorityColor(t.priority),
                    }}
                  >
                    {t.priority}
                  </span>

                  {t.due_date && (
                    <span
                      style={{
                        fontSize: "0.78rem",
                        color: isOverdue ? "var(--danger)" : "var(--text-muted)",
                        fontWeight: isOverdue ? 700 : 400,
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                      }}
                    >
                      <Clock size={13} />
                      {new Date(t.due_date).toLocaleDateString()}
                    </span>
                  )}

                  <button
                    onClick={() => handleDeleteTask(t.id)}
                    style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer" }}
                    title="Delete task"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Task Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 style={{ fontSize: "1.2rem", fontWeight: 700 }}>Add Study Task</h3>
              <button onClick={() => setShowModal(false)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTask} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Read Operating Systems Chapter 3 slides"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Task details or specific sections to focus on..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="textarea"
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                    Subject
                  </label>
                  <select
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    className="select"
                  >
                    <option value="">No subject</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="select"
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "4px" }}>
                  Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="input"
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "10px" }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
