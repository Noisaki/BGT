import { AppProvider, useApp } from './contexts/AppContext';
import { AdminModal } from './components/AdminModal';
import { AudioToolbar } from './components/AudioToolbar';
import { ChristmasTheme } from './components/ChristmasTheme';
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
import { QuizPage } from './pages/QuizPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { RankPage } from './pages/RankPage';
import { VoteWishPage } from './pages/VoteWishPage';

function ToastStack() {
  const { toasts } = useApp();
  if (toasts.length === 0) return null;
  return (
    <div className="fixed top-18 left-1/2 -translate-x-1/2 z-[90] flex flex-col gap-2 items-center pointer-events-none px-4 w-full max-w-md">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900/92 dark:bg-white/95 text-white dark:text-slate-900 px-4 py-2.5 text-xs font-semibold shadow-xl backdrop-blur-md text-center"
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}

function AppShell() {
  const { page, loginGateOpen } = useApp();

  const renderPage = () => {
    switch (page) {
      case 'projects': return <ProjectsPage />;
      case 'vote': return <VoteWishPage />;
      case 'rank': return <RankPage />;
      case 'eval': return <EvalPage />;
      case 'donate': return <DonatePage />;
      case 'dev': return <DevPage />;
      case 'gacha': return <QuizPage />;
      case 'home':
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 transition-colors">
      <LoginGate />
      {!loginGateOpen && (
        <>
          <TopNav />
          <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-6 sm:pt-8 pb-24 sm:pb-14">
            <ErrorBoundary key={page}>{renderPage()}</ErrorBoundary>
          </main>
          <Footer />
        </>
      )}
      <ChristmasTheme />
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
