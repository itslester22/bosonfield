import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useProjectStore } from '../store/useProjectStore';
import { useCharacterStore } from '../store/useCharacterStore';
import { usePresetStore } from '../store/usePresetStore';
import { useUIStore } from '../store/useUIStore';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Select } from '../components/common/Select';
import { Badge } from '../components/common/Badge';
import { Chip } from '../components/common/Chip';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { CopyButton } from '../components/common/CopyButton';
import { RefreshCw, Sparkles, Copy, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { aiClient } from '../api/client';
import { assembleImagePrompt } from '../utils/promptAssembler';
import { ImagePrompt } from '../types/prompt';

export const ImagePromptStudioPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeProject, loadProjectById, updateScene, updateProject } = useProjectStore();
  const { characters, loadCharacters } = useCharacterStore();
  const { activeSceneIndex, setActiveSceneIndex, setActiveProjectId, setActivePage } = useUIStore();
  const {
    shotTypes,
    cameraMovements,
    lightingPresets,
    stylePresets,
    moods,
    negativePromptModules,
    aspectRatios,
    customModifiers,
    addCustomModifier,
    deleteCustomModifier,
  } = usePresetStore();

  const [isGenerating, setIsGenerating] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);

  // Custom modifier input state
  const [newModifier, setNewModifier] = useState('');

  // Selected prompt builder settings
  const [selectedStyleId, setSelectedStyleId] = useState('cinematic');
  const [selectedMoodId, setSelectedMoodId] = useState('mysterious');
  const [selectedModifiers, setSelectedModifiers] = useState<string[]>([]);
  const [activeNegModules, setActiveNegModules] = useState<string[]>(['general_quality', 'anatomy', 'unwanted_elements']);
  const [targetGenerator, setTargetGenerator] = useState<'general' | 'gemini' | 'midjourney' | 'flux'>('general');
  const [selectedAspectRatio, setSelectedAspectRatio] = useState('9:16');

  useEffect(() => {
    if (activeProject) {
      const defaultAspect = activeProject.platform === 'youtube' ? '16:9' : '9:16';
      setSelectedAspectRatio(activeProject.aspectRatio || defaultAspect);
    }
  }, [activeProject]);

  const handleAspectChange = async (aspect: string) => {
    setSelectedAspectRatio(aspect);
    if (activeProject) {
      await updateProject(activeProject.id, {
        aspectRatio: aspect
      });
      toast.success(`Aspect ratio updated to ${aspect}`);
    }
  };

  useEffect(() => {
    if (projectId) {
      loadProjectById(projectId);
      loadCharacters();
      setActiveProjectId(projectId);
      setActivePage('images');
    }
  }, [projectId, loadProjectById, loadCharacters, setActiveProjectId, setActivePage]);

  if (!activeProject) {
    return <LoadingSpinner label="Loading prompt builder..." />;
  }

  const scenes = activeProject.scenes || [];
  const selectedScene = scenes[activeSceneIndex] || scenes[0];

  // Helper to compile final negative prompt text
  const getNegativePromptText = (): string => {
    const list: string[] = [];
    activeNegModules.forEach((mod) => {
      const words = negativePromptModules[mod as keyof typeof negativePromptModules];
      if (words) {
        list.push(...words);
      }
    });
    return list.join(', ');
  };

  // Compile prompt snippets in real-time
  const getAssembledSnippet = (): string => {
    if (!selectedScene) return '';

    // Get linked character snippet
    const projectChars = characters.filter((c) => activeProject.characterIds.includes(c.id));
    const charSnippets = projectChars.map((c) => c.promptSnippet).join(', ');

    // Style preset prompt
    const styleText = stylePresets.find((s) => s.id === selectedStyleId)?.promptText || '';
    
    // Mood keywords
    const moodKeywords = moods.find((m) => m.id === selectedMoodId)?.keywords || '';

    return assembleImagePrompt({
      characterSnippet: charSnippets,
      setting: selectedScene.setting,
      action: selectedScene.action,
      camera: selectedScene.camera,
      lighting: selectedScene.lighting,
      stylePresetText: styleText,
      moodKeywords,
      modifiers: selectedModifiers,
      aspectRatio: selectedAspectRatio,
    });
  };

  const handleToggleModifier = (mod: string) => {
    setSelectedModifiers((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  };

  const handleAddCustomMod = async () => {
    const clean = newModifier.trim();
    if (!clean) return;
    await addCustomModifier(clean);
    setSelectedModifiers((prev) => [...prev, clean]);
    setNewModifier('');
    toast.success(`Added custom modifier: "${clean}"`);
  };

  const handleGeneratePrompt = async () => {
    if (!selectedScene) return;

    setIsGenerating(true);
    toast.loading('AI prompt director is constructing image weights...');

    const projectChars = characters.filter((c) => activeProject.characterIds.includes(c.id));
    const charSnippets = projectChars.map((c) => c.promptSnippet).join(', ');
    // Gather reference images from all linked characters (first image of first char with images)
    const charImages = projectChars.find((c) => c.referenceImages?.length)?.referenceImages;
    const styleText = stylePresets.find((s) => s.id === selectedStyleId)?.promptText || '';
    const moodKeywords = moods.find((m) => m.id === selectedMoodId)?.keywords || '';

    // Get previous scene's prompt for asset and clothing continuity
    const prevScene = activeSceneIndex > 0 ? scenes[activeSceneIndex - 1] : null;
    const prevPromptText = prevScene?.imagePrompt?.assembledPrompt || undefined;

    try {
      const generated = await aiClient.generateImagePrompt({
        sceneNumber: selectedScene.sceneNumber,
        sceneBeat: selectedScene.storyBeat,
        sceneDescription: selectedScene.description,
        setting: selectedScene.setting,
        action: selectedScene.action,
        mood: selectedScene.mood || moodKeywords,
        cameraConfig: `${selectedScene.camera.shotType} framing shot, ${selectedScene.camera.angle} angle`,
        lightingConfig: `${selectedScene.lighting.setup} setup, color grade: ${selectedScene.lighting.colorGrade}`,
        stylePreset: styleText,
        characterSnippet: charSnippets,
        characterImages: charImages,
        customModifiers: selectedModifiers,
        negativePrompt: getNegativePromptText(),
        aspectRatio: selectedAspectRatio,
        previousScenePrompt: prevPromptText,
      });

      const nextPrompt: ImagePrompt = {
        id: `imgp_${Date.now()}`,
        sceneId: selectedScene.id,
        ...generated,
        assembledPrompt: generated.assembledPrompt || getAssembledSnippet(),
        createdAt: new Date(),
      };

      await updateScene(activeProject.id, selectedScene.id, {
        imagePrompt: nextPrompt,
      });

      toast.dismiss();
      toast.success('Generated image prompt successfully!');
    } catch (err: any) {
      toast.dismiss();
      console.error(err);
      toast.error('Failed to generate image prompt.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Seq/batch generate all 6 scene prompts
  const handleBatchGenerate = async () => {
    setIsBatchGenerating(true);
    toast.loading('Generating all 6 scene prompts in sequence...');
    
    try {
      const projectChars = characters.filter((c) => activeProject.characterIds.includes(c.id));
      const charSnippets = projectChars.map((c) => c.promptSnippet).join(', ');
      const charImages = projectChars.find((c) => c.referenceImages?.length)?.referenceImages;
      const styleText = stylePresets.find((s) => s.id === selectedStyleId)?.promptText || '';
      const moodKeywords = moods.find((m) => m.id === selectedMoodId)?.keywords || '';

      const updatedScenes = [...scenes];

      for (let i = 0; i < scenes.length; i++) {
        const s = scenes[i];
        
        // Retrieve previously compiled scene's prompt in the sequence
        const prevPromptText = i > 0 ? updatedScenes[i - 1]?.imagePrompt?.assembledPrompt : undefined;

        const generated = await aiClient.generateImagePrompt({
          sceneNumber: s.sceneNumber,
          sceneBeat: s.storyBeat,
          sceneDescription: s.description,
          setting: s.setting,
          action: s.action,
          mood: s.mood || moodKeywords,
          cameraConfig: `${s.camera.shotType} framing shot, ${s.camera.angle} angle`,
          lightingConfig: `${s.lighting.setup} setup, color grade: ${s.lighting.colorGrade}`,
          stylePreset: styleText,
          characterSnippet: charSnippets,
          characterImages: charImages,
          customModifiers: selectedModifiers,
          negativePrompt: getNegativePromptText(),
          aspectRatio: selectedAspectRatio,
          previousScenePrompt: prevPromptText,
        });

        const nextPrompt: ImagePrompt = {
          id: `imgp_${Date.now()}_${i}`,
          sceneId: s.id,
          ...generated,
          assembledPrompt: generated.assembledPrompt || assembleImagePrompt({
            characterSnippet: charSnippets,
            setting: s.setting,
            action: s.action,
            camera: s.camera,
            lighting: s.lighting,
            stylePresetText: styleText,
            moodKeywords,
            modifiers: selectedModifiers,
          }),
          createdAt: new Date(),
        };

        updatedScenes[i] = {
          ...s,
          imagePrompt: nextPrompt,
        };
      }

      await updateProject(activeProject.id, { scenes: updatedScenes });
      toast.dismiss();
      toast.success('Batch prompt generation completed for all 6 scenes!');
    } catch (err: any) {
      toast.dismiss();
      console.error(err);
      toast.error('Failed to complete batch generation.');
    } finally {
      setIsBatchGenerating(false);
    }
  };

  const handleEnhancePrompt = async () => {
    if (!selectedScene?.imagePrompt) return;
    
    setIsEnhancing(true);
    toast.loading('AI prompt designer is polishing weights...');
    
    try {
      const currentPromptText = selectedScene.imagePrompt.assembledPrompt;
      const enhanced = await aiClient.enhancePromptText(currentPromptText);
      
      const nextPrompt = {
        ...selectedScene.imagePrompt,
        aiEnhancedPrompt: enhanced,
      };

      await updateScene(activeProject.id, selectedScene.id, {
        imagePrompt: nextPrompt,
      });

      toast.dismiss();
      toast.success('AI prompt enhanced successfully!');
    } catch (err) {
      toast.dismiss();
      console.error(err);
      toast.error('Failed to enhance prompt.');
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleToggleNegModule = (mod: string) => {
    setActiveNegModules((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  };

  const currentAssembledText = getAssembledSnippet();
  const negativePromptText = getNegativePromptText();

  return (
    <div className="animate-fade-in flex flex-col gap-lg w-full" style={{ paddingBottom: 'var(--space-2xl)' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-md)' }}>
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)' }}>🖼️ Image Prompt Studio</h2>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
            Assemble cinematic visual prompts scene-by-scene using characters, modifiers, styles, and aspect ratios.
          </span>
        </div>
        
        <Button variant="secondary" onClick={handleBatchGenerate} disabled={isBatchGenerating}>
          {isBatchGenerating ? <RefreshCw className="animate-spin" size={14} /> : <Sparkles size={14} style={{ marginRight: '4px' }} />}
          Batch Generate All Scene Prompts
        </Button>
      </div>

      {/* Navigation scene selector */}
      <div style={{ display: 'flex', gap: 'var(--space-sm)', overflowX: 'auto' }}>
        {scenes.map((s, idx) => (
          <Button
            key={s.id}
            variant={idx === activeSceneIndex ? 'primary' : 'secondary'}
            onClick={() => setActiveSceneIndex(idx)}
            size="sm"
          >
            Scene {s.sceneNumber}
          </Button>
        ))}
      </div>

      {/* Main split dashboard grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 'var(--space-xl)', alignItems: 'flex-start' }}>
        {/* Left Options Picker */}
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <h3 style={{ fontSize: 'var(--text-base)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)' }}>
            Modular Layer Configuration
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--space-md)' }}>
            <Select
              label="Visual Style Preset"
              value={selectedStyleId}
              onChange={(e) => setSelectedStyleId(e.target.value)}
              options={stylePresets.map((s) => ({ value: s.id, label: s.label }))}
            />

            <Select
              label="Atmospheric Mood"
              value={selectedMoodId}
              onChange={(e) => setSelectedMoodId(e.target.value)}
              options={moods.map((m) => ({ value: m.id, label: m.label }))}
            />

            <Select
              label="Aspect Ratio Override"
              value={selectedAspectRatio}
              onChange={(e) => handleAspectChange(e.target.value)}
              options={aspectRatios.map((a) => ({ value: a.id, label: `${a.icon} ${a.label}` }))}
            />
          </div>

          {/* Custom Modifiers Picker */}
          <div>
            <label style={{ fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)', display: 'block', marginBottom: 'var(--space-xs)' }}>
              Modifiers & Keywords
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: 'var(--space-sm)' }}>
              {/* Built-in default keywords */}
              {['masterpiece', 'cinematic lighting', 'volumetric fog', '35mm still', 'sharp focus', 'film grain', '8k resolution', 'highly detailed'].map((mod) => {
                const isSel = selectedModifiers.includes(mod);
                return (
                  <Chip
                    key={mod}
                    label={mod}
                    selected={isSel}
                    onClick={() => handleToggleModifier(mod)}
                  />
                );
              })}

              {/* Custom ones */}
              {customModifiers.map((mod) => {
                const isSel = selectedModifiers.includes(mod);
                return (
                  <Chip
                    key={mod}
                    label={mod}
                    selected={isSel}
                    onClick={() => handleToggleModifier(mod)}
                    onDelete={() => deleteCustomModifier(mod)}
                  />
                );
              })}
            </div>

            {/* Add custom modifiers input */}
            <div style={{ display: 'flex', gap: 'var(--space-xs)' }}>
              <input
                type="text"
                placeholder="Add custom keyword modifier..."
                value={newModifier}
                onChange={(e) => setNewModifier(e.target.value)}
                style={{
                  flex: 1,
                  padding: '6px 12px',
                  backgroundColor: 'var(--bg-tertiary)',
                  border: '1px solid var(--border-default)',
                  borderRadius: 'var(--radius-sm)',
                  color: 'var(--text-primary)',
                  fontSize: 'var(--text-xs)',
                  outline: 'none',
                }}
              />
              <Button size="sm" onClick={handleAddCustomMod}>
                <Plus size={12} />
              </Button>
            </div>
          </div>

          {/* Negative prompt modules */}
          <div>
            <label style={{ fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)', display: 'block', marginBottom: 'var(--space-xs)' }}>
              Negative Filter Modules
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {Object.keys(negativePromptModules).map((modKey) => {
                const label = modKey.replace('_', ' ');
                const isSel = activeNegModules.includes(modKey);
                return (
                  <Chip
                    key={modKey}
                    label={label}
                    selected={isSel}
                    onClick={() => handleToggleNegModule(modKey)}
                  />
                );
              })}
            </div>
          </div>
        </Card>

        {/* Right Output Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          {/* Live Compiled Prompt Preview */}
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
            <h3 style={{ fontSize: 'var(--text-base)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)', margin: 0 }}>
              Live Compiled Prompt
            </h3>
            
            <div
              style={{
                backgroundColor: 'var(--bg-primary)',
                padding: 'var(--space-md)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-subtle)',
                fontSize: 'var(--text-sm)',
                lineHeight: 1.5,
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-mono)',
                minHeight: '80px',
              }}
            >
              {currentAssembledText}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--text-muted)' }}>
              <span>Rough Token Estimate: <strong>{Math.ceil(currentAssembledText.split(/\s+/).length * 1.3)} tokens</strong></span>
              <CopyButton text={currentAssembledText} label="Assembled prompt" size="sm" />
            </div>

            <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'var(--space-xs)' }}>
              <Button variant="primary" onClick={handleGeneratePrompt} disabled={isGenerating} fullWidth>
                {isGenerating ? <RefreshCw className="animate-spin" size={14} /> : <Sparkles size={14} style={{ marginRight: '6px' }} />}
                Generate Smart Prompt
              </Button>
            </div>
          </Card>

          {/* AI Refined Prompt */}
          {selectedScene?.imagePrompt && (
            <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)' }}>
                <h3 style={{ fontSize: 'var(--text-base)', margin: 0 }}>AI Structured Prompt</h3>
                <Badge variant="success">Completed</Badge>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                <div><strong>Character layer:</strong> {selectedScene.imagePrompt.characterSnippet}</div>
                <div><strong>Setting details:</strong> {selectedScene.imagePrompt.settingDescription}</div>
                <div><strong>Action sequence:</strong> {selectedScene.imagePrompt.actionDescription}</div>
                <div><strong>Assembled layout prompt:</strong></div>
              </div>

              <div
                style={{
                  backgroundColor: 'var(--bg-primary)',
                  padding: 'var(--space-md)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 'var(--text-sm)',
                  lineHeight: 1.5,
                  color: 'var(--text-primary)',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                {selectedScene.imagePrompt.assembledPrompt}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-sm)' }}>
                <CopyButton text={selectedScene.imagePrompt.assembledPrompt} label="Structured Prompt" size="md" />
                <Button variant="secondary" onClick={handleEnhancePrompt} disabled={isEnhancing}>
                  {isEnhancing ? <RefreshCw className="animate-spin" size={12} /> : <Sparkles size={12} style={{ marginRight: '4px' }} />}
                  Enhance Prompt
                </Button>
              </div>

              {/* Enhanced Prompt Display */}
              {selectedScene.imagePrompt.aiEnhancedPrompt && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)', borderTop: '1px solid var(--border-subtle)', paddingTop: 'var(--space-sm)', marginTop: 'var(--space-xs)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-primary)' }}>✨ AI Enhanced Prompt:</strong>
                    <CopyButton text={selectedScene.imagePrompt.aiEnhancedPrompt} label="Enhanced Prompt" size="sm" />
                  </div>
                  <div
                    style={{
                      backgroundColor: 'rgba(124, 92, 252, 0.04)',
                      padding: 'var(--space-md)',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-accent)',
                      fontSize: 'var(--text-xs)',
                      lineHeight: 1.5,
                      color: 'var(--text-primary)',
                    }}
                  >
                    {selectedScene.imagePrompt.aiEnhancedPrompt}
                  </div>
                </div>
              )}
            </Card>
          )}

          {/* Negative Prompt display */}
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Negative Prompt Bundle:</span>
              <CopyButton text={negativePromptText} label="Negative prompt" size="sm" />
            </div>
            <div
              style={{
                backgroundColor: 'var(--bg-primary)',
                padding: 'var(--space-sm) var(--space-md)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-subtle)',
                fontSize: '11px',
                color: 'var(--accent-danger)',
                fontFamily: 'var(--font-mono)',
              }}
            >
              {negativePromptText || 'No negative modules selected.'}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
export default ImagePromptStudioPage;
