import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./layouts/AppShell";
import ReviewsLayout from "./layouts/ReviewsLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import TradesPage from "./pages/TradesPage";
import EntryGradingPage from "./pages/EntryGradingPage";
import ExecutionPsychologyPage from "./pages/ExecutionPsychologyPage";
import GalleryPage from "./pages/GalleryPage";
import SetupsPage from "./pages/SetupsPage";
import TradeReplayPage from "./pages/TradeReplayPage";
import TradeDetailPage from "./pages/TradeDetailPage";
import AdminPage from "./pages/AdminPage";
import CalendarPage from "./pages/CalendarPage";
import JournalPage from "./pages/JournalPage";
import SettingsPage from "./pages/SettingsPage";
import ReportsPage from "./pages/ReportsPage";
import TaxReportsPage from "./pages/TaxReportsPage";

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/tax-reports" element={<TaxReportsPage />} />
        <Route path="/trades" element={<TradesPage />} />
        <Route path="/gallery" element={<GalleryPage />} />
        <Route path="/setups" element={<SetupsPage />} />
        <Route path="/trade-reviews" element={<ReviewsLayout />}>
          <Route index element={<Navigate to="grade" replace />} />
          <Route path="grade" element={<EntryGradingPage />} />
          <Route path="execution-psychology" element={<ExecutionPsychologyPage />} />
        </Route>
        <Route path="/trades/:id" element={<TradeDetailPage />} />
        <Route path="/trades/:id/replay" element={<TradeReplayPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/journal" element={<JournalPage />} />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminPage />
            </AdminRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default App;
