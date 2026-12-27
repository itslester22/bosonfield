import { create } from 'zustand';
import { Project } from '../types/project';
import { Scene, StoryBeat } from '../types/scene';
import { db } from '../db/database';

interface ProjectState {
  projects: Project[];
  activeProject: Project | null;
  isLoading: boolean;

  loadProjects: () => Promise<void>;
  loadProjectById: (id: string) => Promise<Project | null>;
  setActiveProject: (project: Project | null) => void;
  addProject: (
    projectData: Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'scenes' | 'idea' | 'status'> & {
      sceneCount?: number;
      sceneDuration?: number;
    }
  ) => Promise<string>;
  updateProject: (id: string, updates: Partial<Project>, options?: { immediate?: boolean }) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  duplicateProject: (id: string) => Promise<string>;
  updateScene: (
    projectId: string,
    sceneId: string,
    updates: Partial<Scene>,
    options?: { immediate?: boolean }
  ) => Promise<void>;
  addScene: (projectId: string, afterSceneId?: string) => Promise<Scene | null>;
  deleteScene: (projectId: string, sceneId: string) => Promise<void>;
  reorderScenes: (projectId: string, scenes: Scene[]) => Promise<void>;
  createDefaultScenes: (projectId: string, count?: number, duration?: number) => Scene[];
  flushPendingSaves: () => Promise<void>;
}

const STORY_BEAT_LABELS: Record<string, string> = {
  hook: 'Hook',
  setup: 'Setup',
  rising_action: 'Rising Action',
  climax: 'Climax',
  resolution: 'Resolution',
  ending: 'Ending',
};

export function buildBeatSequence(count: number): StoryBeat[] {
  const n = Math.min(12, Math.max(2, Math.round(count || 6)));
  if (n === 2) return ['hook', 'ending'];
  if (n === 3) return ['hook', 'climax', 'ending'];
  if (n === 4) return ['hook', 'rising_action', 'climax', 'ending'];
  if (n === 5) return ['hook', 'setup', 'rising_action', 'climax', 'ending'];
  if (n === 6) return ['hook', 'setup', 'rising_action', 'climax', 'resolution', 'ending'];
  const extraRising = n - 5;
  return [
    'hook',
    'setup',
    ...Array.from({ length: extraRising }, () => 'rising_action' as StoryBeat),
    'climax',
    'resolution',
    'ending',
  ];
}

const pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();
const pendingProjects = new Map<string, Project>();

export function createBlankSceneForProject(
  projectId: string,
  sceneNumber: number,
  beat: StoryBeat | string,
  duration = 10
): Scene {
  const label = STORY_BEAT_LABELS[beat] || `Scene ${sceneNumber}`;
  return {
    id: `scene_${Date.now()}_${sceneNumber}_${Math.random().toString(36).substring(2, 6)}`,
    projectId,
    sceneNumber,
    title: label,
    storyBeat: beat,
    description: '',
    setting: '',
    action: '',
    mood: '',
    duration,
    imagePrompt: null,
    videoPrompt: null,
    script: null,
    camera: {
      shotType: 'MS',
      angle: 'eye_level',
      movement: 'static',
      movementSpeed: 'medium',
      lens: {
        focalLength: 35,
        aperture: 2.8,
        type: 'spherical',
        brand: 'Zeiss',
      },
      sensor: 'Super 35',
    },
    lighting: {
      setup: 'natural',
      temperature: 5000,
      mood: 'neutral',
      keyLight: '',
      fillLight: '',
      atmosphere: [],
      colorGrade: 'teal_orange',
    },
    generatedImageUrl: null,
    notes: '',
  };
}

