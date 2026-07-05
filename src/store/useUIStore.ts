import { create } from 'zustand';

interface UIState {
  activeProjectId: string | null;
  activeSceneIndex: number; // Index of the scene currently being viewed or edited (0 to 5)
  sidebarCollapsed: boolean;
  activePage: string; // e.g. 'dashboard', 'ideas', 'characters', 'storyboard', etc.
  activeModalId: string | null;
  copilotOpen: boolean;
  
  setActiveProjectId: (id: string | null) => void;
  setActiveSceneIndex: (index: number) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setActivePage: (page: string) => void;
  setActiveModalId: (id: string | null) => void;
  setCopilotOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  activeProjectId: null,
  activeSceneIndex: 0,
  sidebarCollapsed: false,
  activePage: 'dashboard',
  activeModalId: null,
  copilotOpen: false,

  setActiveProjectId: (id) => set({ activeProjectId: id }),
  setActiveSceneIndex: (index) => set({ activeSceneIndex: index }),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  setActivePage: (page) => set({ activePage: page }),
  setActiveModalId: (id) => set({ activeModalId: id }),
  setCopilotOpen: (open) => set({ copilotOpen: open }),
}));
