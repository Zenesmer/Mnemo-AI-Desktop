import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  FolderKanban,
  FileText,
  BotMessageSquare,
  Sparkles,
  Layers,
  GraduationCap,
  Highlighter,
  BarChart3,
  CalendarCheck,
  Timer,
  Settings,
} from "lucide-react";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/subjects", label: "Subjects & Topics", icon: FolderKanban },
  { to: "/documents", label: "Document Library", icon: FileText },
  { to: "/chat", label: "AI Study Assistant", icon: BotMessageSquare },
  { to: "/summaries", label: "AI Summaries", icon: Sparkles },
  { to: "/flashcards", label: "Flashcards", icon: Layers },
  { to: "/quizzes", label: "Quizzes", icon: GraduationCap },
  { to: "/highlights", label: "Highlights & Bookmarks", icon: Highlighter },
  { to: "/progress", label: "Progress Dashboard", icon: BarChart3 },
  { to: "/planner", label: "Study Planner", icon: CalendarCheck },
  { to: "/pomodoro", label: "Pomodoro Timer", icon: Timer },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar({ isOpen, onClose }) {
  return (
    <aside className={`sidebar ${isOpen ? "open" : ""}`}>
      <div className="sidebar-header">
        <img className="brand-icon" src="/mnemo-logo.png" alt="Mnemo AI logo" />
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span className="brand-title">Mnemo AI</span>
            <span className="brand-badge">CSE 299</span>
          </div>
          <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "2px" }}>
            Interactive Study Partner
          </p>
        </div>
      </div>

      <nav className="sidebar-nav">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
              end={item.to === "/dashboard"}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}
