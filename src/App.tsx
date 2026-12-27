import React, { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import DashboardPage from './pages/DashboardPage';
import IdeaGeneratorPage from './pages/IdeaGeneratorPage';
import CharacterStudioPage from './pages/CharacterStudioPage';
import SceneStudioPage from './pages/SceneStudioPage';
import ExportPage from './pages/ExportPage';
import PromptLibraryPage from './pages/PromptLibraryPage';
import SettingsPage from './pages/SettingsPage';
import ChatPage from './pages/ChatPage';
import { seedDatabase } from './db/database';
import { useSettingsStore } from './store/useSettingsStore';
import { usePresetStore } from './store/usePresetStore';
import { useCharacterStore } from './store/useCharacterStore';

export const App: React.FC = () => {
  const { loadSettings } = useSettingsStore();
  const { loadCustomPresets } = usePresetStore();
  const { loadCharacters } = useCharacterStore();

  useEffect(() => {
    const initializeApp = async () => {
      await seedDatabase();
      await loadSettings();
      await loadCustomPresets();
      await loadCharacters();
      const activeTheme = useSettingsStore.getState().settings.ui.theme;
      const resolved =
        activeTheme === 'system'
          ? window.matchMedia('(prefers-color-scheme: light)').matches
            ? 'light'
            : 'dark'
          : activeTheme;
      document.documentElement.setAttribute('data-theme', resolved);
    };
    initializeApp();
  }, [loadSettings, loadCustomPresets, loadCharacters]);

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="ideas" element={<IdeaGeneratorPage />} />
          <Route path="characters" element={<CharacterStudioPage />} />
          <Route path="chat" element={<ChatPage />} />
          <Route path="library" element={<PromptLibraryPage />} />
          <Route path="settings" element={<SettingsPage />} />

          {/* Unified Scene Studio routes (legacy paths preserved) */}
          <Route path="project/:projectId" element={<SceneStudioPage initialStep={1} />} />
          <Route path="project/:projectId/studio" element={<SceneStudioPage initialStep={1} />} />
          <Route path="project/:projectId/storyboard" element={<SceneStudioPage initialStep={1} />} />
          <Route path="project/:projectId/cinema" element={<SceneStudioPage initialStep={1} openRigByDefault />} />
          <Route path="project/:projectId/images" element={<SceneStudioPage initialStep={2} />} />
          <Route path="project/:projectId/scripts" element={<SceneStudioPage initialStep={3} />} />
          <Route path="project/:projectId/video" element={<SceneStudioPage initialStep={4} />} />
          <Route path="project/:projectId/export" element={<ExportPage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
};

export default App;
