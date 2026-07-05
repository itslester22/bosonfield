import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useProjectStore } from '../store/useProjectStore';
import { usePresetStore } from '../store/usePresetStore';
import { useUIStore } from '../store/useUIStore';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Select } from '../components/common/Select';
import { Input } from '../components/common/Input';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Clapperboard, Camera, Sun, Info, Heart, Save } from 'lucide-react';
import { toast } from 'sonner';
import { formatCamera, formatLighting } from '../utils/promptAssembler';
import { CameraConfig, LightingConfig } from '../types/cinema';

export const CinemaStudioPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeProject, loadProjectById, updateScene } = useProjectStore();
  const { activeSceneIndex, setActiveSceneIndex, setActiveProjectId, setActivePage } = useUIStore();
  const {
    shotTypes,
    cameraMovements,
    lightingPresets,
    colorGrades,
    lensPresets,
  } = usePresetStore();

  // Local camera config states
  const [shotType, setShotType] = useState('MS');
  const [angle, setAngle] = useState('eye_level');
  const [movement, setMovement] = useState('static');
  const [movementSpeed, setMovementSpeed] = useState<'slow' | 'medium' | 'fast'>('medium');
  
  // Lens
  const [selectedLensId, setSelectedLensId] = useState('35mm');
  const [focalLength, setFocalLength] = useState(35);
  const [aperture, setAperture] = useState(2.8);
  const [lensType, setLensType] = useState('spherical');
  const [lensBrand, setLensBrand] = useState('Zeiss');
  const [sensor, setSensor] = useState('Super 35');

  // Lighting
  const [lightingSetup, setLightingSetup] = useState('natural');
  const [temperature, setTemperature] = useState<number>(5000);
  const [lightMood, setLightMood] = useState('neutral');
  const [keyLight, setKeyLight] = useState('');
  const [fillLight, setFillLight] = useState('');
  const [colorGrade, setColorGrade] = useState('teal_orange');
  const [volumetricFog, setVolumetricFog] = useState(false);
  const [godRays, setGodRays] = useState(false);
  const [lensFlare, setLensFlare] = useState(false);

  useEffect(() => {
    if (projectId) {
      loadProjectById(projectId);
      setActiveProjectId(projectId);
      setActivePage('cinema');
    }
  }, [projectId, loadProjectById, setActiveProjectId, setActivePage]);

  const scenes = activeProject?.scenes || [];
  const selectedScene = scenes[activeSceneIndex] || scenes[0];

  // Set initial configs from selected scene
  useEffect(() => {
    if (selectedScene) {
      const cam = selectedScene.camera;
      setShotType(cam.shotType);
      setAngle(cam.angle);
      setMovement(cam.movement);
      setMovementSpeed(cam.movementSpeed);
      
      setFocalLength(cam.lens?.focalLength || 35);
      setAperture(cam.lens?.aperture || 2.8);
      setLensType(cam.lens?.type || 'spherical');
      setLensBrand(cam.lens?.brand || 'Zeiss');
      setSensor(cam.sensor || 'Super 35');

      const lit = selectedScene.lighting;
      setLightingSetup(lit.setup);
      setTemperature(lit.temperature || 5000);
      setLightMood(lit.mood);
      setKeyLight(lit.keyLight || '');
      setFillLight(lit.fillLight || '');
      setColorGrade(lit.colorGrade);
      setVolumetricFog(lit.atmosphere?.includes('volumetric fog') || false);
      setGodRays(lit.atmosphere?.includes('god rays') || false);
      setLensFlare(lit.atmosphere?.includes('anamorphic lens flare') || false);
    }
  }, [selectedScene, activeSceneIndex]);

  if (!activeProject) {
    return <LoadingSpinner label="Loading virtual cinema studio..." />;
  }

  const handleApplyConfig = async () => {
    if (!selectedScene) return;

    const atmosphere: string[] = [];
    if (volumetricFog) atmosphere.push('volumetric fog');
    if (godRays) atmosphere.push('god rays');
    if (lensFlare) atmosphere.push('anamorphic lens flare');

    const nextCamera: CameraConfig = {
      shotType,
      angle,
      movement,
      movementSpeed,
      lens: {
        focalLength,
        aperture,
        type: lensType,
        brand: lensBrand,
      },
      sensor,
    };

    const nextLighting: LightingConfig = {
      setup: lightingSetup,
      temperature,
      mood: lightMood,
      keyLight,
      fillLight,
      atmosphere,
      colorGrade,
    };

    await updateScene(activeProject.id, selectedScene.id, {
      camera: nextCamera,
      lighting: nextLighting,
    });

    toast.success(`Applied cinema configs to Scene ${selectedScene.sceneNumber}!`);
  };

  const handleLensChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const lensId = e.target.value;
    setSelectedLensId(lensId);
    
    const preset = lensPresets.find((l) => l.id === lensId);
    if (preset) {
      setFocalLength(preset.focalLength);
      setLensType(preset.type);
      if (preset.id === 'anamorphic') {
        setLensBrand('Kowa Anamorphic');
        setAperture(2.0);
      } else {
        setLensBrand('Zeiss CP.3');
        setAperture(2.8);
      }
    }
  };

  // Compile prompt snippets
  const compiledCamText = formatCamera({
    shotType,
    angle,
    movement,
    movementSpeed,
    lens: { focalLength, aperture, type: lensType, brand: lensBrand },
    sensor,
  });

  const compiledLitText = formatLighting({
    setup: lightingSetup,
    temperature,
    mood: lightMood,
    keyLight,
    fillLight,
    atmosphere: [
      volumetricFog ? 'volumetric fog' : '',
      godRays ? 'god rays' : '',
      lensFlare ? 'anamorphic lens flare' : '',
    ].filter(Boolean),
    colorGrade,
  });

  return (
    <div className="animate-fade-in flex flex-col gap-lg w-full" style={{ paddingBottom: 'var(--space-2xl)' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-md)' }}>
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)' }}>🎯 Cinema Studio Controls</h2>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
            Simulate virtual camera gears, calibrate focal length, sensor crop, color grade parameters, and lighting angles.
          </span>
        </div>
        
        <Button variant="primary" onClick={handleApplyConfig} icon={<Save size={14} style={{ marginRight: '4px' }} />}>
          Save Rig Settings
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

      {/* Main Grid split */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 'var(--space-xl)', alignItems: 'flex-start' }}>
        {/* Left Rig Options */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          {/* Camera controls */}
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
            <h3 style={{ fontSize: 'var(--text-base)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)', display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
              <Camera size={18} style={{ color: 'var(--accent-primary)' }} />
              Camera Rig Setup
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
              <Select
                label="Shot Framing Type"
                value={shotType}
                onChange={(e) => setShotType(e.target.value)}
                options={shotTypes.map((st) => ({ value: st.id.toUpperCase(), label: st.label }))}
              />
              <Select
                label="Angle Composition"
                value={angle}
                onChange={(e) => setAngle(e.target.value)}
                options={[
                  { value: 'eye_level', label: 'Eye Level Composition' },
                  { value: 'low', label: 'Low Angle (Dominance)' },
                  { value: 'high', label: 'High Angle (Submissive)' },
                  { value: 'birds_eye', label: "Bird's Eye Overhead" },
                  { value: 'worms_eye', label: "Worm's Eye Ground" },
                  { value: 'dutch', label: 'Dutch Tilt Tension' },
                ]}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
              <Select
                label="Lens Preset Select"
                value={selectedLensId}
                onChange={handleLensChange}
                options={lensPresets.map((l) => ({ value: l.id, label: `${l.focalLength}mm ${l.type} - ${l.look}` }))}
              />
              <Select
                label="Sensor Crop Type"
                value={sensor}
                onChange={(e) => setSensor(e.target.value)}
                options={[
                  { value: 'Full Frame', label: 'Large Format / Full Frame (36x24mm)' },
                  { value: 'Super 35', label: 'Hollywood Standard / Super 35' },
                  { value: 'IMAX 70mm', label: 'Ultra Large Format / IMAX 70mm' },
                  { value: '16mm', label: 'Retro Indie / 16mm Vintage Crop' },
                ]}
              />
            </div>

            {/* Lens sliders details */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)', margin: 'var(--space-sm) 0' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)' }}>
                  <span>Focal Length</span>
                  <strong>{focalLength}mm</strong>
                </div>
                <input
                  type="range"
                  min="8"
                  max="200"
                  value={focalLength}
                  onChange={(e) => setFocalLength(parseInt(e.target.value))}
                  style={{ accentColor: 'var(--accent-primary)', width: '100%', marginTop: '6px' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)' }}>
                  <span>Aperture Speed (Bokeh)</span>
                  <strong>f/{aperture}</strong>
                </div>
                <input
                  type="range"
                  min="1.2"
                  max="22"
                  step="0.1"
                  value={aperture}
                  onChange={(e) => setAperture(parseFloat(e.target.value))}
                  style={{ accentColor: 'var(--accent-primary)', width: '100%', marginTop: '6px' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
              <Select
                label="Camera Rig Movement"
                value={movement}
                onChange={(e) => setMovement(e.target.value)}
                options={cameraMovements.map((cm) => ({ value: cm.id, label: cm.label }))}
              />
              <Select
                label="Rig Movement Speed"
                value={movementSpeed}
                onChange={(e) => setMovementSpeed(e.target.value as any)}
                options={[
                  { value: 'slow', label: 'Slow & Gentle' },
                  { value: 'medium', label: 'Medium Flow' },
                  { value: 'fast', label: 'Whip / Crash Fast' },
                ]}
              />
            </div>
          </Card>

          {/* Lighting Controls */}
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
            <h3 style={{ fontSize: 'var(--text-base)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)', display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
              <Sun size={18} style={{ color: 'var(--accent-warning)' }} />
              Atmospheric Lighting setup
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
              <Select
                label="Light Setup Composition"
                value={lightingSetup}
                onChange={(e) => setLightingSetup(e.target.value)}
                options={lightingPresets.map((lp) => ({ value: lp.id, label: lp.label }))}
              />
              <Select
                label="Color Grade Style"
                value={colorGrade}
                onChange={(e) => setColorGrade(e.target.value)}
                options={colorGrades.map((cg) => ({ value: cg.id, label: cg.label }))}
              />
            </div>

            {/* Light Temperature slider */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)', margin: 'var(--space-sm) 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)' }}>
                <span>Color Temperature (Kelvin)</span>
                <strong>{temperature}K</strong>
              </div>
              <input
                type="range"
                min="2000"
                max="8000"
                step="100"
                value={temperature}
                onChange={(e) => setTemperature(parseInt(e.target.value))}
                style={{ accentColor: 'var(--accent-warning)', width: '100%', marginTop: '6px' }}
              />
            </div>

            {/* Atmosphere checkboxes */}
            <div>
              <label style={{ fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)', display: 'block', marginBottom: 'var(--space-xs)' }}>
                Atmosphere & lens flares triggers
              </label>
              <div style={{ display: 'flex', gap: 'var(--space-md)' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={volumetricFog} onChange={(e) => setVolumetricFog(e.target.checked)} style={{ accentColor: 'var(--accent-primary)' }} />
                  Volumetric Fog
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={godRays} onChange={(e) => setGodRays(e.target.checked)} style={{ accentColor: 'var(--accent-primary)' }} />
                  God Rays Light Beams
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={lensFlare} onChange={(e) => setLensFlare(e.target.checked)} style={{ accentColor: 'var(--accent-primary)' }} />
                  Anamorphic Lens Flare
                </label>
              </div>
            </div>
          </Card>
        </div>

        {/* Right Preview Output */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
            <h3 style={{ fontSize: 'var(--text-base)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)', margin: 0 }}>
              Live Compiled Camera Script Snippet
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
              }}
            >
              {compiledCamText || 'Static composition settings.'}
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-muted)' }}>
              <Info size={12} />
              <span>Camera details will automatically append to the bottom of the scene's Image Prompt.</span>
            </div>
          </Card>

          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
            <h3 style={{ fontSize: 'var(--text-base)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)', margin: 0 }}>
              Live Compiled Lighting Script Snippet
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
              }}
            >
              {compiledLitText || 'Natural ambient lighting.'}
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-muted)' }}>
              <Info size={12} />
              <span>Lighting details will append directly after camera layers in prompt assemblies.</span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
export default CinemaStudioPage;
