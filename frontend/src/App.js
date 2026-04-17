import '@/App.css';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import Layout from '@/components/Layout';
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import WhatsAppConnect from '@/pages/WhatsAppConnect';
import Members from '@/pages/Members';
import Messages from '@/pages/Messages';
import Subscriptions from '@/pages/Subscriptions';
import Moderation from '@/pages/Moderation';
import Analytics from '@/pages/Analytics';
import Leaderboard from '@/pages/Leaderboard';
import Summaries from '@/pages/Summaries';
import AuditLog from '@/pages/AuditLog';
import SettingsPage from '@/pages/Settings';
import PublicInsights from '@/pages/PublicInsights';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-[#0B0F19]">
      <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/public/insights" element={<PublicInsights />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="connect" element={<WhatsAppConnect />} />
            <Route path="members" element={<Members />} />
            <Route path="messages" element={<Messages />} />
            <Route path="subscriptions" element={<Subscriptions />} />
            <Route path="moderation" element={<Moderation />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="leaderboard" element={<Leaderboard />} />
            <Route path="summaries" element={<Summaries />} />
            <Route path="audit" element={<AuditLog />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
