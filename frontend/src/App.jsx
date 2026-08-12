import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { NotificationProvider } from "./contexts/NotificationContext";
import { FeatureFlagProvider } from "./contexts/FeatureFlagContext";
import AppLayout from "./layouts/AppLayout";
import { PageSkeleton } from "./components/Skeleton";

// Route-level code splitting: each page becomes its own chunk, downloaded
// only when the user navigates there instead of all being bundled into one
// huge initial JS payload. Landing/Login/Signup are the first-paint pages
// for most visitors, so they're kept as regular (non-lazy) imports to avoid
// an extra network round-trip on first load; everything reachable only
// after auth (or the public profile page) is lazy.
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Signup from "./pages/Signup";

const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const ResumeUpload = lazy(() => import("./pages/ResumeUpload"));
const StartInterview = lazy(() => import("./pages/StartInterview"));
const InterviewRoom = lazy(() => import("./pages/InterviewRoom"));
const InterviewHistory = lazy(() => import("./pages/InterviewHistory"));
const AtsScore = lazy(() => import("./pages/AtsScore"));
const Profile = lazy(() => import("./pages/Profile"));
const AccountSettings = lazy(() => import("./pages/AccountSettings"));
const Help = lazy(() => import("./pages/Help"));
const Bookmarks = lazy(() => import("./pages/Bookmarks"));
const AiTools = lazy(() => import("./pages/AiTools"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const OrgDashboard = lazy(() => import("./pages/OrgDashboard"));
const PublicProfile = lazy(() => import("./pages/PublicProfile"));

export default function App() {
  return (
    <BrowserRouter>
      <NotificationProvider>
        <AuthProvider>
          <FeatureFlagProvider>
            <a href="#main-content" className="skip-link">
              Skip to main content
            </a>
            <Suspense fallback={<PageSkeleton />}>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password/:token" element={<ResetPassword />} />
                {/* Public candidate profile — deliberately outside AppLayout/auth */}
                <Route path="/p/:slug" element={<PublicProfile />} />

                <Route element={<AppLayout />}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/resume" element={<ResumeUpload />} />
                  <Route path="/interview/new" element={<StartInterview />} />
                  <Route path="/interview/:id" element={<InterviewRoom />} />
                  <Route path="/interviews" element={<InterviewHistory />} />
                  <Route path="/bookmarks" element={<Bookmarks />} />
                  <Route path="/ats-score" element={<AtsScore />} />
                  <Route path="/ai-tools" element={<AiTools />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/account-settings" element={<AccountSettings />} />
                  <Route path="/help" element={<Help />} />
                  <Route path="/organization" element={<OrgDashboard />} />
                  <Route path="/admin" element={<AdminDashboard />} />
                </Route>
              </Routes>
            </Suspense>
          </FeatureFlagProvider>
        </AuthProvider>
      </NotificationProvider>
    </BrowserRouter>
  );
}
