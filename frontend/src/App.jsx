import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Navbar } from "./components/layout/Navbar";
import Dashboard from "./pages/Dashboard";
import Tasks from "./pages/Tasks";
import TaskDetail from "./pages/TaskDetail";
import FocusTimer from "./pages/FocusTimer";
import TaskTimerWorkflow from "./pages/TaskTimerWorkflow";
import Journal from "./pages/Journal";
import Insights from "./pages/Insights";
import PatternInsights from "./pages/PatternInsights";
import Settings from "./pages/Settings";

/**
 * Root application component with routing
 */
function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Navbar />
        <main>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/tasks/:taskId" element={<TaskDetail />} />
            <Route path="/tasks/:taskId/workflow" element={<TaskTimerWorkflow />} />
            <Route path="/focus" element={<FocusTimer />} />
            <Route path="/journal" element={<Journal />} />
            <Route path="/insights" element={<Insights />} />
            <Route path="/insights/patterns" element={<PatternInsights />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;