import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useProjectStore } from '../store/useProjectStore';
import { useCharacterStore } from '../store/useCharacterStore';
import { useUIStore } from '../store/useUIStore';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { TextArea } from '../components/common/TextArea';
import { Select } from '../components/common/Select';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { CopyButton } from '../components/common/CopyButton';
import { Sparkles, RefreshCw, FileText, CheckCircle2, AlertTriangle, Play, HelpCircle, Volume2, VolumeX, Pause, Download } from 'lucide-react';
import { toast } from 'sonner';
import { aiClient } from '../api/client';
import { SceneScript, NarrationStyle } from '../types/script';

export const ScriptWriterPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeProject, loadProjectById, updateScene, updateProject } = useProjectStore();
  const { characters, loadCharacters } = useCharacterStore();
  const { activeSceneIndex, setActiveSceneIndex, setActiveProjectId, setActivePage } = useUIStore();

  const [isGenerating, setIsGenerating] = useState(false);
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);
  const [showCompilerModal, setShowCompilerModal] = useState(false);

  // Local TTS states
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>('');
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [isPlayingTTS, setIsPlayingTTS] = useState<boolean>(false);
  const [isPausedTTS, setIsPausedTTS] = useState<boolean>(false);
  const [isPlayingFullScript, setIsPlayingFullScript] = useState<boolean>(false);
  const [sceneAudioUrls, setSceneAudioUrls] = useState<Record<number, string>>({});

  // Local Kokoro API configurations
  const [useLocalKokoro, setUseLocalKokoro] = useState<boolean>(() => {
    return localStorage.getItem('use_local_kokoro') === 'true';
  });
  const [kokoroUrl, setKokoroUrl] = useState<string>(() => {
    return localStorage.getItem('kokoro_url') || 'http://localhost:8880/v1/audio/speech';
  });
  const [kokoroVoice, setKokoroVoice] = useState<string>(() => {
    return localStorage.getItem('kokoro_voice') || 'af_bella';
  });
  const [kokoroFormat, setKokoroFormat] = useState<'WAV' | 'MP3'>(() => {
    return (localStorage.getItem('kokoro_format') as 'WAV' | 'MP3') || 'WAV';
  });
  const [activeAudio, setActiveAudio] = useState<HTMLAudioElement | null>(null);

  // Persist local Kokoro configurations
  useEffect(() => {
    localStorage.setItem('use_local_kokoro', String(useLocalKokoro));
  }, [useLocalKokoro]);

  useEffect(() => {
    localStorage.setItem('kokoro_url', kokoroUrl);
  }, [kokoroUrl]);

  useEffect(() => {
    localStorage.setItem('kokoro_voice', kokoroVoice);
  }, [kokoroVoice]);

  useEffect(() => {
    localStorage.setItem('kokoro_format', kokoroFormat);
  }, [kokoroFormat]);

  // Script states
  const [narrationStyle, setNarrationStyle] = useState<NarrationStyle>('dramatic');
  const [emotionLevel, setEmotionLevel] = useState(5);
  const [narrationText, setNarrationText] = useState('');
  const [soundEffects, setSoundEffects] = useState('');
  const [musicMood, setMusicMood] = useState('');
  const [pacing, setPacing] = useState('');
  const [transition, setTransition] = useState('');

  useEffect(() => {
    if (projectId) {
      loadProjectById(projectId);
      loadCharacters();
      setActiveProjectId(projectId);
      setActivePage('scripts');
    }
  }, [projectId, loadProjectById, loadCharacters, setActiveProjectId, setActivePage]);

  // Load browser's native SpeechSynthesis voices
  useEffect(() => {
    const updateVoices = () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        const availableVoices = window.speechSynthesis.getVoices();
        setVoices(availableVoices);
        const defaultVoice = availableVoices.find((v) => v.lang.startsWith('en')) || availableVoices[0];
        if (defaultVoice) {
          setSelectedVoiceName(defaultVoice.name);
        }
      }
    };

    updateVoices();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }
  }, []);

  const runNativeSpeech = (text: string) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      toast.error('Local speech synthesis not supported in this browser.');
      return;
    }

    if (isPausedTTS) {
      window.speechSynthesis.resume();
      setIsPausedTTS(false);
      setIsPlayingTTS(true);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = voices.find((v) => v.name === selectedVoiceName);
    if (voice) utterance.voice = voice;
    utterance.rate = speechRate;

    utterance.onend = () => {
      setIsPlayingTTS(false);
      setIsPausedTTS(false);
    };
    utterance.onerror = () => {
      setIsPlayingTTS(false);
      setIsPausedTTS(false);
    };

    window.speechSynthesis.speak(utterance);
    setIsPlayingTTS(true);
    setIsPausedTTS(false);
  };

  const mapToGradioVoice = (voiceKey: string): string => {
    const cleanKey = voiceKey.toLowerCase().replace(/[^a-z0-9_]/g, '');
    const mapping: Record<string, string> = {
      af_heart: '🇺🇸 🚺 Heart ❤️',
      af_bella: '🇺🇸 🚺 Bella 🔥',
      af_nicole: '🇺🇸 🚺 Nicole 🎧',
      af_aoede: '🇺🇸 🚺 Aoede',
      af_kore: '🇺┌ 🚺 Kore',
      af_sarah: '🇺🇸 🚺 Sarah',
      af_nova: '🇺🇸 🚺 Nova',
      af_sky: '🇺🇸 🚺 Sky',
      af_alloy: '🇺🇸 🚺 Alloy',
      af_jessica: '🇺🇸 🚺 Jessica',
      af_river: '🇺🇸 🚺 River',
      am_michael: '🇺🇸 🚹 Michael',
      am_fenrir: '🇺🇸 🚹 Fenrir',
      am_puck: '🇺🇸 🚹 Puck',
      am_echo: '🇺🇸 🚹 Echo',
      am_eric: '🇺🇸 🚹 Eric',
      am_liam: '🇺🇸 🚹 Liam',
      am_onyx: '🇺🇸 🚹 Onyx',
      am_adam: '🇺🇸 🚹 Adam',
      bf_emma: '🇬🇧 🚺 Emma',
      bf_isabella: '🇬🇧 🚺 Isabella',
      bf_alice: '🇬🇧 🚺 Alice',
      bf_lily: '🇬🇧 🚺 Lily',
      bm_george: '🇬🇧 🚹 George',
      bm_fable: '🇬🇧 🚹 Fable',
      bm_lewis: '🇬🇧 🚹 Lewis',
      bm_daniel: '🇬🇧 🚹 Daniel',
      pf_dora: 'PF 🚺 Dora',
      pm_alex: 'PM 🚹 Alex',
      pm_santa: 'PM 🚹 Santa',
      it_sara: '🇮🇹 🚺 Sara',
      it_nicola: '🇮🇹 🚹 Nicola',
    };
    
    if (mapping[voiceKey]) return mapping[voiceKey];
    if (mapping[cleanKey]) return mapping[cleanKey];

    const key = voiceKey.toLowerCase();
    for (const [k, v] of Object.entries(mapping)) {
      if (k.includes(key) || key.includes(k) || v.toLowerCase().includes(key)) {
        return v;
      }
    }
    return '🇺🇸 🚺 Heart ❤️';
  };

  const fetchGradioAudio = async (gradioBase: string, text: string, mappedVoice: string, rate: number, format: 'WAV' | 'MP3'): Promise<string> => {
    const sessionHash = Math.random().toString(36).substring(2, 13);
    
    // 1. Try Gradio 5 route first
    let joinUrl = `${gradioBase}/gradio_api/queue/join`;
    let dataUrl = `${gradioBase}/gradio_api/queue/data?session_hash=${sessionHash}`;
    let filePrefix = `${gradioBase}/gradio_api/file=`;
    
    let response = await fetch(joinUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: [text, mappedVoice, rate, format],
        event_data: null,
        fn_index: 0,
        trigger_id: 9,
        session_hash: sessionHash
      })
    });
    
    // 2. Fall back to Gradio 4 queue routes if Gradio 5 is not found
    if (response.status === 404) {
      joinUrl = `${gradioBase}/queue/join`;
      dataUrl = `${gradioBase}/queue/data?session_hash=${sessionHash}`;
      filePrefix = `${gradioBase}/file=`;
      
      response = await fetch(joinUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: [text, mappedVoice, rate, format],
          event_data: null,
          fn_index: 0,
          trigger_id: 9,
          session_hash: sessionHash
        })
      });
    }
    
    // 3. Fall back to legacy direct prediction /api/predict if both queue methods return 404
    if (response.status === 404) {
      const directUrl = `${gradioBase}/api/predict`;
      const directResponse = await fetch(directUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: [text, mappedVoice, rate, format],
          api_name: '/generate_first'
        })
      });
      
      if (!directResponse.ok) {
        throw new Error(`Direct Gradio endpoint failed: ${directResponse.status}`);
      }
      
      const result = await directResponse.json();
      const fileData = result.data?.[0];
      const filePath = typeof fileData === 'string' ? fileData : (fileData?.name || fileData?.path);
      if (!filePath) throw new Error('Direct predict returned no filepath');
      
      return `${gradioBase}/file=${encodeURIComponent(filePath)}`;
    }

    if (!response.ok) {
      throw new Error(`Failed to join Gradio queue: ${response.status}`);
    }

    const { event_id } = await response.json();

    return new Promise((resolve, reject) => {
      const eventSource = new EventSource(dataUrl);
      
      const timeout = setTimeout(() => {
        eventSource.close();
        reject(new Error('Audio generation timed out (30s limit).'));
      }, 30000);

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.msg === 'process_completed') {
            clearTimeout(timeout);
            eventSource.close();
            if (data.success && data.output?.data?.[0]) {
              const fileData = data.output.data[0];
              const filePath = typeof fileData === 'string' ? fileData : (fileData?.name || fileData?.path);
              if (filePath) {
                // If path is full system path, Gradio serves files under /file=[path] or /gradio_api/file=[path]
                resolve(`${filePrefix}${encodeURIComponent(filePath)}`);
              } else {
                reject(new Error('Gradio did not return a valid audio file path.'));
              }
            } else {
              reject(new Error(data.output?.error || 'Gradio process failed to generate audio.'));
            }
          } else if (data.msg === 'process_failed') {
            clearTimeout(timeout);
            eventSource.close();
            reject(new Error('Gradio audio generation process failed.'));
          }
        } catch (e) {
          // Ignore parse errors on handshake/heartbeat messages
        }
      };

      eventSource.onerror = (err) => {
        clearTimeout(timeout);
        eventSource.close();
        reject(new Error('Gradio event stream closed unexpectedly.'));
      };
    });
  };

  const handlePlayTTS = async (text: string) => {
    if (!text.trim()) {
      toast.error('No narration text to read.');
      return;
    }

    if (useLocalKokoro) {
      setIsPlayingTTS(true);
      const loadToast = toast.loading('Synthesizing local AI voiceover...');
      try {
        const isGradio = kokoroUrl.includes('7860') || kokoroUrl.includes('/predict');
        let audioUrl = '';

        if (isGradio) {
          const gradioBase = kokoroUrl.split('/api/')[0].replace(/\/+$/, '');
          const mappedVoice = mapToGradioVoice(kokoroVoice);
          audioUrl = await fetchGradioAudio(gradioBase, text, mappedVoice, speechRate, kokoroFormat);
        } else {
          const response = await fetch(kokoroUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'kokoro',
              input: text,
              voice: kokoroVoice,
              response_format: kokoroFormat.toLowerCase(),
              speed: speechRate,
            }),
          });

          if (!response.ok) {
            throw new Error(`Server returned HTTP ${response.status}`);
          }

          const blob = await response.blob();
          audioUrl = URL.createObjectURL(blob);
        }
        
        setSceneAudioUrls((prev) => ({ ...prev, [activeSceneIndex]: audioUrl }));

        if (activeAudio) {
          activeAudio.pause();
        }

        const audio = new Audio(audioUrl);
        setActiveAudio(audio);

        audio.onended = () => {
          setIsPlayingTTS(false);
          setIsPausedTTS(false);
        };
        audio.onerror = () => {
          setIsPlayingTTS(false);
          setIsPausedTTS(false);
          toast.error('Local voice synthesis playback error.');
        };

        toast.dismiss(loadToast);
        audio.play();
      } catch (err) {
        toast.dismiss(loadToast);
        console.warn('Local Kokoro service error:', err);
        toast.error('Pinokio Kokoro offline or returned an error. Falling back to native speech...');
        // Graceful fallback
        setIsPlayingTTS(false);
        runNativeSpeech(text);
      }
      return;
    }

    runNativeSpeech(text);
  };

  const downloadAudio = async (sceneIndex: number) => {
    const s = scenes[sceneIndex];
    const text = s.script?.narration;
    if (!text) {
      toast.error('No narration script text to generate.');
      return;
    }

    if (!useLocalKokoro) {
      toast.error('Please enable Local Kokoro TTS to download files.');
      return;
    }

    const loadToast = toast.loading('Generating voiceover file for download...');
    try {
      let audioUrl = sceneAudioUrls[sceneIndex];
      
      if (!audioUrl) {
        const isGradio = kokoroUrl.includes('7860') || kokoroUrl.includes('/predict');
        if (isGradio) {
          const gradioBase = kokoroUrl.split('/api/')[0].replace(/\/+$/, '');
          const mappedVoice = mapToGradioVoice(kokoroVoice);
          audioUrl = await fetchGradioAudio(gradioBase, text, mappedVoice, speechRate, kokoroFormat);
        } else {
          const response = await fetch(kokoroUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: 'kokoro',
              input: text,
              voice: kokoroVoice,
              response_format: kokoroFormat.toLowerCase(),
              speed: speechRate,
            }),
          });

          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const blob = await response.blob();
          audioUrl = URL.createObjectURL(blob);
        }
        
        setSceneAudioUrls(prev => ({ ...prev, [sceneIndex]: audioUrl }));
      }

      const response = await fetch(audioUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      
      const safeProjectName = activeProject?.name.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'project';
      const format = kokoroFormat.toLowerCase();
      
      a.download = `${safeProjectName}_scene-${s.sceneNumber}_${kokoroVoice}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.dismiss(loadToast);
      toast.success('Audio downloaded successfully!');
    } catch (err: any) {
      toast.dismiss(loadToast);
      console.error('Audio download error:', err);
      toast.error(`Failed to download audio: ${err.message}`);
    }
  };

  const handlePauseTTS = () => {
    if (useLocalKokoro && activeAudio) {
      activeAudio.pause();
      setIsPausedTTS(true);
      setIsPlayingTTS(false);
      return;
    }

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.pause();
      setIsPausedTTS(true);
      setIsPlayingTTS(false);
    }
  };

  const handleStopTTS = () => {
    if (useLocalKokoro && activeAudio) {
      activeAudio.pause();
      activeAudio.currentTime = 0;
      setIsPlayingTTS(false);
      setIsPausedTTS(false);
      setIsPlayingFullScript(false);
      return;
    }

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setIsPlayingTTS(false);
      setIsPausedTTS(false);
      setIsPlayingFullScript(false);
    }
  };

  const handlePlayFullScript = async () => {
    if (isPlayingFullScript) {
      handleStopTTS();
      setIsPlayingFullScript(false);
      return;
    }

    if (useLocalKokoro) {
      setIsPlayingFullScript(true);
      for (let i = 0; i < scenes.length; i++) {
        const s = scenes[i];
        const text = s.script?.narration;
        if (!text) continue;

        setActiveSceneIndex(i);
        const loadToast = toast.loading(`Synthesizing Scene ${s.sceneNumber} locally...`);

        try {
          const isGradio = kokoroUrl.includes('7860') || kokoroUrl.includes('/predict');
          let audioUrl = '';

          if (isGradio) {
            const gradioBase = kokoroUrl.split('/api/')[0].replace(/\/+$/, '');
            const mappedVoice = mapToGradioVoice(kokoroVoice);
            audioUrl = await fetchGradioAudio(gradioBase, text, mappedVoice, speechRate, kokoroFormat);
          } else {
            const response = await fetch(kokoroUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                model: 'kokoro',
                input: text,
                voice: kokoroVoice,
                response_format: kokoroFormat.toLowerCase(),
                speed: speechRate,
              }),
            });
            
            if (!response.ok) throw new Error('API failed');

            const blob = await response.blob();
            audioUrl = URL.createObjectURL(blob);
          }

          setSceneAudioUrls((prev) => ({ ...prev, [i]: audioUrl }));

          const audio = new Audio(audioUrl);
          setActiveAudio(audio);
          
          toast.dismiss(loadToast);

          await new Promise<void>((resolve, reject) => {
            audio.onended = () => resolve();
            audio.onerror = () => reject(new Error('Playback failed'));
            audio.play().catch(reject);
          });
        } catch (err) {
          toast.dismiss(loadToast);
          toast.error(`Scene ${s.sceneNumber} synthesis failed. Stopping read.`);
          break;
        }

        await new Promise((r) => setTimeout(r, 600));
        // Check if playback was stopped
        if (!isPlayingFullScript) break;
      }
      setIsPlayingFullScript(false);
      return;
    }

    // Native Speech Table Read
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      toast.error('Local speech synthesis not supported.');
      return;
    }

    setIsPlayingFullScript(true);
    window.speechSynthesis.cancel();

    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const text = s.script?.narration;
      if (!text) continue;

      setActiveSceneIndex(i);

      const introUtterance = new SpeechSynthesisUtterance(`Scene ${s.sceneNumber}.`);
      const textUtterance = new SpeechSynthesisUtterance(text);
      const voice = voices.find((v) => v.name === selectedVoiceName);
      
      if (voice) {
        introUtterance.voice = voice;
        textUtterance.voice = voice;
      }
      introUtterance.rate = speechRate;
      textUtterance.rate = speechRate;

      await new Promise<void>((resolve) => {
        introUtterance.onend = () => resolve();
        introUtterance.onerror = () => resolve();
        window.speechSynthesis.speak(introUtterance);
      });

      await new Promise<void>((resolve) => {
        textUtterance.onend = () => resolve();
        textUtterance.onerror = () => resolve();
        window.speechSynthesis.speak(textUtterance);
      });

      await new Promise((r) => setTimeout(r, 600));

      if (!window.speechSynthesis.speaking && !isPlayingFullScript) {
        break; // Cancelled
      }
    }
    setIsPlayingFullScript(false);
  };

  // Load selected scene script details
  const scenes = activeProject?.scenes || [];
  const selectedScene = scenes[activeSceneIndex] || scenes[0];

  useEffect(() => {
    if (selectedScene) {
      const scr = selectedScene.script;
      setNarrationStyle(scr?.narrationStyle || 'dramatic');
      setEmotionLevel(scr?.emotionLevel || 5);
      setNarrationText(scr?.narration || '');
      setSoundEffects(scr?.soundEffects?.join(', ') || '');
      setMusicMood(scr?.musicMood || '');
      setPacing(scr?.pacing || '');
      setTransition(scr?.transition || '');
    }
  }, [selectedScene, activeSceneIndex]);

  if (!activeProject) {
    return <LoadingSpinner label="Loading script writer..." />;
  }

  const handleUpdateScriptField = async (field: keyof SceneScript | string, value: any) => {
    if (!selectedScene) return;
    
    const currentScript = selectedScene.script || {
      id: `scrp_${Date.now()}`,
      sceneId: selectedScene.id,
      narration: '',
      wordCount: 0,
      estimatedDuration: 0,
      visualAction: selectedScene.action,
      soundEffects: [],
      musicMood: '',
      pacing: '',
      transition: '',
      emotionLevel: 5,
      narrationStyle: 'dramatic',
      createdAt: new Date(),
    };

    let updatedScript: SceneScript;

    if (field === 'soundEffects') {
      const sfxArray = typeof value === 'string' ? value.split(',').map((s) => s.trim()).filter(Boolean) : value;
      updatedScript = { ...currentScript, soundEffects: sfxArray };
    } else if (field === 'narration') {
      const text = value as string;
      const wordCount = text.split(/\s+/).filter(Boolean).length;
      const duration = wordCount * 0.4; // 0.4s per word standard voicing rate
      updatedScript = { ...currentScript, narration: text, wordCount, estimatedDuration: duration };
    } else {
      updatedScript = { ...currentScript, [field]: value };
    }

    await updateScene(activeProject.id, selectedScene.id, {
      script: updatedScript,
    });
  };

  const handleGenerateScript = async () => {
    if (!selectedScene) return;

    setIsGenerating(true);
    toast.loading('AI copywriter is drafting dialogue...');

    const character = characters.find((c) => activeProject.characterIds.includes(c.id));
    const charSnippet = character ? `${character.name} (@${character.alias}): ${character.promptSnippet}` : '';
    const charImages = character?.referenceImages?.length ? character.referenceImages : undefined;
    const sceneImg = selectedScene.generatedImageUrl || undefined;

    try {
      const generated = await aiClient.generateScript({
        sceneNumber: selectedScene.sceneNumber,
        sceneDescription: selectedScene.description,
        action: selectedScene.action,
        narrationStyle,
        characterSnippet: charSnippet,
        characterImages: charImages,
        sceneImage: sceneImg,
      });

      const nextScript: SceneScript = {
        id: `scrp_${Date.now()}`,
        sceneId: selectedScene.id,
        ...generated,
        createdAt: new Date(),
      };

      await updateScene(activeProject.id, selectedScene.id, {
        script: nextScript,
      });

      toast.dismiss();
      toast.success('Generated scene script successfully!');
    } catch (err: any) {
      toast.dismiss();
      console.error(err);
      toast.error('Failed to generate script.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Seq generate all 6 scene scripts
  const handleBatchGenerate = async () => {
    setIsBatchGenerating(true);
    toast.loading('AI is drafting script lines for all 6 scenes...');
    
    try {
      const character = characters.find((c) => activeProject.characterIds.includes(c.id));
      const charSnippet = character ? `${character.name} (@${character.alias}): ${character.promptSnippet}` : '';
      const charImages = character?.referenceImages?.length ? character.referenceImages : undefined;

      const updatedScenes = [...scenes];

      for (let i = 0; i < scenes.length; i++) {
        const s = scenes[i];
        const sceneImg = s.generatedImageUrl || undefined;
        
        const generated = await aiClient.generateScript({
          sceneNumber: s.sceneNumber,
          sceneDescription: s.description,
          action: s.action,
          narrationStyle,
          characterSnippet: charSnippet,
          characterImages: charImages,
          sceneImage: sceneImg,
        });

        const nextScript: SceneScript = {
          id: `scrp_${Date.now()}_${i}`,
          sceneId: s.id,
          ...generated,
          createdAt: new Date(),
        };

        updatedScenes[i] = {
          ...s,
          script: nextScript,
        };
      }

      await updateProject(activeProject.id, { scenes: updatedScenes });
      toast.dismiss();
      toast.success('Batch script drafting completed successfully!');
    } catch (err: any) {
      toast.dismiss();
      console.error(err);
      toast.error('Failed to complete batch scripts drafting.');
    } finally {
      setIsBatchGenerating(false);
    }
  };

  // Compile narration voiceover lines
  const getCompiledNarrationLines = (): string => {
    return scenes
      .map((s) => `[Scene ${s.sceneNumber}] (${s.storyBeat.toUpperCase()})\n"${s.script?.narration || '(No script written yet)'}"`)
      .join('\n\n');
  };

  const wordCount = narrationText.split(/\s+/).filter(Boolean).length;
  const estDuration = wordCount * 0.4;
  const isPacingWarning = wordCount > 25 || estDuration > selectedScene.duration;

  return (
    <div className="animate-fade-in flex flex-col gap-lg w-full" style={{ paddingBottom: 'var(--space-2xl)' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-md)' }}>
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)' }}>📝 Script Writer</h2>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
            Draft voiceover dialogue, pacing cues, sound effects, and transitions. Maintain strict duration limits.
          </span>
        </div>
        
        <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
          <Button variant="secondary" onClick={() => setShowCompilerModal(true)}>
            <FileText size={14} style={{ marginRight: '4px' }} />
            Compile VO Script
          </Button>
          <Button variant="primary" onClick={handleBatchGenerate} disabled={isBatchGenerating}>
            {isBatchGenerating ? <RefreshCw className="animate-spin" size={14} /> : <Sparkles size={14} style={{ marginRight: '4px' }} />}
            Batch Draft All Scripts
          </Button>
        </div>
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

      {/* Main split grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 'var(--space-xl)', alignItems: 'flex-start' }}>
        {/* Left Inputs */}
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)' }}>
            <h3 style={{ fontSize: 'var(--text-base)', margin: 0 }}>Script Details: Scene {selectedScene.sceneNumber}</h3>
            {selectedScene.script ? <Badge variant="success">Completed</Badge> : <Badge variant="secondary">Empty</Badge>}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
            <Select
              label="Narration Voice Style"
              value={narrationStyle}
              onChange={(e) => {
                setNarrationStyle(e.target.value as NarrationStyle);
                handleUpdateScriptField('narrationStyle', e.target.value);
              }}
              options={[
                { value: 'dramatic', label: 'Dramatic / Cinematic' },
                { value: 'casual', label: 'Casual / Friendly' },
                { value: 'energetic', label: 'Energetic / Fast-paced' },
                { value: 'whispery', label: 'Whispery / Suspenseful' },
                { value: 'authoritative', label: 'Authoritative / Documentarian' },
                { value: 'playful', label: 'Playful / Comedy' },
                { value: 'inspirational', label: 'Inspirational / Motivating' },
              ]}
            />

            {/* Slider for Emotion intensity */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Emotion Intensity</span>
                <strong>Level {emotionLevel}/10</strong>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                value={emotionLevel}
                onChange={(e) => {
                  setEmotionLevel(parseInt(e.target.value));
                  handleUpdateScriptField('emotionLevel', parseInt(e.target.value));
                }}
                style={{ accentColor: 'var(--accent-primary)', width: '100%', marginTop: '8px' }}
              />
            </div>
          </div>

          <TextArea
            label="Audio Narration / Voiceover Script"
            placeholder="Type voiceover script text here... Keep it under 25 words."
            value={narrationText}
            onChange={(e) => {
              setNarrationText(e.target.value);
              handleUpdateScriptField('narration', e.target.value);
            }}
            rows={4}
          />

          {/* Words and Duration counters */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '10px var(--space-md)',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: isPacingWarning ? 'rgba(252, 184, 92, 0.06)' : 'rgba(76, 220, 140, 0.06)',
              border: `1px solid ${isPacingWarning ? 'var(--accent-warning)' : 'var(--border-subtle)'}`,
              transition: 'all var(--duration-fast)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)', color: isPacingWarning ? 'var(--accent-warning)' : 'var(--text-secondary)' }}>
              {isPacingWarning ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} style={{ color: 'var(--accent-success)' }} />}
              <span>
                Words: <strong>{wordCount} / 25</strong> | Est. Duration: <strong>{estDuration.toFixed(1)}s / {selectedScene.duration}s</strong>
              </span>
            </div>
            
            {isPacingWarning && (
              <span style={{ fontSize: '10px', color: 'var(--accent-warning)', fontWeight: 600 }}>
                Narration speed too fast!
              </span>
            )}
          </div>

          <Button variant="primary" onClick={handleGenerateScript} disabled={isGenerating}>
            {isGenerating ? <RefreshCw className="animate-spin" size={14} /> : <Sparkles size={14} style={{ marginRight: '6px' }} />}
            Draft Scene Script with AI
          </Button>
        </Card>

        {/* Right SFX/Atmosphere inputs */}
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <h3 style={{ fontSize: 'var(--text-base)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)' }}>
            Sound & Pacing Context
          </h3>

          <Input
            label="Background Music Mood"
            placeholder="e.g. dark synthwave, slow epic orchestral strings"
            value={musicMood}
            onChange={(e) => {
              setMusicMood(e.target.value);
              handleUpdateScriptField('musicMood', e.target.value);
            }}
          />

          <Input
            label="Sound Effects (SFX)"
            placeholder="e.g. low rumbling wind, distant metal clangs"
            value={soundEffects}
            onChange={(e) => {
              setSoundEffects(e.target.value);
              handleUpdateScriptField('soundEffects', e.target.value);
            }}
            helperText="Separate by commas"
          />

          <Input
            label="Scene Transition"
            placeholder="e.g. smash cut, slow cross dissolve"
            value={transition}
            onChange={(e) => {
              setTransition(e.target.value);
              handleUpdateScriptField('transition', e.target.value);
            }}
          />

          <TextArea
            label="Voice Pacing Notes"
            placeholder="e.g. Pause for 1 second after first word, whisper..."
            value={pacing}
            onChange={(e) => {
              setPacing(e.target.value);
              handleUpdateScriptField('pacing', e.target.value);
            }}
            rows={2}
          />
        </Card>

        {/* Local TTS Voice Playback Engine */}
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-xs)' }}>
            <h3 style={{ fontSize: 'var(--text-base)', margin: 0 }}>🔊 Local TTS Reader</h3>
            <Badge variant={useLocalKokoro ? 'success' : 'info'}>
              {useLocalKokoro ? 'Kokoro local API' : 'Browser Native'}
            </Badge>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
            {/* Kokoro API Toggle Switch */}
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: 'var(--text-xs)', padding: '4px 0' }}>
              <input
                type="checkbox"
                checked={useLocalKokoro}
                onChange={(e) => setUseLocalKokoro(e.target.checked)}
                style={{ width: '14px', height: '14px', accentColor: 'var(--accent-primary)' }}
              />
              <strong>Use Local Kokoro TTS (Pinokio)</strong>
            </label>

            {useLocalKokoro ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)', backgroundColor: 'var(--bg-primary)', padding: 'var(--space-sm)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', margin: 'var(--space-xs) 0' }}>
                <Input
                  label="Kokoro API URL"
                  value={kokoroUrl}
                  onChange={(e) => setKokoroUrl(e.target.value)}
                  placeholder="http://localhost:8880/v1/audio/speech"
                  style={{ marginBottom: 'var(--space-xs)', fontSize: '11px' }}
                />
                
                <Select
                  label="Kokoro Voice"
                  value={kokoroVoice}
                  onChange={(e) => setKokoroVoice(e.target.value)}
                  options={[
                    { value: 'af_bella', label: 'af_bella (US Female - Bella)' },
                    { value: 'af_nicole', label: 'af_nicole (US Female - Nicole)' },
                    { value: 'af_sarah', label: 'af_sarah (US Female - Sarah)' },
                    { value: 'af_sky', label: 'af_sky (US Female - Sky)' },
                    { value: 'am_adam', label: 'am_adam (US Male - Adam)' },
                    { value: 'am_michael', label: 'am_michael (US Male - Michael)' },
                    { value: 'bf_emma', label: 'bf_emma (UK Female - Emma)' },
                    { value: 'bf_isabella', label: 'bf_isabella (UK Female - Isabella)' },
                    { value: 'bm_george', label: 'bm_george (UK Male - George)' },
                    { value: 'bm_lewis', label: 'bm_lewis (UK Male - Lewis)' },
                  ]}
                  style={{ fontSize: '11px' }}
                />

                <Select
                  label="Audio Format"
                  value={kokoroFormat}
                  onChange={(e) => setKokoroFormat(e.target.value as 'WAV' | 'MP3')}
                  options={[
                    { value: 'WAV', label: 'WAV (Lossless / High Quality)' },
                    { value: 'MP3', label: 'MP3 (Compressed / Smaller)' },
                  ]}
                  style={{ fontSize: '11px', marginTop: 'var(--space-xs)' }}
                />
              </div>
            ) : (
              <Select
                label="Select Local OS Voice"
                value={selectedVoiceName}
                onChange={(e) => setSelectedVoiceName(e.target.value)}
                options={
                  voices.length > 0
                    ? voices.map((v) => ({ value: v.name, label: `${v.name} (${v.lang})` }))
                    : [{ value: '', label: 'No local voices detected' }]
                }
              />
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Reading Speed</span>
                <strong>{speechRate.toFixed(1)}x</strong>
              </div>
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.1"
                value={speechRate}
                onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                style={{ accentColor: 'var(--accent-primary)', width: '100%', marginTop: '4px' }}
              />
            </div>

            {/* Playback Controls */}
            <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'var(--space-xs)' }}>
              {isPlayingTTS ? (
                <>
                  <Button variant="secondary" onClick={handlePauseTTS} fullWidth>
                    <Pause size={14} style={{ marginRight: '6px' }} />
                    Pause
                  </Button>
                  <Button variant="danger" onClick={handleStopTTS} fullWidth>
                    <VolumeX size={14} style={{ marginRight: '6px' }} />
                    Stop
                  </Button>
                </>
              ) : (
                <Button
                  variant="primary"
                  onClick={() => handlePlayTTS(selectedScene.script?.narration || '')}
                  disabled={!selectedScene.script?.narration}
                  fullWidth
                >
                  <Volume2 size={14} style={{ marginRight: '6px' }} />
                  Play Scene {selectedScene.sceneNumber}
                </Button>
              )}
            </div>

            {useLocalKokoro && selectedScene.script?.narration && (
              <Button
                variant="secondary"
                onClick={() => downloadAudio(activeSceneIndex)}
                fullWidth
              >
                <Download size={14} style={{ marginRight: '6px' }} />
                {sceneAudioUrls[activeSceneIndex] ? 'Download Audio' : 'Generate & Download Audio'}
              </Button>
            )}

            <Button
              variant={isPlayingFullScript ? 'danger' : 'secondary'}
              onClick={handlePlayFullScript}
              disabled={isPlayingTTS && !isPlayingFullScript}
              fullWidth
            >
              <Play size={14} style={{ marginRight: '6px' }} />
              {isPlayingFullScript ? 'Stop Table Read' : 'Table Read Full Script'}
            </Button>

            {/* Custom Copy for Mobile LLM / TTS Repeat bots */}
            {selectedScene.script?.narration && (
              <div
                style={{
                  marginTop: 'var(--space-xs)',
                  borderTop: '1px solid var(--border-subtle)',
                  paddingTop: 'var(--space-sm)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-xs)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Copy for Local Mobile LLM (PocketPal / Repeat Bot)
                  </span>
                  <CopyButton
                    text={`System: You are an AI voice repeat bot. Output exactly this text verbatim, do not add intros or outros. Then speak it.\n\n"${selectedScene.script.narration}"`}
                    label="Mobile LLM prompt block"
                    size="sm"
                  />
                </div>
                <div
                  style={{
                    backgroundColor: 'var(--bg-primary)',
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '10px',
                    color: 'var(--text-muted)',
                    border: '1px solid var(--border-subtle)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  System: You are an AI voice repeat bot... "{selectedScene.script.narration}"
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Compiled script modal */}
      <Modal
        isOpen={showCompilerModal}
        onClose={() => setShowCompilerModal(false)}
        title="Compiled Voice Over Narration Script"
        size="md"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
            Copy this compiled dialogue text to feed into AI Voice Generators like ElevenLabs or Google Cloud TTS.
          </p>
          <textarea
            readOnly
            value={getCompiledNarrationLines()}
            style={{
              width: '100%',
              height: '300px',
              padding: 'var(--space-md)',
              backgroundColor: 'var(--bg-primary)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-default)',
              borderRadius: 'var(--radius-sm)',
              fontFamily: 'var(--font-mono)',
              fontSize: 'var(--text-xs)',
              lineHeight: 1.5,
              resize: 'none',
              outline: 'none',
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-sm)' }}>
            <CopyButton text={scenes.map((s) => s.script?.narration || '').filter(Boolean).join(' ')} label="Full Narration Text Only" size="md" />
            <Button variant="secondary" onClick={() => setShowCompilerModal(false)}>Close</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
export default ScriptWriterPage;
