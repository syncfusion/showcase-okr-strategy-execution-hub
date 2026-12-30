import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { ToastComponent } from '@syncfusion/ej2-react-notifications';
import { MessageCircleQuestion, Moon, RotateCcw, Sun, Target } from 'lucide-react';
import { ErrorBoundary } from '../components/ErrorBoundary.tsx';
import { AssistantDrawer } from '../assistant/AssistantDrawer.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { LoadingState } from '../components/LoadingState.tsx';
import { isoLabel } from '../domain/format.ts';
import { quarterInfo } from '../domain/scoring.ts';
import { AppShell } from '../shell/AppShell.tsx';
import { href } from './basePath.ts';
import { PAGES } from './nav.ts';
import { KEPT_WHERE, NotifyContext, store, useScope, useSession } from './session.tsx';
import { useTheme } from './theme.tsx';

const OverviewPage = lazy(() => import('../pages/overview/OverviewPage.tsx'));
const ObjectivesPage = lazy(() => import('../pages/objectives/ObjectivesPage.tsx'));
const InitiativesPage = lazy(() => import('../pages/initiatives/InitiativesPage.tsx'));
const RoadmapPage = lazy(() => import('../pages/roadmap/RoadmapPage.tsx'));
const ReviewsPage = lazy(() => import('../pages/reviews/ReviewsPage.tsx'));
const HealthzPage = lazy(() => import('../pages/HealthzPage.tsx'));

export function App() {
  const { pathname } = useLocation(), { ready } = useTheme();
  const healthz = pathname === '/healthz';
  useEffect(() => { if (ready || healthz) document.getElementById('app-boot')?.remove(); }, [ready, healthz]);
  if (healthz) return <Suspense fallback={<LoadingState label="Checking status…" />}><HealthzPage /></Suspense>;
  return <ErrorBoundary><Workspace /></ErrorBoundary>;
}

function Workspace() {
  const session = useSession(), scope = useScope(session.data), navigate = useNavigate(), location = useLocation();
  const { theme, ready, toggle } = useTheme(), toast = useRef<ToastComponent>(null);
  const [assistantOpen, setAssistantOpen] = useState(false), [resetting, setResetting] = useState(false);
  const page = PAGES.find(p => p.path === location.pathname) ?? PAGES[0];
  const info = session.data && scope.quarter ? quarterInfo(scope.quarter, session.data.demoToday) : null;
  const notify = useCallback((content: string) => toast.current?.show({ content }), []);
  useEffect(() => { document.title = `${page.label} | OKR & Strategy Execution Hub`; }, [page]);

  // Pages share the quarter; page-specific filters and the selection stay behind.
  const withQuarter = (path: string) => { const quarter = new URLSearchParams(location.search).get('quarter'); return quarter ? `${path}?quarter=${quarter}` : path; };
  const ThemeIcon = theme === 'dark' ? Sun : Moon;
  return (
    <NotifyContext value={notify}>
      <AppShell appName="Strategy Hub" appSubtitle="OKRs to execution" logo={<Target size={22} />} storageKey="okr-strategy-execution-hub-nav-collapsed"
        items={PAGES.map(p => ({ id: p.id, label: p.label, icon: p.icon, href: href(withQuarter(p.path)) }))} currentId={page.id}
        onNavigate={(id, event) => { event.preventDefault(); void navigate(withQuarter(PAGES.find(p => p.id === id)!.path)); }}
        headerStart={<div className="app-asof">{info && <><strong>{info.label}</strong><span>{info.closed ? 'Closed' : `Today is ${isoLabel(info.asOf)}`}</span></>}</div>}
        headerEnd={<>
          <ButtonComponent cssClass="e-outline header-assistant" aria-expanded={assistantOpen} aria-label="Ask the Strategy Assistant" onClick={() => setAssistantOpen(true)}><MessageCircleQuestion size={16} aria-hidden="true" /><span className="header-assistant__label">Ask the Strategy Assistant</span></ButtonComponent>
          <button type="button" className="app-shell-icon-button" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} onClick={toggle}><ThemeIcon size={20} aria-hidden="true" /></button>
          <button type="button" className="app-shell-icon-button" aria-label="Reset to demo data" title="Reset to demo data" onClick={() => setResetting(true)}><RotateCcw size={18} aria-hidden="true" /></button>
        </>}
        footer={<><p>{KEPT_WHERE}</p><p>Sample data. Built with Syncfusion.</p></>}>
        {session.notice && <div className="app-notice" role="status"><span>{session.notice}</span><ButtonComponent cssClass="e-flat e-small" onClick={store.dismissNotice}>Dismiss</ButtonComponent></div>}
        {session.status === 'error' ? <LoadFailed message={session.error!} /> : session.status === 'loading' || !ready ? <LoadingState label={`Loading ${page.label}…`} /> : (
          <Suspense key={page.id} fallback={<LoadingState label={`Loading ${page.label}…`} />}>
            <Routes>
              <Route path="/objectives" element={<ObjectivesPage />} />
              <Route path="/initiatives" element={<InitiativesPage />} />
              <Route path="/roadmap" element={<RoadmapPage />} />
              <Route path="/reviews" element={<ReviewsPage />} />
              <Route path="*" element={<OverviewPage />} />
            </Routes>
          </Suspense>
        )}
      </AppShell>
      <AssistantDrawer open={assistantOpen} onClose={() => setAssistantOpen(false)} />
      <ConfirmDialog open={resetting} title="Reset to demo data?" confirmLabel="Reset data" onCancel={() => setResetting(false)} onConfirm={() => { store.resetDemo(); setResetting(false); notify('Demo data restored.'); }}>
        This removes every change you made, including new initiatives, reviews and the panel layout. It cannot be undone.
      </ConfirmDialog>
      {/* The Toast moves itself to <body> when first shown. This <div> stays, so React can still place its neighbours. */}
      <div><ToastComponent ref={toast} position={{ X: 'Center', Y: 'Bottom' }} timeOut={5000} showCloseButton newestOnTop /></div>
    </NotifyContext>
  );
}

function LoadFailed({ message }: { message: string }) {
  return <div className="app-empty" role="alert"><h1>Strategy data is unavailable</h1><p>{message}</p><ButtonComponent isPrimary onClick={() => void store.load()}>Retry</ButtonComponent></div>;
}
