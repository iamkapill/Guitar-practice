import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppHeader from "./components/navigation/AppHeader.jsx";
import ChordFinderPage from "./pages/ChordFinderPage.jsx";
import GestureSynthPage from "./pages/GestureSynthPage.jsx";
import LearnPlannerPage from "./pages/LearnPlannerPage.jsx";
import PracticeDashboardPage from "./pages/PracticeDashboardPage.jsx";
import "./styles/app.css";

{
  /**Folders */
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen">
        <AppHeader />
        <Routes>
          <Route path="/" element={<ChordFinderPage />} />
          <Route path="/gesture" element={<GestureSynthPage />} />
          <Route path="/practice" element={<PracticeDashboardPage />} />
          <Route path="/learn" element={<LearnPlannerPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