function sortProjects(data: Project[]): Project[] {
  return [...data].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

function scheduleSave(project: Project, immediate = false): Promise<void> {
  pendingProjects.set(project.id, project);

  const existingTimer = pendingTimers.get(project.id);
  if (existingTimer) {
    clearTimeout(existingTimer);
    pendingTimers.delete(project.id);
  }

  if (immediate) {
    pendingProjects.delete(project.id);
    return db.projects.put(project).then(() => undefined);
  }

  const timer = setTimeout(() => {
    pendingTimers.delete(project.id);
    const latest = pendingProjects.get(project.id);
    if (latest) {
      pendingProjects.delete(project.id);
      db.projects.put(latest).catch((err) => console.error('Debounced save failed:', err));
    }
  }, 350);

  pendingTimers.set(project.id, timer);
  return Promise.resolve();
}

// Flush pending debounced edits when closing tab or switching away
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    pendingProjects.forEach((project) => {
      db.projects.put(project).catch(() => {});
    });
    pendingProjects.clear();
  });
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  activeProject: null,
  isLoading: false,

  flushPendingSaves: async () => {
    const entries = Array.from(pendingProjects.entries());
    pendingProjects.clear();
    pendingTimers.forEach((timer) => clearTimeout(timer));
    pendingTimers.clear();
    await Promise.all(entries.map(([, project]) => db.projects.put(project)));
  },

  loadProjects: async () => {
    set({ isLoading: true });
    try {
      const data = await db.projects.toArray();
      // Merge any unflushed in-memory edits so loadProjects never reverts recent keystrokes
      const merged = data.map((p) => pendingProjects.get(p.id) || p);
      set({ projects: sortProjects(merged), isLoading: false });
    } catch (error) {
      console.error('Failed to load projects:', error);
      set({ isLoading: false });
    }
  },

  loadProjectById: async (id) => {
    try {
      const pending = pendingProjects.get(id);
      if (pending) {
        set({ activeProject: pending });
        return pending;
      }
      const project = await db.projects.get(id);
      if (project) {
        set({ activeProject: project });
        return project;
      }
      return null;
    } catch (error) {
      console.error('Failed to load project by id:', error);
      return null;
    }
  },

  setActiveProject: (project) => {
    set({ activeProject: project });
  },

  createDefaultScenes: (projectId: string, count = 6, duration = 10): Scene[] => {
    const beats = buildBeatSequence(count);
    return beats.map((beat, idx) => createBlankSceneForProject(projectId, idx + 1, beat, duration));
  },

  addProject: async (projectData) => {
    const { sceneCount, sceneDuration, ...restProjectData } = projectData;
    const id = `proj_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date();
    const scenes = get().createDefaultScenes(id, sceneCount ?? 6, sceneDuration ?? 10);

    const newProject: Project = {
      ...restProjectData,
      id,
      idea: null,
      scenes,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };

    await db.projects.put(newProject);
    set((state) => ({
      projects: sortProjects([newProject, ...state.projects]),
      activeProject: newProject,
    }));
    return id;
  },

  updateProject: async (id, updates, options) => {
    const state = get();
    let base =
      pendingProjects.get(id) ||
      (state.activeProject?.id === id ? state.activeProject : null) ||
      state.projects.find((p) => p.id === id) ||
      null;

    if (!base) {
      base = (await db.projects.get(id)) || null;
    }
    if (!base) return;

    const updatedProject: Project = {
      ...base,
      ...updates,
      updatedAt: new Date(),
    };

    set((curr) => ({
      activeProject: curr.activeProject?.id === id ? updatedProject : curr.activeProject,
      projects: sortProjects(curr.projects.map((p) => (p.id === id ? updatedProject : p))),
    }));

    await scheduleSave(updatedProject, options?.immediate ?? false);
  },

  deleteProject: async (id) => {
    const timer = pendingTimers.get(id);
    if (timer) {
      clearTimeout(timer);
      pendingTimers.delete(id);
    }
    pendingProjects.delete(id);

    await db.projects.delete(id);
    await db.sceneVideos.where('projectId').equals(id).delete();

    set((state) => ({
      activeProject: state.activeProject?.id === id ? null : state.activeProject,
      projects: state.projects.filter((p) => p.id !== id),
    }));
  },

  duplicateProject: async (id) => {
    await get().flushPendingSaves();
    const project = await db.projects.get(id);
    if (!project) throw new Error('Project not found');

    const newId = `proj_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date();
    const stamp = Date.now();

    const duplicatedScenes = project.scenes.map((s, idx) => {
      const newSceneId = `scene_${stamp}_${idx}_${Math.random().toString(36).substring(2, 5)}`;
      return {
        ...s,
        id: newSceneId,
        projectId: newId,
        imagePrompt: s.imagePrompt
          ? { ...s.imagePrompt, id: `imgp_${stamp}_${idx}`, sceneId: newSceneId }
          : null,
        videoPrompt: s.videoPrompt
          ? { ...s.videoPrompt, id: `vidp_${stamp}_${idx}`, sceneId: newSceneId }
          : null,
        script: s.script
          ? { ...s.script, id: `scrp_${stamp}_${idx}`, sceneId: newSceneId }
          : null,
      };
    });

    const duplicatedProject: Project = {
      ...project,
      id: newId,
      name: `${project.name} (Copy)`,
      isDemo: false,
      scenes: duplicatedScenes,
      createdAt: now,
      updatedAt: now,
    };

    await db.projects.put(duplicatedProject);
    set((state) => ({
      projects: sortProjects([duplicatedProject, ...state.projects]),
    }));
    return newId;
  },

  updateScene: async (projectId, sceneId, updates, options) => {
    const state = get();
    const project =
      pendingProjects.get(projectId) ||
      (state.activeProject?.id === projectId ? state.activeProject : null) ||
      state.projects.find((p) => p.id === projectId) ||
      (await db.projects.get(projectId));
    if (!project) return;

    const updatedScenes = project.scenes.map((s) =>
      s.id === sceneId ? { ...s, ...updates } : s
    );

    await get().updateProject(projectId, { scenes: updatedScenes }, options);
  },

  addScene: async (projectId, afterSceneId) => {
    const state = get();
    const project =
      pendingProjects.get(projectId) ||
      (state.activeProject?.id === projectId ? state.activeProject : null) ||
      state.projects.find((p) => p.id === projectId) ||
      (await db.projects.get(projectId));
    if (!project) return null;

    const newScene = createBlankSceneForProject(projectId, project.scenes.length + 1, 'rising_action');
    newScene.title = `Scene ${project.scenes.length + 1}`;

    const nextScenes = [...project.scenes];
    if (afterSceneId) {
      const idx = nextScenes.findIndex((s) => s.id === afterSceneId);
      if (idx !== -1) {
        nextScenes.splice(idx + 1, 0, newScene);
      } else {
        nextScenes.push(newScene);
      }
    } else {
      nextScenes.push(newScene);
    }

    const renumbered = nextScenes.map((s, idx) => ({ ...s, sceneNumber: idx + 1 }));
    await get().updateProject(projectId, { scenes: renumbered }, { immediate: true });
    return renumbered.find((s) => s.id === newScene.id) || newScene;
  },

  deleteScene: async (projectId, sceneId) => {
    const state = get();
    const project =
      pendingProjects.get(projectId) ||
      (state.activeProject?.id === projectId ? state.activeProject : null) ||
      state.projects.find((p) => p.id === projectId) ||
      (await db.projects.get(projectId));
    if (!project || project.scenes.length <= 1) return;

    const filtered = project.scenes
      .filter((s) => s.id !== sceneId)
      .map((s, idx) => ({ ...s, sceneNumber: idx + 1 }));

    await db.sceneVideos.delete(sceneId);
    await get().updateProject(projectId, { scenes: filtered }, { immediate: true });
  },

  reorderScenes: async (projectId, scenes) => {
    // Preserve custom user titles — only renumber sceneNumber
    const renumberedScenes = scenes.map((s, idx) => ({
      ...s,
      sceneNumber: idx + 1,
    }));

    await get().updateProject(projectId, { scenes: renumberedScenes }, { immediate: true });
  },
}));
