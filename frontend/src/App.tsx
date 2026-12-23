import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { AuthProvider, useAuth } from './context/AuthContext'
import { CandidateLoginPage } from './pages/CandidateLoginPage'
import { CandidatePortalPage } from './pages/CandidatePortalPage'
import { CandidatesPage } from './pages/CandidatesPage'
import { DashboardPage } from './pages/DashboardPage'
import { JobsPage } from './pages/JobsPage'
import { LoginPage } from './pages/LoginPage'
import { ScreeningsPage } from './pages/ScreeningsPage'
import { SettingsPage } from './pages/SettingsPage'
import { UploadResumesPage } from './pages/UploadResumesPage'

function RequireAuth() {
  const { user, isAuthenticated, isInitializing } = useAuth()
  const location = useLocation()

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Verifying session...
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (user?.role === 'candidate') {
    return <Navigate to="/candidate" replace />
  }

  return <Outlet />
}

function RequireCandidateAuth() {
  const { user, isAuthenticated, isInitializing } = useAuth()
  const location = useLocation()

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Verifying candidate session...
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/candidate/login" state={{ from: location }} replace />
  }

  if (user?.role !== 'candidate') {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/candidate/login" element={<CandidateLoginPage />} />

        <Route element={<RequireCandidateAuth />}>
          <Route path="/candidate" element={<CandidatePortalPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/jobs" element={<JobsPage />} />
            <Route path="/upload" element={<UploadResumesPage />} />
            <Route path="/candidates" element={<CandidatesPage />} />
            <Route path="/screenings" element={<ScreeningsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  )
}

export default App
