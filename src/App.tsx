import React, { useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppShell from './components/layout/AppShell';

// Pages
import DashboardPage from './pages/DashboardPage';
import IdeaGeneratorPage from './pages/IdeaGeneratorPage';
import CharacterStudioPage from './pages/CharacterStudioPage';
import StoryboardPage from './pages/StoryboardPage';
import ImagePromptStudioPage from './pages/ImagePromptStudioPage';
import ScriptWriterPage from './pages/ScriptWriterPage';
import VideoPromptStudioPage from './pages/VideoPromptStudioPage';
import CinemaStudioPage from './pages/CinemaStudioPage';
import ExportPage from './pages/ExportPage';
import PromptLibraryPage from './pages/PromptLibraryPage';
import SettingsPage from './pages/SettingsPage';
import ProjectPage from './pages/ProjectPage';
import ChatPage from './pages/ChatPage';

// Database & Store Init
import { seedDatabase } from './db/database';
import { useSettingsStore } from './store/useSettingsStore';
import { usePresetStore } from './store/usePresetStore';
import { useCharacterStore } from './store/useCharacterStore';

export const App: React.FC = () => {
  const { loadSettings, settings } = useSettingsStore();
  const { loadCustomPresets } = usePresetStore();
  const { loadCharacters } = useCharacterStore();

  useEffect(() => {
    const initializeApp = async () => {
      // Seed database & load initial stores configs
      await seedDatabase();
      await loadSettings();
      await loadCustomPresets();
      await loadCharacters();
      
      // Inject theme attribute
      const activeTheme = useSettingsStore.getState().settings.ui.theme;
      document.documentElement.setAttribute('data-theme', activeTheme);
    };

    initializeApp();
  }, [loadSettings, loadCustomPresets, loadCharacters]);

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<AppShell />}>
          {/* Main Views */}
          <Route index element={<DashboardPage />} />
          <Route path="ideas" element={<IdeaGeneratorPage />} />
          <Route path="characters" element={<CharacterStudioPage />} />
          <Route path="chat" element={<ChatPage />} />
          <Route path="library" element={<PromptLibraryPage />} />
          <Route path="settings" element={<SettingsPage />} />
          
          {/* Project Details Workspace */}
          <Route path="project/:projectId" element={<ProjectPage />} />
          <Route path="project/:projectId/storyboard" element={<StoryboardPage />} />
          <Route path="project/:projectId/images" element={<ImagePromptStudioPage />} />
          <Route path="project/:projectId/scripts" element={<ScriptWriterPage />} />
          <Route path="project/:projectId/video" element={<VideoPromptStudioPage />} />
          <Route path="project/:projectId/cinema" element={<CinemaStudioPage />} />
          <Route path="project/:projectId/export" element={<ExportPage />} />
          
          {/* Catch-all redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
};

export default App;
