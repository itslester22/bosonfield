import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { StatusBar } from './StatusBar';
import { CommandPalette } from './CommandPalette';
import { CopilotDrawer } from '../ai/CopilotDrawer';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useUIStore } from '../../store/useUIStore';

interface AppShellProps {
  children?: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const { settings } = useSettingsStore();
  const { copilotOpen, setSidebarCollapsed } = useUIStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const resolvedTheme =
    settings.ui.theme === 'system'
      ? typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark'
      : settings.ui.theme;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
  }, [resolvedTheme]);

  // Auto-collapse sidebar on narrow split-screen widths (769–1100px)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1100px) and (min-width: 769px)');
    const apply = () => {
      if (mq.matches) {
        setSidebarCollapsed(true);
      }
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [setSidebarCollapsed]);

  return (
    <div className="app-shell">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="app-main-frame">
        <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        <div className="app-workspace-row">
          <main className="app-workspace">
            <div className="app-page-inner">{children ?? <Outlet />}</div>
          </main>
          {copilotOpen && <CopilotDrawer />}
        </div>

        <StatusBar />
      </div>

      <CommandPalette />
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        toastOptions={{
          style: {
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-default)',
            color: 'var(--text-primary)',
          },
        }}
      />
    </div>
  );
};

export default AppShell;
