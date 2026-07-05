import { create } from 'zustand';
import { Project, Idea } from '../types/project';
import { Scene, StoryBeat } from '../types/scene';
import { db } from '../db/database';

interface ProjectState {
  projects: Project[];
  activeProject: Project | null;
  isLoading: boolean;

  loadProjects: () => Promise<void>;
  loadProjectById: (id: string) => Promise<Project | null>;
  setActiveProject: (project: Project | null) => void;
  addProject: (projectData: Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'scenes' | 'idea' | 'status'>) => Promise<string>;
  updateProject: (id: string, updates: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  duplicateProject: (id: string) => Promise<string>;
  updateScene: (projectId: string, sceneId: string, updates: Partial<Scene>) => Promise<void>;
  reorderScenes: (projectId: string, scenes: Scene[]) => Promise<void>;
  createDefaultScenes: (projectId: string) => Scene[];
}

const STORY_BEATS: StoryBeat[] = ['hook', 'setup', 'rising_action', 'climax', 'resolution', 'ending'];
const STORY_BEAT_LABELS = ['Hook', 'Setup', 'Rising Action', 'Climax', 'Resolution', 'Ending'];

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  activeProject: null,
  isLoading: false,

  loadProjects: async () => {
    set({ isLoading: true });
    try {
      const data = await db.projects.toArray();
      // Sort by updatedAt descending
      const sorted = data.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      set({ projects: sorted, isLoading: false });
    } catch (error) {
      console.error('Failed to load projects:', error);
      set({ isLoading: false });
    }
  },

  loadProjectById: async (id) => {
    try {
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

  createDefaultScenes: (projectId: string): Scene[] => {
    return STORY_BEATS.map((beat, idx) => ({
      id: `scene_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 5)}`,
      projectId,
      sceneNumber: idx + 1,
      title: `Scene ${idx + 1}: ${STORY_BEAT_LABELS[idx]}`,
      storyBeat: beat,
      description: '',
      setting: '',
      action: '',
      mood: '',
      duration: 10,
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
    }));
  },

  addProject: async (projectData) => {
    const id = `proj_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date();
    const scenes = get().createDefaultScenes(id);

    const newProject: Project = {
      ...projectData,
      id,
      idea: null,
      scenes,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };

    await db.projects.put(newProject);
    await get().loadProjects();
    return id;
  },

  updateProject: async (id, updates) => {
    const project = await db.projects.get(id);
    if (!project) return;

    const updatedProject: Project = {
      ...project,
      ...updates,
      updatedAt: new Date(),
    };

    await db.projects.put(updatedProject);
    
    // Update active project if it matches
    const active = get().activeProject;
    if (active && active.id === id) {
      set({ activeProject: updatedProject });
    }

    await get().loadProjects();
  },

  deleteProject: async (id) => {
    await db.projects.delete(id);
    
    const active = get().activeProject;
    if (active && active.id === id) {
      set({ activeProject: null });
    }
    
    await get().loadProjects();
  },

  duplicateProject: async (id) => {
    const project = await db.projects.get(id);
    if (!project) throw new Error('Project not found');

    const newId = `proj_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date();
    
    // Duplicate scenes with new IDs
    const duplicatedScenes = project.scenes.map((s, idx) => ({
      ...s,
      id: `scene_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 5)}`,
      projectId: newId,
      imagePrompt: s.imagePrompt ? { ...s.imagePrompt, id: `imgp_${Date.now()}_${idx}`, sceneId: `scene_${Date.now()}_${idx}` } : null,
      videoPrompt: s.videoPrompt ? { ...s.videoPrompt, id: `vidp_${Date.now()}_${idx}`, sceneId: `scene_${Date.now()}_${idx}` } : null,
      script: s.script ? { ...s.script, id: `scrp_${Date.now()}_${idx}`, sceneId: `scene_${Date.now()}_${idx}` } : null,
    }));

    const duplicatedProject: Project = {
      ...project,
      id: newId,
      name: `${project.name} (Copy)`,
      scenes: duplicatedScenes,
      createdAt: now,
      updatedAt: now,
    };

    await db.projects.put(duplicatedProject);
    await get().loadProjects();
    return newId;
  },

  updateScene: async (projectId, sceneId, updates) => {
    const project = await db.projects.get(projectId);
    if (!project) return;

    const updatedScenes = project.scenes.map((s) => {
      if (s.id === sceneId) {
        return { ...s, ...updates };
      }
      return s;
    });

    await get().updateProject(projectId, { scenes: updatedScenes });
  },

  reorderScenes: async (projectId, scenes) => {
    // Map with updated scene numbers based on array index
    const renumberedScenes = scenes.map((s, idx) => ({
      ...s,
      sceneNumber: idx + 1,
      title: `Scene ${idx + 1}: ${STORY_BEAT_LABELS[STORY_BEATS.indexOf(s.storyBeat)] || s.storyBeat}`,
    }));

    await get().updateProject(projectId, { scenes: renumberedScenes });
  },
}));
