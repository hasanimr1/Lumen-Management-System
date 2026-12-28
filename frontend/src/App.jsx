import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LeftHoverNav } from './components/layout/LeftHoverNav';
import { Topbar } from './components/layout/Topbar';
import { PageContainer } from './components/layout/PageContainer';
import { CustomizeModal } from './components/ui/CustomizeModal';
import { ExportCenterModal } from './components/ui/ExportCenterModal';
import { AccountModal } from './components/ui/AccountModal';
import { getThemePreset } from './utils/moduleTheme';
import { initLiveSync } from './utils/liveSync';
import {
  canGoBack,
  createNavStack,
  getCurrentPage,
  getPreviousPage,
  popPage,
  pushPage,
} from './utils/navigationStack';
import { AuthPage } from './pages/AuthPage';
import { Dashboard } from './pages/Dashboard';
import { Demos } from './pages/Demos';
import { Students } from './pages/Students';
import { Teachers } from './pages/Teachers';
import { Schedules } from './pages/Schedules';
import { Attendance } from './pages/Attendance';
import { Fees } from './pages/Fees';
import { ReportCards } from './pages/ReportCards';
import { MyPayHistory } from './pages/MyPayHistory';

const ADMIN_PAGES = [
  'dashboard',
  'students',
  'demos',
  'attendance',
  'fees',
  'schedules',
  'teachers',
  'reports',
];

const TEACHER_PAGES = ['attendance', 'students', 'my-pay'];

function AppShell() {
  const { user, authLoading, canManageAcademy, preferences } = useAuth();
  const [navStack, setNavStack] = useState(() => createNavStack('dashboard'));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const allowedPages = useMemo(
    () => new Set(canManageAcademy ? ADMIN_PAGES : TEACHER_PAGES),
    [canManageAcademy]
  );

  const defaultHomePage = canManageAcademy ? 'dashboard' : 'attendance';

  useEffect(() => {
    if (!user) return undefined;
    return initLiveSync();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setNavStack(createNavStack(defaultHomePage));
    setCustomizeOpen(false);
    setExportOpen(false);
    setAccountOpen(false);
    setMobileMenuOpen(false);
  }, [user?.id, defaultHomePage]);

  const rawPage = getCurrentPage(navStack);
  const activePage = allowedPages.has(rawPage) ? rawPage : defaultHomePage;
  const rawPrev = getPreviousPage(navStack);
  const previousPage = rawPrev && allowedPages.has(rawPrev) ? rawPrev : null;
  const backEnabled = canGoBack(navStack) && Boolean(previousPage);

  const navigateTo = useCallback(
    (pageId) => {
      if (!allowedPages.has(pageId)) return;
      setNavStack((prev) => pushPage(prev, pageId));
    },
    [allowedPages]
  );

  const handleBack = useCallback(() => {
    setNavStack((prev) => popPage(prev));
  }, []);

  const preset = getThemePreset(preferences?.themePreset, Boolean(preferences?.darkMode));

  if (authLoading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center px-4"
        style={{
          backgroundColor: preset.canvasBg,
          backgroundImage: preset.ambientStyle,
        }}
      >
        <p className="text-sm font-display font-semibold text-slate-600 dark:text-slate-300">
          Loading Lumen Scholars Academy...
        </p>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        backgroundColor: preset.canvasBg,
        backgroundImage: preset.ambientStyle,
      }}
    >
      <LeftHoverNav
        activePage={activePage}
        onNavigate={navigateTo}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <Topbar
        canGoBack={backEnabled}
        previousPage={previousPage}
        onBack={handleBack}
        onNavigate={navigateTo}
        onOpenCustomize={() => canManageAcademy && setCustomizeOpen(true)}
        onOpenExport={() => canManageAcademy && setExportOpen(true)}
        onOpenAccount={() => setAccountOpen(true)}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
      />

      <PageContainer>
        {activePage === 'dashboard' && canManageAcademy && (
          <Dashboard
            onNavigate={navigateTo}
            onOpenCustomize={() => setCustomizeOpen(true)}
            onOpenExport={() => setExportOpen(true)}
          />
        )}
        {activePage === 'demos' && canManageAcademy && <Demos />}
        {activePage === 'students' && <Students />}
        {activePage === 'teachers' && canManageAcademy && <Teachers />}
        {activePage === 'schedules' && canManageAcademy && <Schedules />}
        {activePage === 'attendance' && <Attendance />}
        {activePage === 'fees' && canManageAcademy && <Fees />}
        {activePage === 'reports' && canManageAcademy && <ReportCards />}
        {activePage === 'my-pay' && <MyPayHistory />}
      </PageContainer>

      <AccountModal isOpen={accountOpen} onClose={() => setAccountOpen(false)} />

      {canManageAcademy && (
        <>
          <CustomizeModal open={customizeOpen} onClose={() => setCustomizeOpen(false)} />
          <ExportCenterModal open={exportOpen} onClose={() => setExportOpen(false)} />
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
