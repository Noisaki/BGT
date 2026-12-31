import { useEffect } from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { pickLang } from './lib/i18n';
import { AdminModal } from './components/AdminModal';
import { AudioToolbar } from './components/AudioToolbar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { HorrorSystem } from './components/HorrorSystem';
import { LoginGate } from './components/LoginGate';
import { Modals } from './components/Modals';
import { ProtoAssistant } from './components/ProtoAssistant';
import { TopNav } from './components/TopNav';
import { DevPage } from './pages/DevPage';
import { DonatePage } from './pages/DonatePage';
import { EvalPage } from './pages/EvalPage';
import { HomePage } from './pages/HomePage';
import { ProjectsPage } from './pages/ProjectsPage';
import { UpdatesPage } from './pages/UpdatesPage';
import { VoteWishPage } from './pages/VoteWishPage';

function ToastStack() {
  const { toasts, dismissToast, loginGateOpen, siteLang } = useApp();
  if (toasts.length === 0) return null;
  const closeLabel = pickLang(siteLang, {
    th: 'ปิดการแจ้งเตือน',
    en: 'Dismiss notification',
    ja: '通知を閉じる',
    ko: '알림 닫기',
    zh: '关闭通知',
  });
  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 z-[90] flex flex-col gap-2 items-center pointer-events-none px-4 w-full max-w-md ${
        loginGateOpen ? 'bottom-6' : 'top-18'
      }`}
    >
      {toasts.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => dismissToast(t.id)}
          aria-label={closeLabel}
          className="pointer-events-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900/92 dark:bg-white/95 text-white dark:text-slate-900 px-4 py-2.5 text-xs font-semibold shadow-xl backdrop-blur-md text-center cursor-pointer active:scale-[0.98] transition-transform"
        >
          {t.message}
        </button>
      ))}
    </div>
  );
}

function AppShell() {
  const { page, loginGateOpen, isHorrorTriggered } = useApp();

  useEffect(() => {
    const blockImageAction = (e: Event) => {
      if (e.target instanceof HTMLImageElement) {
        e.preventDefault();
      }
    };
    document.addEventListener('dragstart', blockImageAction);
    document.addEventListener('contextmenu', blockImageAction);
    return () => {
      document.removeEventListener('dragstart', blockImageAction);
      document.removeEventListener('contextmenu', blockImageAction);
    };
  }, []);

  const renderPage = () => {
    switch (page) {
      case 'projects': return <ProjectsPage />;
      case 'updates': return <UpdatesPage />;
      case 'vote': return <VoteWishPage />;
      case 'eval': return <EvalPage />;
      case 'donate': return <DonatePage />;
      case 'dev': return <DevPage />;
      case 'home':
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-clip bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 transition-colors">
      {!loginGateOpen && !isHorrorTriggered && (
        <div
          className="bgt-site-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden"
          aria-hidden="true"
        >
          <div className="bgt-ambient-glow absolute inset-0" />
          <div className="bgt-blueprint-grid absolute inset-0" />
          <div className="bgt-blueprint-dots absolute inset-0" />
        </div>
      )}
      <LoginGate />
      {!loginGateOpen && (
        <>
          <TopNav />
          <main
            className={`relative z-10 flex-1 w-full mx-auto px-3 sm:px-6 pt-6 sm:pt-8 pb-24 sm:pb-14 ${
              page === 'home' ? 'max-w-7xl 2xl:max-w-[1840px]' : 'max-w-7xl'
            }`}
          >
            <ErrorBoundary key={page}>{renderPage()}</ErrorBoundary>
          </main>
          <Footer />
        </>
      )}
      <ProtoAssistant />
      <AudioToolbar />
      <Modals />
      <AdminModal />
      <ErrorBoundary>
        <HorrorSystem />
      </ErrorBoundary>
      <ToastStack />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
