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
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, accent: "#2B8A5A" },
  { to: "/subjects", label: "Subjects & Topics", icon: FolderKanban, accent: "#228C8A" },
  { to: "/documents", label: "Document Library", icon: FileText, accent: "#3C70B3" },
  { to: "/chat", label: "AI Study Assistant", icon: BotMessageSquare, accent: "#7855B4" },
  { to: "/summaries", label: "AI Summaries", icon: Sparkles, accent: "#B27219" },
  { to: "/flashcards", label: "Flashcards", icon: Layers, accent: "#C24E76" },
  { to: "/quizzes", label: "Quizzes", icon: GraduationCap, accent: "#39845C" },
  { to: "/highlights", label: "Highlights & Bookmarks", icon: Highlighter, accent: "#A87B13" },
  { to: "/progress", label: "Progress Dashboard", icon: BarChart3, accent: "#168A79" },
  { to: "/planner", label: "Study Planner", icon: CalendarCheck, accent: "#3B6FAF" },
  { to: "/pomodoro", label: "Pomodoro Timer", icon: Timer, accent: "#C35B4D" },
  { to: "/settings", label: "Settings", icon: Settings, accent: "#65766D" },
];

export default function Sidebar({ isOpen, onClose }) {
  return (
    <aside className={`sidebar ${isOpen ? "open" : ""}`}>
      <nav className="sidebar-nav" aria-label="Study features">
        <h2 className="sidebar-section-title">Features</h2>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
              style={{ "--nav-accent": item.accent }}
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
