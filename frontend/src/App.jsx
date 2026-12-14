import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import Navbar from './components/Navbar.jsx';
import Sidebar from './components/Sidebar.jsx';
import Home from './pages/Home.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import PDFTools from './pages/PDFTools.jsx';
import ImageTools from './pages/ImageTools.jsx';
import ImageConverter from './pages/ImageConverter.jsx';
import ImageEnhancer from './pages/ImageEnhancer.jsx';
import AudioTools from './pages/AudioTools.jsx';
import VideoTools from './pages/VideoTools.jsx';
import MediaTools from './pages/MediaTools.jsx';
import AITools from './pages/AITools.jsx';
import OmniVoice from './pages/OmniVoice.jsx';
import VoiceHistory from './pages/VoiceHistory.jsx';
import VoiceSettingsPage from './pages/VoiceSettings.jsx';
import { getUser } from './lib/auth.js';
import AssistantProvider from './voice/AssistantProvider.jsx';
import VoiceFab from './components/voice/VoiceFab.jsx';
import AssistantPanel from './components/voice/AssistantPanel.jsx';

/* Routes that render the two-column layout (sidebar + content). The dashboard
   is NOT here: it renders its own navbar + sidebar, and nesting it in this
   layout stacked two of each. */
const TOOL_ROUTES = [
  '/pdf-tools',
  '/image-tools',
  '/image-converter',
  '/image-enhancer',
  '/audio-tools',
  '/video-tools',
  '/media-tools',
  '/ai-tools',
  '/omni-voice',
  '/voice-history',
  '/voice-settings'
];

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function RequireAuth({ children }) {
  return getUser() ? children : <Navigate to="/login" replace />;
}

function AppLayout({ children }) {
  const { pathname } = useLocation();
  // The dashboard ships its own navbar + sidebar: the global chrome would stack
  // a second navbar on top of it (both sticky, both top: 0).
  const ownChrome = pathname.startsWith('/dashboard');
  const withSidebar = !ownChrome && TOOL_ROUTES.some((r) => pathname.startsWith(r));
  return (
    <div className="app-shell">
      {!ownChrome && <Navbar />}
      <div className={withSidebar ? 'app-body has-sidebar' : 'app-body'}>
        {withSidebar && <Sidebar />}
        <main className="app-main">{children}</main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AssistantProvider>
      <ScrollToTop />
      <AppLayout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <Dashboard />
              </RequireAuth>
            }
          />
          <Route path="/pdf-tools" element={<PDFTools />} />
          <Route path="/image-tools" element={<ImageTools />} />
          <Route path="/image-converter" element={<ImageConverter />} />
          <Route path="/image-enhancer" element={<ImageEnhancer />} />
          <Route path="/audio-tools" element={<AudioTools />} />
          <Route path="/video-tools" element={<VideoTools />} />
          <Route path="/media-tools" element={<MediaTools />} />
          <Route path="/ai-tools" element={<AITools />} />
          <Route path="/omni-voice" element={<OmniVoice />} />
          <Route path="/voice-history" element={<VoiceHistory />} />
          <Route path="/voice-settings" element={<VoiceSettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppLayout>
      <VoiceFab />
      <AssistantPanel />
    </AssistantProvider>
  );
}
