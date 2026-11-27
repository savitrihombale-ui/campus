import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { NavigationProvider } from './context/NavigationContext';
import { ToastProvider } from './context/ToastContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import SidebarLayout from './components/SidebarLayout';
import { ProtectedRoute, AdminRoute } from './components/ProtectedRoute';

// Pages
import Home from './pages/Home';
import NavigationDashboard from './pages/NavigationDashboard';
import InteractiveMap from './pages/InteractiveMap';
import FindDoctor from './pages/FindDoctor';
import Emergency from './pages/Emergency';
import QRScannerPage from './pages/QRScannerPage';
import MultiFloorNav from './pages/MultiFloorNav';
import WheelchairNav from './pages/WheelchairNav';
import VoiceAssistantPage from './pages/VoiceAssistantPage';
import MultiDestination from './pages/MultiDestination';
import NearbyFacilities from './pages/NearbyFacilities';
import Appointments from './pages/Appointments';
import RouteHistory from './pages/RouteHistory';
import UserProfile from './pages/UserProfile';
import AdminDashboard from './pages/AdminDashboard';
import About from './pages/About';
import Contact from './pages/Contact';
import Auth from './pages/Auth';

// Admin pages
import AdminOverview from './pages/admin/AdminOverview';
import AdminLocations from './pages/admin/AdminLocations';
import AdminRoutes from './pages/admin/AdminRoutes';
import AdminDoctors from './pages/admin/AdminDoctors';
import AdminFacilities from './pages/admin/AdminFacilities';
import AdminMessages from './pages/admin/AdminMessages';

/** Public pages — full Navbar + Footer, no sidebar */
function PublicLayout({ children }) {
  return (
    <>
      <Navbar />
      {children}
      <Footer />
    </>
  );
}

/** App pages — Navbar + Sidebar + content (no Footer inside sidebar) */
function AppLayout({ children }) {
  return (
    <>
      <Navbar />
      <SidebarLayout>
        {children}
      </SidebarLayout>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationProvider>
        <ToastProvider>
          <Router>
            <Routes>
              {/* ── Public pages (no sidebar) ── */}
              <Route path="/"         element={<PublicLayout><Home /></PublicLayout>} />
              <Route path="/login"    element={<PublicLayout><Auth mode="login" /></PublicLayout>} />
              <Route path="/register" element={<PublicLayout><Auth mode="register" /></PublicLayout>} />

              {/* ── App pages (with sidebar) ── */}
              <Route path="/dashboard"   element={<AppLayout><NavigationDashboard /></AppLayout>} />
              <Route path="/map"         element={<AppLayout><InteractiveMap /></AppLayout>} />
              <Route path="/doctors"     element={<AppLayout><FindDoctor /></AppLayout>} />
              <Route path="/emergency"   element={<AppLayout><Emergency /></AppLayout>} />
              <Route path="/wheelchair"  element={<AppLayout><WheelchairNav /></AppLayout>} />
              <Route path="/voice"       element={<AppLayout><VoiceAssistantPage /></AppLayout>} />
              <Route path="/about"       element={<AppLayout><About /></AppLayout>} />
              <Route path="/contact"     element={<AppLayout><Contact /></AppLayout>} />

              {/* ── Protected user pages ── */}
              <Route path="/profile"      element={<AppLayout><ProtectedRoute><UserProfile /></ProtectedRoute></AppLayout>} />

              {/* ── Admin pages ── */}
              <Route path="/admin" element={<AppLayout><AdminRoute><AdminOverview /></AdminRoute></AppLayout>} />
              <Route path="/admin/locations" element={<AppLayout><AdminRoute><AdminLocations /></AdminRoute></AppLayout>} />
              <Route path="/admin/routes" element={<AppLayout><AdminRoute><AdminRoutes /></AdminRoute></AppLayout>} />
              <Route path="/admin/doctors" element={<AppLayout><AdminRoute><AdminDoctors /></AdminRoute></AppLayout>} />
              <Route path="/admin/facilities" element={<AppLayout><AdminRoute><AdminFacilities /></AdminRoute></AppLayout>} />
              <Route path="/admin/messages" element={<AppLayout><AdminRoute><AdminMessages /></AdminRoute></AppLayout>} />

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
