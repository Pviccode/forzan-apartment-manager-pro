import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import Sidebar from './components/layout/Sidebar';
import MobileHeader from './components/layout/MobileHeader';
import Footer from './components/layout/Footer';
// Pages
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import BookingsPage from './pages/BookingsPage';
import CalendarPage from './pages/CalendarPage';
import AnalyticsPage from './pages/AnalyticsPage';
import PaymentsPage from './pages/PaymentsPage';
import SettingsPage from './pages/SettingsPage';
import NotFoundPage from './pages/NotFoundPage';

// ---- Protected route wrapper ----
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="text-ink-muted text-sm">Loading...</div>
      </div>
    )
  };

  if (!isAuthenticated) {
    return <Navigate to='/login' replace />
  }

  return children;
};

// ---- App layout (shown when authenticated) ----
const AppLayout = () => {
  const { logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className='flex min-h-screen bg-bg'>
      <Sidebar
        onLogout={logout}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      {/* ---- Main content ---- */}
      <div className='flex-1 flex flex-col min-h-screen overflow-hidden'>
        <MobileHeader onMenuClick={() => setSidebarOpen(true)} />

        <main className='flex-1 overflow-y-auto'>
          <Routes>
            <Route path='/' element={<DashboardPage />} />
            <Route path='/bookings' element={<BookingsPage />} />
            <Route path='/calendar' element={<CalendarPage />} />
            <Route path='/analytics' element={<AnalyticsPage />} />
            <Route path='/payments' element={<PaymentsPage />} />
            <Route path='/settings' element={<SettingsPage />} />
            <Route path='*' element={<NotFoundPage />} />
          </Routes>
        </main>

        <Footer variant='app' />
      </div>
    </div>
  );
};

// ---- Root ----
const AppRoutes = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="text-ink-muted text-sm">Loading...</div>
      </div>
    )
  };

  return (
    <Routes>
      <Route
        path='/login'
        element={
          isAuthenticated
            ? <Navigate to='/' replace />
            : <LoginPage />
        }
      />
      <Route
        path='/*'
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
};

const App = () => {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
