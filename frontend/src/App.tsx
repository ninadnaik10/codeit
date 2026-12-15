import { Route, Routes } from "react-router-dom";

import { Layout } from "@/components/Layout";
import { ProtectedRoute } from "@/lib/auth";
import AdminSubmissionsPage from "@/pages/AdminSubmissionsPage";
import DashboardPage from "@/pages/DashboardPage";
import GroupPage from "@/pages/GroupPage";
import IdePage from "@/pages/IdePage";
import LandingPage from "@/pages/LandingPage";
import LoginPage from "@/pages/LoginPage";
import NotFoundPage from "@/pages/NotFoundPage";
import PracticePage from "@/pages/PracticePage";
import SignupPage from "@/pages/SignupPage";
import TestPage from "@/pages/TestPage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/practice" element={<PracticePage />} />
        <Route path="/practice/:problemId" element={<IdePage />} />
        <Route path="/groups/:groupId" element={<GroupPage />} />
        <Route path="/tests/:testId" element={<TestPage />} />
        <Route path="/tests/:testId/problems/:problemId" element={<IdePage />} />
        <Route path="/tests/:testId/submissions" element={<AdminSubmissionsPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
