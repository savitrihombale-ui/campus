import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider }       from './context/AuthContext';
import { NavigationProvider } from './context/NavigationContext';
import { ToastProvider }      from './context/ToastContext';
import Navbar           from './components/Navbar';
import Footer           from './components/Footer';
import SidebarLayout    from './components/SidebarLayout';
import Chatbot          from './components/Chatbot';
import { ProtectedRoute, AdminRoute } from './components/ProtectedRoute';

// ── User pages (unchanged) ──
import Home               from './pages/Home';
import NavigationDashboard from './pages/NavigationDashboard';
import InteractiveMap     from './pages/InteractiveMap';
import FindDoctor         from './pages/FindDoctor';
import Emergency          from './pages/Emergency';
import WheelchairNav      from './pages/WheelchairNav';
import VoiceAssistantPage from './pages/VoiceAssistantPage';
import UserProfile        from './pages/UserProfile';
import About              from './pages/About';
import Auth               from './pages/Auth';
import ChatbotPage        from './pages/ChatbotPage';
import CrowdReporting     from './pages/CrowdReporting';
import WardEmergencyPage  from './pages/WardEmergencyPage';

// ── 6 Admin pages (new) ──
import AdminHub              from './pages/admin/AdminHub';
import AdminOverviewDash     from './pages/admin/AdminOverviewDash';
import AdminNavMonitor       from './pages/admin/AdminNavMonitor';
import AdminRouteControl     from './pages/admin/AdminRouteControl';
import AdminEmergencyCenter  from './pages/admin/AdminEmergencyCenter';
import AdminElevatorAccess   from './pages/admin/AdminElevatorAccess';
import AdminCrowdMonitor     from './pages/admin/AdminCrowdMonitor';
import AdminWardEmergency    from './pages/admin/AdminWardEmergency';

function PublicLayout({ children }) {
  return (
    <>
      <Navbar />
      {children}
      <Footer />
    </>
  );
}

function AppLayout({ children }) {
  return (
    <>
      <Navbar />
      <SidebarLayout>{children}</SidebarLayout>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationProvider>
        <ToastProvider>
          <Router>
            <Chatbot />
            <Routes>
              {/* ── Public ── */}
              <Route path="/"         element={<PublicLayout><Home /></PublicLayout>} />
              <Route path="/login"    element={<PublicLayout><Auth mode="login" /></PublicLayout>} />
              <Route path="/register" element={<PublicLayout><Auth mode="register" /></PublicLayout>} />

              {/* ── User app pages (sidebar) ── */}
              <Route path="/dashboard"   element={<AppLayout><NavigationDashboard /></AppLayout>} />
              <Route path="/map"         element={<AppLayout><InteractiveMap /></AppLayout>} />
              <Route path="/doctors"     element={<AppLayout><FindDoctor /></AppLayout>} />
              <Route path="/emergency"   element={<AppLayout><Emergency /></AppLayout>} />
              <Route path="/wheelchair"  element={<AppLayout><WheelchairNav /></AppLayout>} />
              <Route path="/voice"       element={<AppLayout><VoiceAssistantPage /></AppLayout>} />
              <Route path="/about"       element={<AppLayout><About /></AppLayout>} />
              <Route path="/chatbot"     element={<AppLayout><ChatbotPage /></AppLayout>} />
              <Route path="/profile"     element={<AppLayout><ProtectedRoute><UserProfile /></ProtectedRoute></AppLayout>} />
              <Route path="/crowd-reporting" element={<AppLayout><ProtectedRoute><CrowdReporting /></ProtectedRoute></AppLayout>} />
              <Route path="/ward-emergency" element={<AppLayout><WardEmergencyPage /></AppLayout>} />

              {/* ── 6 Admin pages ── */}
              <Route path="/admin"               element={<AppLayout><AdminRoute><AdminHub /></AdminRoute></AppLayout>} />
              <Route path="/admin/overview"      element={<AppLayout><AdminRoute><AdminOverviewDash /></AdminRoute></AppLayout>} />
              <Route path="/admin/nav-monitor"   element={<AppLayout><AdminRoute><AdminNavMonitor /></AdminRoute></AppLayout>} />
              <Route path="/admin/route-control" element={<AppLayout><AdminRoute><AdminRouteControl /></AdminRoute></AppLayout>} />
              <Route path="/admin/emergency"     element={<AppLayout><AdminRoute><AdminEmergencyCenter /></AdminRoute></AppLayout>} />
              <Route path="/admin/elevators"     element={<AppLayout><AdminRoute><AdminElevatorAccess /></AdminRoute></AppLayout>} />
              <Route path="/admin/crowd"         element={<AppLayout><AdminRoute><AdminCrowdMonitor /></AdminRoute></AppLayout>} />
              <Route path="/admin/ward-emergency" element={<AppLayout><AdminRoute><AdminWardEmergency /></AdminRoute></AppLayout>} />

              {/* ── 404 ── */}
              <Route path="*" element={
                <PublicLayout>
                  <div style={{ textAlign: 'center', padding: '100px 20px', minHeight: '60vh' }}>
                    <h1 style={{ fontSize: '4rem', color: 'var(--medical-blue)' }}>404</h1>
                    <p>Page not found. <a href="/">Go home</a></p>
                  </div>
                </PublicLayout>
              } />
            </Routes>
          </Router>
        </ToastProvider>
      </NavigationProvider>
    </AuthProvider>
  );
}
