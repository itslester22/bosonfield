import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, Play, RefreshCw, Sparkles, Star, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { buildBeatSequence, createBlankSceneForProject, useProjectStore } from '../store/useProjectStore';
import { useCharacterStore } from '../store/useCharacterStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useUIStore } from '../store/useUIStore';
import { usePresetStore } from '../store/usePresetStore';
import { aiClient } from '../api/client';
import { Idea } from '../types/project';
import { Scene } from '../types/scene';
import { formatCharacterSnippets } from '../utils/promptAssembler';
import { Button } from '../components/common/Button';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const IdeaGeneratorPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeProject, updateProject, loadProjects, addProject, loadProjectById } = useProjectStore();
  const { characters, loadCharacters } = useCharacterStore();
  const { getActiveProvider } = useSettingsStore();
  const { setActivePage, setActiveProjectId } = useUIStore();
  const { categories, themes } = usePresetStore();

  const [activeTab, setActiveTab] = useState<'generator' | 'decompiler'>('generator');
  const [selectedCategory, setSelectedCategory] = useState('scifi');
  const [selectedTheme, setSelectedTheme] = useState('underdog');
  const [toneSerious, setToneSerious] = useState(55);
  const [toneDark, setToneDark] = useState(35);
  const [selectedPlatform, setSelectedPlatform] = useState('youtube_shorts');
  const [selectedAudience, setSelectedAudience] = useState('General audience');
  const [selectedCharIds, setSelectedCharIds] = useState<string[]>([]);
  const [sceneCount, setSceneCount] = useState(6);
  const [trendKeywords, setTrendKeywords] = useState('');

  const [decompileScriptText, setDecompileScriptText] = useState('');
  const [decompileMode, setDecompileMode] = useState<'decompile_idea' | 'decompile_modify' | 'decompile_storyboard'>('decompile_idea');
  const [decompileModifyText, setDecompileModifyText] = useState('');
  const [saveTarget, setSaveTarget] = useState<'new' | 'active'>('new');

  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedIdeas, setGeneratedIdeas] = useState<Idea[]>([]);
  const [selectedIdeaIdx, setSelectedIdeaIdx] = useState<number | null>(null);
  const [refineQuery, setRefineQuery] = useState('');
  const [isRefining, setIsRefining] = useState(false);

  useEffect(() => {
    loadProjects();
    loadCharacters();
    setActivePage('ideas');
    if (activeProject) {
      setSelectedCategory(activeProject.category);
      setSelectedTheme(activeProject.theme);
      setToneSerious(activeProject.tone.serious);
      setToneDark(activeProject.tone.dark);
      setSelectedPlatform(activeProject.platform);
      setSelectedCharIds(activeProject.characterIds || []);
    }
  }, [activeProject, loadProjects, loadCharacters, setActivePage]);

  const activeProvider = getActiveProvider();
  const missingKey =
    activeProvider &&
    activeProvider.id !== 'ollama' &&
    activeProvider.id !== '9router' &&
    !activeProvider.apiKey?.trim();
  const missingModel = activeProvider && !activeProvider.model?.trim();
  const missingSetup = Boolean(missingKey || missingModel);

  const selectedCharacters = characters.filter((c) => selectedCharIds.includes(c.id));
  const multiCharDesc = formatCharacterSnippets(selectedCharacters);
  const multiCharImages = selectedCharacters.flatMap((c) => c.referenceImages || []).slice(0, 3);

  const toggleChar = (id: string) => {
    setSelectedCharIds((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const handleGenerateIdeas = async () => {
    setIsGenerating(true);
    setGeneratedIdeas([]);
    setSelectedIdeaIdx(null);
    try {
      const ideas = await aiClient.generateIdeas({
        category: selectedCategory,
        theme: selectedTheme,
        tone: { serious: toneSerious, dark: toneDark },
        platform: selectedPlatform,
        audience: selectedAudience,
        characterDescription: multiCharDesc,
        trendKeywords,
      });
      if (!ideas.length) {
        toast.error('AI returned no ideas. Try adjusting your inputs.');
      } else {
        setGeneratedIdeas(ideas);
        setSelectedIdeaIdx(0);
        toast.success(`Generated ${ideas.length} concepts.`);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate ideas.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRefineIdea = async () => {
    if (selectedIdeaIdx === null || !refineQuery.trim() || isRefining) return;
    setIsRefining(true);
    const idea = generatedIdeas[selectedIdeaIdx];
    try {
      const response = await aiClient.chat(
        [
          { role: 'system', content: 'You are a creative video consultant. Return raw JSON only.' },
          {
            role: 'user',
            content: `Refine this video concept:\nTitle: ${idea.title}\nConcept: ${idea.concept}\nHook: ${idea.hookLine}\nEmotion: ${idea.targetEmotion}\n\nChange request: "${refineQuery}"\n\nReturn JSON:\n{"ideas":[{"title":"","concept":"","hookLine":"","hookScore":8,"targetEmotion":"","scenes_preview":["","","","","",""]}]}`,
          },
        ],
        0.75
      );
      let cleaned = response.trim();
      if (cleaned.startsWith('```')) {
        cleaned = cleaned.slice(cleaned.indexOf('\n') + 1, cleaned.lastIndexOf('```')).trim();
      }
      const s = cleaned.indexOf('{');
      const e = cleaned.lastIndexOf('}');
      if (s !== -1 && e !== -1) cleaned = cleaned.slice(s, e + 1);
      const parsed = JSON.parse(cleaned);
      const refined = parsed.ideas?.[0];
      if (refined) {
        setGeneratedIdeas((prev) => prev.map((it, i) => (i === selectedIdeaIdx ? refined : it)));
        setRefineQuery('');
        toast.success('Concept refined.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to refine concept.');
    } finally {
      setIsRefining(false);
    }
  };

  const ensureProject = async (title: string, description: string) => {
    if (activeProject && saveTarget === 'active') return activeProject;
    const newId = await addProject({
      name: title,
      description,
      category: selectedCategory,
      theme: selectedTheme,
      tone: { serious: toneSerious, dark: toneDark },
      platform: selectedPlatform as any,
      aspectRatio: selectedPlatform === 'youtube' ? '16:9' : '9:16',
      characterIds: selectedCharIds,
      tags: [selectedPlatform, selectedCategory],
      sceneCount,
    });
    return loadProjectById(newId);
  };

  const handleUseIdea = async (idea: Idea) => {
    const toastId = toast.loading(`Building ${sceneCount}-scene storyboard…`);
    try {
      const target = await ensureProject(idea.title, idea.concept);
      if (!target) throw new Error('Could not initialize project.');

      const projectChars = characters.filter((c) => (target.characterIds || selectedCharIds).includes(c.id));
      const charSnippet = formatCharacterSnippets(projectChars);
      const charImgs = projectChars.flatMap((c) => c.referenceImages || []).slice(0, 3);
      const beats = buildBeatSequence(sceneCount);

      const generatedScenes = await aiClient.generateStoryboard(idea, charSnippet, charImgs, {
        sceneCount,
        aspectRatio: target.aspectRatio || (selectedPlatform === 'youtube' ? '16:9' : '9:16'),
      });
      const finalScenes: Scene[] = Array.from({ length: sceneCount }, (_, idx) => {
        const sceneNum = idx + 1;
        const base =
          target.scenes[idx] ||
          createBlankSceneForProject(target.id, sceneNum, beats[idx] || 'rising_action', 10);
        const incoming =
          generatedScenes.find((gs) => Number(gs.sceneNumber) === sceneNum) ||
          generatedScenes[idx] ||
          {};
        return {
          ...base,
          sceneNumber: sceneNum,
          storyBeat: incoming.storyBeat || beats[idx] || base.storyBeat,
          title: incoming.title || base.title,
          description: incoming.description || '',
          setting: incoming.setting || '',
          action: incoming.action || '',
          mood: incoming.mood || '',
          camera: { ...base.camera, ...(incoming.camera || {}) },
          lighting: { ...base.lighting, ...(incoming.lighting || {}) },
        };
      });

      await updateProject(
        target.id,
        { idea, scenes: finalScenes, description: idea.concept, characterIds: selectedCharIds.length ? selectedCharIds : target.characterIds },
        { immediate: true }
      );
      // Reload fresh updated project so Scene Studio never receives stale pre-update state
      await loadProjectById(target.id);
      setActiveProjectId(target.id);
      setActivePage('studio');
      toast.success('Storyboard ready!', { id: toastId });
      navigate(`/project/${target.id}/studio`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to populate storyboard.', { id: toastId });
    }
  };

  const handleDecompileScript = async () => {
    if (!decompileScriptText.trim()) {
      toast.error('Paste a script first.');
      return;
    }
    setIsGenerating(true);
    setGeneratedIdeas([]);
    setSelectedIdeaIdx(null);

    try {
      if (decompileMode === 'decompile_storyboard') {
        const toastId = toast.loading(`Mapping script directly into ${sceneCount} scenes…`);
        const target = await ensureProject('Decompiled Script', decompileScriptText.slice(0, 200));
        if (!target) throw new Error('Could not initialize project.');

        const beats = buildBeatSequence(sceneCount);
        const generatedScenes = await aiClient.decompileScriptToStoryboard({
          scriptText: decompileScriptText,
          characterSnippet: multiCharDesc,
          sceneCount,
        });

        const finalScenes: Scene[] = Array.from({ length: sceneCount }, (_, idx) => {
          const sceneNum = idx + 1;
          const base =
            target.scenes[idx] ||
            createBlankSceneForProject(target.id, sceneNum, beats[idx] || 'rising_action', 10);
          const incoming =
            generatedScenes.find((gs) => Number(gs.sceneNumber) === sceneNum) ||
            generatedScenes[idx] ||
            {};
          return {
            ...base,
            sceneNumber: sceneNum,
            storyBeat: incoming.storyBeat || beats[idx] || base.storyBeat,
            title: incoming.title || base.title,
            description: incoming.description || '',
            setting: incoming.setting || '',
            action: incoming.action || '',
            mood: incoming.mood || '',
            camera: { ...base.camera, ...(incoming.camera || {}) },
            lighting: { ...base.lighting, ...(incoming.lighting || {}) },
          };
        });

        const idea: Idea = {
          title: target.name,
          concept: decompileScriptText.slice(0, 280),
          hookLine: 'Decompiled from existing script.',
          hookScore: 9,
          targetEmotion: 'Story-driven',
          scenes_preview: finalScenes.map((s) => s.title),
        };

        await updateProject(target.id, { idea, scenes: finalScenes, description: decompileScriptText }, { immediate: true });
        await loadProjectById(target.id);
        setActiveProjectId(target.id);
        setActivePage('studio');
        toast.success('Script mapped into Scene Studio!', { id: toastId });
        navigate(`/project/${target.id}/studio`);
      } else {
        const ideas = await aiClient.decompileScriptToIdea({
          scriptText: decompileScriptText,
          modifyInstruction: decompileMode === 'decompile_modify' ? decompileModifyText : undefined,
        });
        setGeneratedIdeas(ideas);
        if (ideas.length) setSelectedIdeaIdx(0);
        toast.success('Script decompiled into concepts.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Decompile failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div>
        <h2 className="font-display" style={{ margin: '0 0 4px', fontSize: '1.4rem' }}>
          Idea & Script Decompiler
        </h2>
        <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-secondary)' }}>
          Generate fresh {sceneCount}-scene concepts or paste an existing script and jump straight into Scene Studio.
        </p>
      </div>

      {missingSetup && (
        <div className="bf-banner bf-banner-warn">
          <span>
            {missingKey && missingModel
              ? <>No API key or Model ID configured for <strong>{activeProvider.name}</strong>. Add them in Settings to generate ideas.</>
              : missingModel
              ? <>No Model ID configured for <strong>{activeProvider.name}</strong>. Enter one in Settings to generate ideas.</>
              : <>No API key configured for <strong>{activeProvider.name}</strong>. Add a free Gemini key in Settings to generate ideas.</>}
          </span>
          <Button variant="secondary" size="sm" icon={<KeyRound size={13} />} onClick={() => navigate('/settings')}>
            {missingKey ? 'Configure Key' : 'Open Settings'}
          </Button>
        </div>
      )}

      <div className="studio-split-grid">
        {/* Controls */}
        <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', background: 'var(--bg-primary)', padding: '4px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
            <button
              type="button"
              onClick={() => setActiveTab('generator')}
              className={`bf-btn bf-btn-sm ${activeTab === 'generator' ? 'bf-btn-primary' : 'bf-btn-ghost'}`}
            >
              Creative Director
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('decompiler')}
              className={`bf-btn bf-btn-sm ${activeTab === 'decompiler' ? 'bf-btn-primary' : 'bf-btn-ghost'}`}
            >
              Script Decompiler
            </button>
          </div>

          {activeTab === 'generator' ? (
            <>
              <div className="studio-form-row">
                <div>
                  <label className="bf-label" htmlFor="ig-cat">Category</label>
                  <select id="ig-cat" className="bf-select" value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="bf-label" htmlFor="ig-theme">Theme</label>
                  <select id="ig-theme" className="bf-select" value={selectedTheme} onChange={(e) => setSelectedTheme(e.target.value)}>
                    {themes.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="studio-form-row">
                <div>
                  <label className="bf-label" htmlFor="ig-plat">Platform</label>
                  <select id="ig-plat" className="bf-select" value={selectedPlatform} onChange={(e) => setSelectedPlatform(e.target.value)}>
                    <option value="youtube_shorts">YouTube Shorts (9:16)</option>
                    <option value="tiktok">TikTok (9:16)</option>
                    <option value="instagram_reels">Instagram Reels (9:16)</option>
                    <option value="youtube">YouTube (16:9)</option>
                  </select>
                </div>
                <div>
                  <label className="bf-label" htmlFor="ig-aud">Audience</label>
                  <input id="ig-aud" className="bf-input" value={selectedAudience} onChange={(e) => setSelectedAudience(e.target.value)} />
                </div>
              </div>

              <div>
                <label className="bf-label" htmlFor="ig-kw">Keywords / Twist (Optional)</label>
                <input id="ig-kw" className="bf-input" placeholder="e.g. rainy alley, twist ending, miniature world" value={trendKeywords} onChange={(e) => setTrendKeywords(e.target.value)} />
              </div>

              <div className="studio-form-row">
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                    <span>Serious</span><strong>{toneSerious}%</strong>
                  </div>
                  <input type="range" min="0" max="100" value={toneSerious} onChange={(e) => setToneSerious(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--accent-primary)' }} />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                    <span>Dark</span><strong>{toneDark}%</strong>
                  </div>
                  <input type="range" min="0" max="100" value={toneDark} onChange={(e) => setToneDark(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--accent-primary)' }} />
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="bf-label" htmlFor="ig-script">Paste Script / Narration</label>
                <textarea
                  id="ig-script"
                  className="bf-textarea"
                  rows={6}
                  placeholder="Paste your voiceover transcript or rough story draft…"
                  value={decompileScriptText}
                  onChange={(e) => setDecompileScriptText(e.target.value)}
                />
              </div>

              <div>
                <label className="bf-label" htmlFor="ig-mode">Output Mode</label>
                <select id="ig-mode" className="bf-select" value={decompileMode} onChange={(e) => setDecompileMode(e.target.value as any)}>
                  <option value="decompile_idea">Extract Visual Concept</option>
                  <option value="decompile_modify">Extract & Re-style</option>
                  <option value="decompile_storyboard">Map Directly to {sceneCount} Scenes</option>
                </select>
              </div>

              {decompileMode === 'decompile_modify' && (
                <div>
                  <label className="bf-label" htmlFor="ig-mod">Style / Twist Instructions</label>
                  <textarea id="ig-mod" className="bf-textarea" rows={2} value={decompileModifyText} onChange={(e) => setDecompileModifyText(e.target.value)} />
                </div>
              )}
            </>
          )}

          <div>
            <span className="bf-label">Scenes per Project</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {[3, 4, 6, 8, 10, 12].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSceneCount(n)}
                  className={`bf-pill font-mono ${sceneCount === n ? 'bf-pill-amber' : ''}`}
                  style={{ cursor: 'pointer', padding: '5px 10px', fontSize: '12px' }}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Multi-character selector */}
          {characters.length > 0 && (
            <div>
              <span className="bf-label">Include Cast (Optional)</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {characters.map((c) => {
                  const selected = selectedCharIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleChar(c.id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '5px 10px',
                        borderRadius: '9999px',
                        fontSize: '12px',
                        border: `1px solid ${selected ? 'var(--accent-primary)' : 'var(--border-default)'}`,
                        backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-tertiary)',
                        color: selected ? 'var(--accent-primary)' : 'var(--text-secondary)',
                        cursor: 'pointer',
                      }}
                    >
                      <UserCheck size={12} /> {c.name} (@{c.alias})
                    </button>
                  );
                })}
              </div>
              {multiCharImages.length > 0 && (
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Up to {multiCharImages.length} reference image(s) will be sent with vision-capable models.
                </div>
              )}
            </div>
          )}

          {/* Save Target selector when a project is currently active */}
          {activeProject && (
            <div>
              <label className="bf-label" htmlFor="ig-target">Save Result To</label>
              <select
                id="ig-target"
                className="bf-select"
                value={saveTarget}
                onChange={(e) => setSaveTarget(e.target.value as 'new' | 'active')}
              >
                <option value="new">Create New Project (recommended)</option>
                <option value="active">Overwrite Active Project: {activeProject.name}</option>
              </select>
            </div>
          )}

          <Button
            variant="primary"
            fullWidth
            icon={isGenerating ? <RefreshCw size={15} /> : <Sparkles size={15} />}
            onClick={activeTab === 'generator' ? handleGenerateIdeas : handleDecompileScript}
            disabled={isGenerating}
          >
            {isGenerating
              ? 'Generating…'
              : activeTab === 'generator'
              ? 'Generate 3 Concepts'
              : decompileMode === 'decompile_storyboard'
              ? `Build ${sceneCount}-Scene Project`
              : 'Decompile Script'}
          </Button>
        </div>

        {/* Results */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {isGenerating ? (
            <div className="bf-panel" style={{ padding: '48px 20px' }}>
              <LoadingSpinner label="Drafting visual hooks and scene arcs…" />
            </div>
          ) : generatedIdeas.length === 0 ? (
            <div className="bf-panel" style={{ textAlign: 'center', padding: '54px 20px', borderStyle: 'dashed', color: 'var(--text-muted)' }}>
              <Sparkles size={28} style={{ marginBottom: '10px', opacity: 0.45 }} />
              <div style={{ fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Ready to brainstorm
              </div>
              <div style={{ fontSize: '12.5px' }}>
                Generated concepts appear here with hook scores and one-click storyboard creation.
              </div>
            </div>
          ) : (
            <>
              {generatedIdeas.map((idea, idx) => (
                <div
                  key={idx}
                  className={`glass-card ${idx === selectedIdeaIdx ? 'active' : ''}`}
                  onClick={() => setSelectedIdeaIdx(idx)}
                  style={{ padding: '16px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '10px' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h3 className="font-display" style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Star size={15} style={{ color: 'var(--accent-primary)', fill: 'var(--accent-primary)' }} />
                      {idea.title}
                    </h3>
                    <span className="bf-pill bf-pill-amber">Hook {idea.hookScore}/10</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {idea.concept}
                  </p>
                  <div style={{ padding: '8px 12px', borderLeft: '3px solid var(--accent-primary)', background: 'var(--bg-primary)', borderRadius: '0 6px 6px 0', fontSize: '12.5px' }}>
                    <strong>"{idea.hookLine}"</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', borderTop: '1px solid var(--border-subtle)', paddingTop: '10px' }}>
                    <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                      Emotion: <strong style={{ color: 'var(--text-secondary)' }}>{idea.targetEmotion}</strong> · {idea.scenes_preview.length} beats
                    </span>
                    <Button
                      variant={idx === selectedIdeaIdx ? 'primary' : 'secondary'}
                      size="sm"
                      icon={<Play size={12} />}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleUseIdea(idea);
                      }}
                    >
                      {activeProject && saveTarget === 'active'
                        ? `Overwrite "${activeProject.name}"`
                        : 'Create Project & Open Studio'}
                    </Button>
                  </div>
                </div>
              ))}

              {selectedIdeaIdx !== null && (
                <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span className="bf-label" style={{ margin: 0 }}>
                    Refine "{generatedIdeas[selectedIdeaIdx].title}"
                  </span>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      className="bf-input"
                      placeholder="e.g. Make the ending funnier, set it inside a bakery…"
                      value={refineQuery}
                      onChange={(e) => setRefineQuery(e.target.value)}
                      disabled={isRefining}
                    />
                    <Button variant="primary" size="sm" onClick={handleRefineIdea} disabled={!refineQuery.trim() || isRefining}>
                      {isRefining ? 'Refining…' : 'Refine'}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default IdeaGeneratorPage;
