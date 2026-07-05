import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { StatusBar } from './StatusBar';
import { CommandPalette } from './CommandPalette';
import { AIChatPanel } from '../ai/AIChatPanel';
import { useUIStore } from '../../store/useUIStore';
import { Toaster } from 'sonner';

export const AppShell: React.FC = () => {
  const { copilotOpen } = useUIStore();

  const rootStyle: React.CSSProperties = {
    display: 'flex',
    width: '100vw',
    height: '100vh',
    overflow: 'hidden',
    backgroundColor: 'var(--bg-primary)',
    color: 'var(--text-primary)',
    fontFamily: 'var(--font-sans)',
  };

  const mainWrapperStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    height: '100%',
    overflow: 'hidden',
    transition: 'margin-right var(--duration-normal) var(--ease-default)',
    marginRight: copilotOpen ? 'var(--chat-panel-width)' : 0,
  };

  const contentAreaStyle: React.CSSProperties = {
    flex: 1,
    width: '100%',
    overflowY: 'auto',
    backgroundColor: 'var(--bg-primary)',
    position: 'relative',
    padding: 'var(--space-lg)',
  };

  return (
    <div style={rootStyle}>
      <Toaster position="bottom-right" theme="dark" closeButton />
      
      {/* Navigation Sidebar */}
      <Sidebar />

      {/* Main Workspace Layout */}
      <div style={mainWrapperStyle}>
        {/* Top Header */}
        <Header />

        {/* Dynamic Pages Render Outlet */}
        <main style={contentAreaStyle}>
          <Outlet />
        </main>

        {/* Bottom Status Indicators */}
        <StatusBar />
      </div>

      {/* Persistent slide-out AI Creative Assistant */}
      <AIChatPanel />

      {/* Ctrl+K Command Palette overlay */}
      <CommandPalette />
    </div>
  );
};
export default AppShell;
