/**
 * Project Backup & Restore Utility
 * 
 * A single backup file contains the complete state of one project:
 *  - Project metadata (name, platform, aspect ratio, tones, etc.)
 *  - All 6 scenes with camera, lighting, and storyboard data
 *  - All image/video/script prompts per scene
 *  - All linked characters including reference images (base64)
 *  - Idea data
 * 
 * Format: .dsp (Bosonfield project backup; legacy Director Studio files supported)
 */

import { Project } from '../types/project';
import { Character } from '../types/character';

export const BACKUP_VERSION = '1.0';
export const BACKUP_EXTENSION = '.dsp';

export interface ProjectBackup {
  _version: string;
  _appName: 'Bosonfield' | 'Director Studio';
  _exportedAt: string;
  project: Project;
  characters: Character[]; // All characters linked to this project
}

/**
 * Export a project and its linked characters to a .dsp file download
 */
export function exportProjectToFile(project: Project, linkedCharacters: Character[]): void {
  const backup: ProjectBackup = {
    _version: BACKUP_VERSION,
    _appName: 'Bosonfield',
    _exportedAt: new Date().toISOString(),
    project,
    characters: linkedCharacters,
  };

  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  const sanitizedName = project.name.replace(/[^a-z0-9_\- ]/gi, '_').trim();
  a.href = url;
  a.download = `${sanitizedName}${BACKUP_EXTENSION}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  URL.revokeObjectURL(url);
}

/**
 * Export ALL projects as a single full-app backup file
 */
export function exportAllProjectsToFile(projects: Project[], allCharacters: Character[]): void {
  const backup = {
    _version: BACKUP_VERSION,
    _appName: 'Bosonfield',
    _exportedAt: new Date().toISOString(),
    _type: 'full_backup',
    projects,
    characters: allCharacters,
  };

  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `director_studio_backup_${new Date().toISOString().slice(0, 10)}${BACKUP_EXTENSION}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  URL.revokeObjectURL(url);
}

/**
 * Parse a .dsp backup file and return the structured backup data
 * Validates format and version
 */
export function parseBackupFile(file: File): Promise<ProjectBackup | null> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const parsed = JSON.parse(text);

        if (parsed._appName !== 'Bosonfield' && parsed._appName !== 'Director Studio') {
          reject(new Error('Invalid backup file: not a Bosonfield project file.'));
          return;
        }

        if (!parsed.project && !parsed.projects) {
          reject(new Error('Invalid backup file: no project data found.'));
          return;
        }

        // Convert date strings back to Date objects for a single project
        if (parsed.project) {
          parsed.project.createdAt = new Date(parsed.project.createdAt);
          parsed.project.updatedAt = new Date(parsed.project.updatedAt);
        }

        // For full backup
        if (parsed.projects) {
          parsed.projects = parsed.projects.map((p: any) => ({
            ...p,
            createdAt: new Date(p.createdAt),
            updatedAt: new Date(p.updatedAt),
          }));
        }

        // Convert character dates
        if (parsed.characters) {
          parsed.characters = parsed.characters.map((c: any) => ({
            ...c,
            createdAt: new Date(c.createdAt),
            updatedAt: new Date(c.updatedAt),
          }));
        }

        resolve(parsed as ProjectBackup);
      } catch (err) {
        reject(new Error(`Failed to parse backup file: ${(err as any).message}`));
      }
    };

    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsText(file);
  });
}
