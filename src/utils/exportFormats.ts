import { Project } from '../types/project';
import { Character } from '../types/character';

export function downloadFile(content: string, filename: string, contentType: string) {
  const blob = new Blob([content], { type: contentType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToMarkdown(project: Project, characters: Character[]): string {
  const projectChars = characters.filter((c) => project.characterIds.includes(c.id));

  let md = `# Bosonfield Project: ${project.name}\n\n`;
  md += `> **Description:** ${project.description || 'No description provided.'}\n`;
  md += `> **Category:** ${project.category} | **Theme:** ${project.theme}\n`;
  md += `> **Platform Target:** ${project.platform} | **Aspect Ratio:** ${project.aspectRatio || '9:16'} | **Status:** ${project.status}\n\n`;

  if (projectChars.length > 0) {
    md += `## Cast & Characters (Soul ID)\n\n`;
    projectChars.forEach((c) => {
      md += `### ${c.name} (@${c.alias})\n`;
      md += `- **Visual Description:** ${c.description}\n`;
      md += `- **Appearance Sheet:**\n`;
      md += `  - **Body:** ${c.appearance.body || '-'}\n`;
      md += `  - **Face:** ${c.appearance.face || '-'}\n`;
      md += `  - **Clothing:** ${c.appearance.clothing || '-'}\n`;
      md += `  - **Accessories:** ${c.appearance.accessories || '-'}\n`;
      md += `  - **Colors:** ${c.appearance.colors?.join(', ') || '-'}\n`;
      md += `  - **Distinguishing Features:** ${c.appearance.distinguishingFeatures || '-'}\n`;
      md += `- **Personality:** ${c.personality || '-'}\n\n`;
    });
  }

  md += `## Storyboard & Production Assets\n\n`;

  project.scenes.forEach((s) => {
    md += `### Scene ${s.sceneNumber}: ${s.title} (${String(s.storyBeat).toUpperCase()})\n\n`;
    md += `**Duration:** ${s.duration}s | **Setting:** ${s.setting || '-'} | **Action:** ${s.action || '-'}\n\n`;

    md += `#### Image Generation Prompt\n`;
    md += `\`\`\`text\n${s.imagePrompt?.assembledPrompt || '(No image prompt generated)'}\n\`\`\`\n`;
    if (s.imagePrompt?.aiEnhancedPrompt) {
      md += `*AI Enhanced Option:*\n\`\`\`text\n${s.imagePrompt.aiEnhancedPrompt}\n\`\`\`\n`;
    }

    md += `\n#### Audio Narration / Script\n`;
    if (s.script) {
      md += `* **Voiceover (${s.script.estimatedDuration.toFixed(1)}s, ${s.script.wordCount} words):** "${s.script.narration}"\n`;
      md += `* **Narration Style:** ${s.script.narrationStyle} (Emotion Intensity: ${s.script.emotionLevel}/10)\n`;
      md += `* **Sound Effects (SFX):** ${s.script.soundEffects.length > 0 ? s.script.soundEffects.join(', ') : 'None'}\n`;
      md += `* **Music Mood:** ${s.script.musicMood || 'None'}\n`;
      md += `* **Transitions:** ${s.script.transition || 'None'}\n`;
    } else {
      md += `*(No script generated)*\n`;
    }

    md += `\n#### Video Motion Prompts\n`;
    if (s.videoPrompt) {
      md += `* **Google Veo 3:**\n  \`\`\`text\n  ${s.videoPrompt.veoPrompt}\n  \`\`\`\n`;
      md += `* **Kling 2.x:**\n  \`\`\`text\n  ${s.videoPrompt.klingPrompt}\n  \`\`\`\n`;
      if (s.videoPrompt.wanLtxPrompt) {
        md += `* **Wan 2.2 / LTX-2.5:**\n  \`\`\`text\n  ${s.videoPrompt.wanLtxPrompt}\n  \`\`\`\n`;
      }
      md += `* **Runway Gen-3:**\n  \`\`\`text\n  ${s.videoPrompt.runwayPrompt}\n  \`\`\`\n`;
      if (s.videoPrompt.generalPrompt) {
        md += `* **Universal Prompt:**\n  \`\`\`text\n  ${s.videoPrompt.generalPrompt}\n  \`\`\`\n`;
      }
      md += `* **Camera motion config:** ${s.videoPrompt.camera.type} shot, ${s.videoPrompt.camera.movement} (${s.videoPrompt.camera.speed})\n`;
      md += `* **Motion Breakdown:**\n`;
      md += `  - 0-3s: ${s.videoPrompt.motionBreakdown.seconds_0_3 || '-'}\n`;
      md += `  - 3-7s: ${s.videoPrompt.motionBreakdown.seconds_3_7 || '-'}\n`;
      md += `  - 7-10s: ${s.videoPrompt.motionBreakdown.seconds_7_10 || '-'}\n`;
    } else {
      md += `*(No video prompt generated)*\n`;
    }

    md += `\n---\n\n`;
  });

  return md;
}

export function exportToScriptText(project: Project): string {
  let text = `MASTER VOICE OVER SCRIPT: ${project.name}\n`;
  text += `==============================================\n\n`;

  let totalTime = 0;
  project.scenes.forEach((s) => {
    const startStr = formatTime(totalTime);
    const endStr = formatTime(totalTime + s.duration);

    text += `[${startStr} - ${endStr}] Scene ${s.sceneNumber}: ${s.title} (${String(s.storyBeat).toUpperCase()})\n`;
    if (s.script) {
      text += `NARRATION: "${s.script.narration}"\n`;
      text += `STYLE: ${s.script.narrationStyle} | EMOTION: ${s.script.emotionLevel}/10\n`;
      text += `SOUND EFFECTS: ${s.script.soundEffects.join(', ')}\n`;
    } else {
      text += `NARRATION: (No narration written)\n`;
    }
    text += `----------------------------------------------\n\n`;

    totalTime += s.duration;
  });

  return text;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}
