import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjectStore } from '../store/useProjectStore';
import { useCharacterStore } from '../store/useCharacterStore';
import { useUIStore } from '../store/useUIStore';
import { usePresetStore } from '../store/usePresetStore';
import { aiClient } from '../api/client';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { Input } from '../components/common/Input';
import { TextArea } from '../components/common/TextArea';
import { Select } from '../components/common/Select';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Sparkles, Play, RefreshCw, Star, MessageSquare } from 'lucide-react';
import { toast } from 'sonner';
import { Idea } from '../types/project';
import { Scene } from '../types/scene';

export const IdeaGeneratorPage: React.FC = () => {
  const { activeProject, projects, updateProject, loadProjects, setActiveProject } = useProjectStore();
  const { characters, loadCharacters } = useCharacterStore();
  const { setActivePage, setActiveProjectId } = useUIStore();
  const { categories, themes, aspectRatios } = usePresetStore();
  const navigate = useNavigate();

  // Selected parameters state
  const [selectedCategory, setSelectedCategory] = useState('comedy');
  const [selectedTheme, setSelectedTheme] = useState('underdog');
  const [toneSerious, setToneSerious] = useState(50);
  const [toneDark, setToneDark] = useState(30);
  const [selectedPlatform, setSelectedPlatform] = useState('tiktok');
  const [selectedAudience, setSelectedAudience] = useState('Gen Z');
  const [selectedCharId, setSelectedCharId] = useState('none');
  const [trendKeywords, setTrendKeywords] = useState('');
  
  // Results state
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedIdeas, setGeneratedIdeas] = useState<Idea[]>([]);
  const [selectedIdeaIdx, setSelectedIdeaIdx] = useState<number | null>(null);

  // Refine state
  const [refineQuery, setRefineQuery] = useState('');
  const [isRefining, setIsRefining] = useState(false);

  // Script Decompiler state
  const [activeTab, setActiveTab] = useState<'generator' | 'decompiler'>('generator');
  const [decompileScriptText, setDecompileScriptText] = useState('');
  const [decompileMode, setDecompileMode] = useState<'decompile_idea' | 'decompile_modify' | 'decompile_storyboard'>('decompile_idea');
  const [decompileModifyText, setDecompileModifyText] = useState('');

  useEffect(() => {
    loadProjects();
    loadCharacters();
    setActivePage('ideas');
    
    // If there is an active project, preload its settings
    if (activeProject) {
      setSelectedCategory(activeProject.category);
      setSelectedTheme(activeProject.theme);
      setToneSerious(activeProject.tone.serious);
      setToneDark(activeProject.tone.dark);
      setSelectedPlatform(activeProject.platform);
    }
  }, [activeProject, loadProjects, loadCharacters, setActivePage]);

  const handleGenerateIdeas = async () => {
    setIsGenerating(true);
    setGeneratedIdeas([]);
    setSelectedIdeaIdx(null);

    const character = characters.find((c) => c.id === selectedCharId);
    const charDesc = character ? `${character.name} (@${character.alias}): ${character.description}. Appearance: ${character.promptSnippet}` : '';

    try {
      const ideas = await aiClient.generateIdeas({
        category: selectedCategory,
        theme: selectedTheme,
        tone: { serious: toneSerious, dark: toneDark },
        platform: selectedPlatform,
        audience: selectedAudience,
        characterDescription: charDesc,
        trendKeywords: trendKeywords,
      });

      if (ideas.length === 0) {
        toast.error('AI returned zero ideas. Please try again.');
      } else {
        setGeneratedIdeas(ideas);
        toast.success(`Generated ${ideas.length} visual concepts!`);
      }
    } catch (err: any) {
      console.error(err);
      toast.error(`Error: ${err.message || 'Failed to generate ideas.'}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRefineIdea = async () => {
    if (selectedIdeaIdx === null || !refineQuery.trim() || isRefining) return;

    setIsRefining(true);
    const idea = generatedIdeas[selectedIdeaIdx];
    const character = characters.find((c) => c.id === selectedCharId);
    
    const contextPrompt = `
You are refining this specific video concept:
Title: ${idea.title}
Concept: ${idea.concept}
Hook line: ${idea.hookLine}
Target Emotion: ${idea.targetEmotion}

The user wants to refine it with this instruction: "${refineQuery}"
${character ? `Keep character @${character.alias} in mind.` : ''}

Output the modified concept in the exact same JSON format:
{
  "ideas": [
    {
      "title": "Refined Title",
      "concept": "Refined Concept description",
      "hookLine": "Refined Hook line",
      "hookScore": 8,
      "targetEmotion": "Refined Emotion target",
      "scenes_preview": ["scene1", "scene2", "scene3", "scene4", "scene5", "scene6"]
    }
  ]
}
`;

    try {
      const response = await aiClient.chat([
        { role: 'system', content: 'You are a creative video consultant.' },
        { role: 'user', content: contextPrompt }
      ], 0.8);

      // Extract JSON
      let cleaned = response.trim();
      if (cleaned.startsWith('```')) {
        const end = cleaned.lastIndexOf('```');
        const start = cleaned.indexOf('\n');
        cleaned = cleaned.substring(start + 1, end).trim();
      }
      const startBrace = cleaned.indexOf('{');
      const endBrace = cleaned.lastIndexOf('}');
      if (startBrace !== -1 && endBrace !== -1) {
        cleaned = cleaned.substring(startBrace, endBrace + 1);
      }
      
      const resJSON = JSON.parse(cleaned);
      const refinedIdea = resJSON.ideas?.[0];
      
      if (refinedIdea) {
        const nextIdeas = [...generatedIdeas];
        nextIdeas[selectedIdeaIdx] = refinedIdea;
        setGeneratedIdeas(nextIdeas);
        setRefineQuery('');
        toast.success('Concept refined successfully!');
      } else {
        toast.error('Refinement failed to produce valid format.');
      }
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to refine concept.');
    } finally {
      setIsRefining(false);
    }
  };

  const handleUseIdea = async (idea: Idea) => {
    let targetProject = activeProject;
    
    if (!targetProject) {
      // Create a draft project if none is active
      const draftId = `proj_${Date.now()}`;
      toast.loading('Initializing new draft project...');
      
      const newProjId = await useProjectStore.getState().addProject({
        name: `Draft: ${idea.title}`,
        description: idea.concept,
        category: selectedCategory,
        theme: selectedTheme,
        tone: { serious: toneSerious, dark: toneDark },
        platform: selectedPlatform as any,
        characterIds: selectedCharId !== 'none' ? [selectedCharId] : [],
        tags: ['draft'],
      });

      toast.dismiss();
      targetProject = await useProjectStore.getState().loadProjectById(newProjId);
    }

    if (!targetProject) {
      toast.error('Failed to assign idea. No project is open.');
      return;
    }

    toast.loading('Decomposing concept into 6 cinematic scenes...');
    const character = characters.find((c) => targetProject!.characterIds.includes(c.id));
    const charSnippet = character ? `${character.name} (@${character.alias}): ${character.promptSnippet}` : '';

    try {
      const generatedScenes = await aiClient.generateStoryboard(idea, charSnippet);
      
      // Update scenes with default configurations seeded
      const finalScenes: Scene[] = targetProject.scenes.map((s, idx) => {
        const incoming = generatedScenes.find((gs) => gs.sceneNumber === idx + 1) || {};
        return {
          ...s,
          title: incoming.title || s.title,
          description: incoming.description || '',
          setting: incoming.setting || '',
          action: incoming.action || '',
          mood: incoming.mood || '',
          camera: {
            ...s.camera,
            ...(incoming.camera || {}),
          },
          lighting: {
            ...s.lighting,
            ...(incoming.lighting || {}),
          },
        };
      });

      // Update project with the idea and generated scenes
      await updateProject(targetProject.id, {
        idea,
        scenes: finalScenes,
        description: idea.concept,
      });

      toast.dismiss();
      toast.success('Storyboard populated successfully!');
      
      // Redirect to storyboard
      setActiveProjectId(targetProject.id);
      setActiveProject(targetProject);
      setActivePage('storyboard');
      navigate(`/project/${targetProject.id}/storyboard`);
    } catch (err: any) {
      toast.dismiss();
      console.error(err);
      toast.error('Failed to generate storyboard scenes.');
    }
  };

  const handleDecompileScript = async () => {
    if (!decompileScriptText.trim()) {
      toast.error('Please paste a script first.');
      return;
    }

    setIsGenerating(true);
    setGeneratedIdeas([]);
    setSelectedIdeaIdx(null);

    const character = characters.find((c) => c.id === selectedCharId);
    const charSnippet = character ? `${character.name} (@${character.alias}): ${character.promptSnippet}` : '';

    try {
      if (decompileMode === 'decompile_storyboard') {
        // Direct script compression to storyboard
        let targetProject = activeProject;
        if (!targetProject) {
          // Initialize a draft project
          const draftId = `proj_${Date.now()}`;
          toast.loading('Initializing new draft project from script...');
          const newProjId = await useProjectStore.getState().addProject({
            name: `Decompiled Script: Storyboard`,
            description: decompileScriptText.slice(0, 160) + '...',
            category: selectedCategory,
            theme: selectedTheme,
            tone: { serious: toneSerious, dark: toneDark },
            platform: selectedPlatform as any,
            characterIds: selectedCharId !== 'none' ? [selectedCharId] : [],
            tags: ['draft'],
          });
          toast.dismiss();
          targetProject = await useProjectStore.getState().loadProjectById(newProjId);
        }

        if (!targetProject) {
          toast.error('Failed to assign storyboard. No project is open.');
          return;
        }

        toast.loading('Compiling script directly into 6 visual scenes...');
        const generatedScenes = await aiClient.decompileScriptToStoryboard({
          scriptText: decompileScriptText,
          characterSnippet: charSnippet
        });

        // Seed default attributes
        const finalScenes: Scene[] = targetProject.scenes.map((s, idx) => {
          const incoming = generatedScenes.find((gs) => gs.sceneNumber === idx + 1) || {};
          return {
            ...s,
            title: incoming.title || s.title,
            description: incoming.description || '',
            setting: incoming.setting || '',
            action: incoming.action || '',
            mood: incoming.mood || '',
            camera: {
              ...s.camera,
              ...(incoming.camera || {}),
            },
            lighting: {
              ...s.lighting,
              ...(incoming.lighting || {}),
            },
          };
        });

        const idea: Idea = {
          title: targetProject.name,
          concept: decompileScriptText.slice(0, 300) + '...',
          hookLine: 'Script decompiled directly.',
          hookScore: 10,
          targetEmotion: 'Decompiled',
          scenes_preview: finalScenes.map((s) => s.title),
        };

        await updateProject(targetProject.id, {
          idea,
          scenes: finalScenes,
          description: decompileScriptText,
        });

        toast.dismiss();
        toast.success('Storyboard mapped directly from script!');

        // Redirect
        setActiveProjectId(targetProject.id);
        setActiveProject(targetProject);
        setActivePage('storyboard');
        navigate(`/project/${targetProject.id}/storyboard`);
      } else {
        // Decompile to Visual Idea or Decompile & Modify
        const modifyInstruction = decompileMode === 'decompile_modify' ? decompileModifyText : undefined;
        toast.loading('Analyzing and decompiling script into creative concepts...');
        const ideas = await aiClient.decompileScriptToIdea({
          scriptText: decompileScriptText,
          modifyInstruction
        });
        toast.dismiss();

        if (ideas.length === 0) {
          toast.error('AI returned zero decompiled ideas. Try again.');
        } else {
          setGeneratedIdeas(ideas);
          toast.success('Script decompiled successfully!');
        }
      }
    } catch (err: any) {
      toast.dismiss();
      console.error(err);
      toast.error(`Decompile failed: ${err.message || 'Error occurred.'}`);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="animate-fade-in flex flex-col gap-lg w-full" style={{ paddingBottom: 'var(--space-2xl)' }}>
      <div style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-md)' }}>
        <h2 style={{ fontSize: 'var(--text-xl)' }}>💡 Creative Director Idea Engine</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginTop: 'var(--space-xs)' }}>
          Brainstorm viral hooks, thematic narratives, and high-retention video outlines.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 'var(--space-xl)', alignItems: 'flex-start' }}>
        {/* Param Inputs Sidebar */}
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
          {/* Tab Selector */}
          <div style={{ display: 'flex', borderBottom: '1px solid var(--border-subtle)', marginBottom: 'var(--space-xs)' }}>
            <button
              onClick={() => setActiveTab('generator')}
              style={{
                flex: 1,
                padding: '10px 0',
                fontSize: 'var(--text-sm)',
                fontWeight: activeTab === 'generator' ? 600 : 500,
                color: activeTab === 'generator' ? 'var(--accent-primary)' : 'var(--text-secondary)',
                borderBottom: activeTab === 'generator' ? '2px solid var(--accent-primary)' : '2px solid transparent',
                background: 'none',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.15s'
              }}
            >
              Creative Director
            </button>
            <button
              onClick={() => setActiveTab('decompiler')}
              style={{
                flex: 1,
                padding: '10px 0',
                fontSize: 'var(--text-sm)',
                fontWeight: activeTab === 'decompiler' ? 600 : 500,
                color: activeTab === 'decompiler' ? 'var(--accent-primary)' : 'var(--text-secondary)',
                borderBottom: activeTab === 'decompiler' ? '2px solid var(--accent-primary)' : '2px solid transparent',
                background: 'none',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.15s'
              }}
            >
              Script Decompiler
            </button>
          </div>

          {activeTab === 'generator' ? (
            <>
              <Select
                label="Video Category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                options={categories.map((c) => ({ value: c.id, label: `${c.icon} ${c.label}` }))}
              />

              <Select
                label="Thematic Narrative"
                value={selectedTheme}
                onChange={(e) => setSelectedTheme(e.target.value)}
                options={themes.map((t) => ({ value: t.id, label: t.label }))}
              />

              <Select
                label="Target Platform"
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value)}
                options={[
                  { value: 'tiktok', label: 'TikTok Video (Vertical 9:16)' },
                  { value: 'youtube_shorts', label: 'YouTube Shorts (Vertical 9:16)' },
                  { value: 'instagram_reels', label: 'Instagram Reels (Vertical 9:16)' },
                  { value: 'youtube', label: 'YouTube Standard (Horizontal 16:9)' },
                ]}
              />

              <Input
                label="Target Audience"
                placeholder="e.g. Gen Z, Tech Professionals, Kids"
                value={selectedAudience}
                onChange={(e) => setSelectedAudience(e.target.value)}
              />

              <Select
                label="Character Cast (Optional)"
                value={selectedCharId}
                onChange={(e) => setSelectedCharId(e.target.value)}
                options={[
                  { value: 'none', label: 'No character assigned' },
                  ...characters.map((c) => ({ value: c.id, label: `${c.name} (@${c.alias})` })),
                ]}
              />

              <Input
                label="Trend / Hashtags (Optional)"
                placeholder="e.g. skeleton warrior dance, cyberpunk aesthetic"
                value={trendKeywords}
                onChange={(e) => setTrendKeywords(e.target.value)}
              />

              {/* Tone Sliders */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)', margin: 'var(--space-xs) 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Serious Tone</span>
                  <strong>{toneSerious}%</strong>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={toneSerious}
                  onChange={(e) => setToneSerious(parseInt(e.target.value))}
                  style={{ accentColor: 'var(--accent-primary)', width: '100%' }}
                />

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)', marginTop: 'var(--space-xs)' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Dark Atmosphere</span>
                  <strong>{toneDark}%</strong>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={toneDark}
                  onChange={(e) => setToneDark(parseInt(e.target.value))}
                  style={{ accentColor: 'var(--accent-primary)', width: '100%' }}
                />
              </div>

              <Button
                variant="primary"
                onClick={handleGenerateIdeas}
                disabled={isGenerating}
                fullWidth
                style={{ marginTop: 'var(--space-sm)' }}
              >
                {isGenerating ? <RefreshCw className="animate-spin" size={16} /> : <Sparkles size={16} />}
                <span style={{ marginLeft: '6px' }}>Generate Ideas</span>
              </Button>
            </>
          ) : (
            <>
              <TextArea
                label="Pasted Script Transcript"
                placeholder="Paste your existing script or narration transcript here..."
                value={decompileScriptText}
                onChange={(e) => setDecompileScriptText(e.target.value)}
                rows={6}
              />

              <Select
                label="Decompilation Mode"
                value={decompileMode}
                onChange={(e: any) => setDecompileMode(e.target.value)}
                options={[
                  { value: 'decompile_idea', label: 'Decompile to Visual Concept' },
                  { value: 'decompile_modify', label: 'Decompile & Re-style' },
                  { value: 'decompile_storyboard', label: 'Direct to Storyboard (6 Scenes)' },
                ]}
              />

              {decompileMode === 'decompile_modify' && (
                <TextArea
                  label="Modification Instructions"
                  placeholder="e.g. make it end with a twist, add more dark humor..."
                  value={decompileModifyText}
                  onChange={(e) => setDecompileModifyText(e.target.value)}
                  rows={2}
                />
              )}

              <Select
                label="Character Cast (Optional)"
                value={selectedCharId}
                onChange={(e) => setSelectedCharId(e.target.value)}
                options={[
                  { value: 'none', label: 'No character assigned' },
                  ...characters.map((c) => ({ value: c.id, label: `${c.name} (@${c.alias})` })),
                ]}
              />

              <Button
                variant="primary"
                onClick={handleDecompileScript}
                disabled={isGenerating || !decompileScriptText.trim()}
                fullWidth
                style={{ marginTop: 'var(--space-sm)' }}
              >
                {isGenerating ? <RefreshCw className="animate-spin" size={16} /> : <Sparkles size={16} />}
                <span style={{ marginLeft: '6px' }}>Decompile Script</span>
              </Button>
            </>
          )}
        </Card>

        {/* Results Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          {isGenerating ? (
            <div style={{ padding: '64px', textAlign: 'center' }}>
              <LoadingSpinner label="AI Creative Director is writing script outlines and hooks..." />
            </div>
          ) : generatedIdeas.length === 0 ? (
            <div
              style={{
                padding: '64px',
                textAlign: 'center',
                border: '1px dashed var(--border-default)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-muted)',
              }}
            >
              <Sparkles size={40} style={{ margin: '0 auto var(--space-md) auto', opacity: 0.3 }} />
              <h4>Idea Engine Ready</h4>
              <p style={{ fontSize: 'var(--text-xs)' }}>Configure settings on the left and hit Generate to view concepts.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
              {generatedIdeas.map((idea, idx) => (
                <Card
                  key={idx}
                  active={idx === selectedIdeaIdx}
                  onClick={() => setSelectedIdeaIdx(idx)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-sm)',
                    padding: 'var(--space-lg)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h4 style={{ fontSize: 'var(--text-base)', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Star size={16} style={{ color: 'var(--accent-warning)', fill: 'var(--accent-warning)' }} />
                      {idea.title}
                    </h4>
                    <Badge variant="primary">Hook Score: {idea.hookScore}/10</Badge>
                  </div>
                  
                  <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>{idea.concept}</p>
                  
                  <div style={{ backgroundColor: 'var(--bg-primary)', padding: 'var(--space-sm) var(--space-md)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--accent-primary)' }}>
                    <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--accent-primary)', textTransform: 'uppercase', display: 'block' }}>Opening Hook (Visual & Audio):</span>
                    <strong style={{ fontSize: 'var(--text-xs)', color: 'var(--text-primary)' }}>"{idea.hookLine}"</strong>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-xs)', fontSize: '11px', color: 'var(--text-muted)' }}>
                    <span>Target Emotion: <strong>{idea.targetEmotion}</strong></span>
                  </div>

                  <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 'var(--space-sm)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {idea.scenes_preview.map((s, sidx) => (
                        <span
                          key={sidx}
                          title={s}
                          style={{
                            width: '18px',
                            height: '18px',
                            borderRadius: '50%',
                            backgroundColor: 'var(--bg-active)',
                            color: 'var(--text-secondary)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '9px',
                            cursor: 'help',
                          }}
                        >
                          {sidx + 1}
                        </span>
                      ))}
                    </div>
                    
                    <Button
                      variant={idx === selectedIdeaIdx ? 'primary' : 'secondary'}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleUseIdea(idea);
                      }}
                      icon={<Play size={12} style={{ marginRight: '4px' }} />}
                      size="sm"
                    >
                      {activeProject ? 'Use & Generate Storyboard' : 'Create Project with Idea'}
                    </Button>
                  </div>
                </Card>
              ))}

              {/* Refinement Panel */}
              {selectedIdeaIdx !== null && (
                <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
                  <h4 style={{ fontSize: 'var(--text-sm)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <MessageSquare size={14} style={{ color: 'var(--accent-primary)' }} />
                    Refine Concept "{generatedIdeas[selectedIdeaIdx].title}"
                  </h4>
                  <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
                    <input
                      type="text"
                      placeholder="e.g. Make it end with a dramatic plot twist, or change the hero weapon to a hammer..."
                      value={refineQuery}
                      onChange={(e) => setRefineQuery(e.target.value)}
                      disabled={isRefining}
                      style={{
                        flex: 1,
                        padding: '10px var(--space-md)',
                        backgroundColor: 'var(--bg-tertiary)',
                        border: '1px solid var(--border-default)',
                        borderRadius: 'var(--radius-sm)',
                        color: 'var(--text-primary)',
                        fontSize: 'var(--text-sm)',
                        outline: 'none',
                      }}
                    />
                    <Button variant="primary" onClick={handleRefineIdea} disabled={!refineQuery.trim() || isRefining}>
                      {isRefining ? <RefreshCw className="animate-spin" size={14} /> : 'Refine'}
                    </Button>
                  </div>
                </Card>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default IdeaGeneratorPage;
