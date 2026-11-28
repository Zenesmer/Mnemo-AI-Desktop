import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AppProvider } from "./context/AppContext";
import ErrorBoundary from "./components/ErrorBoundary";
import AppLayout from "./layouts/AppLayout";

import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RequireAuth from "./auth/RequireAuth";
// Existing application pages
import DashboardPage from "./pages/DashboardPage";
import SubjectsPage from "./pages/SubjectsPage";
import DocumentsPage from "./pages/DocumentsPage";
import DocumentReaderPage from "./pages/DocumentReaderPage";
import ChatPage from "./pages/ChatPage";
import SummariesPage from "./pages/SummariesPage";
import FlashcardsPage from "./pages/FlashcardsPage";
import QuizzesPage from "./pages/QuizzesPage";
import HighlightsPage from "./pages/HighlightsPage";
import ProgressPage from "./pages/ProgressPage";
import PlannerPage from "./pages/PlannerPage";
import PomodoroPage from "./pages/PomodoroPage";
import SettingsPage from "./pages/SettingsPage";

import "./styles/theme.css";

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            {/* New public landing and login pages */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<LoginPage />} />

           
          {/* Existing application and study dashboard */}
          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="subjects" element={<SubjectsPage />} />
              <Route path="documents" element={<DocumentsPage />} />
              <Route path="documents/:id" element={<DocumentReaderPage />} />
              <Route path="chat" element={<ChatPage />} />
              <Route path="summaries" element={<SummariesPage />} />
              <Route path="flashcards" element={<FlashcardsPage />} />
              <Route path="quizzes" element={<QuizzesPage />} />
              <Route path="highlights" element={<HighlightsPage />} />
              <Route path="progress" element={<ProgressPage />} />
              <Route path="planner" element={<PlannerPage />} />
              <Route path="pomodoro" element={<PomodoroPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
          </Route>

          </Routes>
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}