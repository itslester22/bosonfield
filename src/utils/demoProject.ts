import { Character } from '../types/character';
import { Project } from '../types/project';

function makeStoryboardFrame(opts: {
  scene: number;
  label: string;
  subtitle: string;
  topColor: string;
  midColor: string;
  accentColor: string;
  horizonY: number;
  silhouette: 'rooftop' | 'alley' | 'bridge';
}): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1280" width="720" height="1280">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${opts.topColor}"/>
      <stop offset="58%" stop-color="${opts.midColor}"/>
      <stop offset="100%" stop-color="#090b10"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="42%" r="48%">
      <stop offset="0%" stop-color="${opts.accentColor}" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="${opts.accentColor}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="720" height="1280" fill="url(#sky)"/>
  <rect width="720" height="1280" fill="url(#glow)"/>
  <g stroke="rgba(255,255,255,0.12)" stroke-width="1.5">
    <line x1="160" y1="0" x2="90" y2="1280"/>
    <line x1="340" y1="0" x2="290" y2="1280"/>
    <line x1="560" y1="0" x2="495" y2="1280"/>
    <line x1="650" y1="120" x2="590" y2="960"/>
    <line x1="250" y1="220" x2="205" y2="1080"/>
  </g>
  ${
    opts.silhouette === 'rooftop'
      ? `<rect x="40" y="${opts.horizonY - 220}" width="150" height="480" fill="#0d111b"/>
         <rect x="520" y="${opts.horizonY - 190}" width="170" height="460" fill="#0d111b"/>
         <rect x="240" y="${opts.horizonY - 280}" width="210" height="520" fill="#101624" opacity="0.72"/>
         <rect x="0" y="${opts.horizonY}" width="720" height="${1280 - opts.horizonY}" fill="#080a0f"/>
         <circle cx="360" cy="${opts.horizonY - 120}" r="36" fill="#0b0d14"/>
         <path d="M322 ${opts.horizonY - 78} L398 ${opts.horizonY - 78} L428 ${opts.horizonY + 80} L292 ${opts.horizonY + 80} Z" fill="#0b0d14"/>
         <rect x="330" y="${opts.horizonY - 126}" width="60" height="10" rx="5" fill="${opts.accentColor}" opacity="0.9"/>
         <rect x="285" y="${opts.horizonY - 30}" width="22" height="54" rx="4" fill="${opts.accentColor}" opacity="0.65"/>`
      : opts.silhouette === 'alley'
      ? `<polygon points="0,0 245,420 245,980 0,1280" fill="#0d1018"/>
         <polygon points="720,0 475,420 475,980 720,1280" fill="#0d1018"/>
         <rect x="260" y="340" width="200" height="320" fill="none" stroke="${opts.accentColor}" stroke-width="4" opacity="0.6"/>
         <rect x="65" y="420" width="90" height="220" rx="8" fill="${opts.accentColor}" opacity="0.28"/>
         <rect x="565" y="360" width="85" height="180" rx="8" fill="#5cc8ff" opacity="0.22"/>
         <ellipse cx="360" cy="1080" rx="220" ry="60" fill="${opts.accentColor}" opacity="0.16"/>
         <circle cx="360" cy="700" r="30" fill="#08090d"/>
         <path d="M328 738 L392 738 L412 965 L308 965 Z" fill="#08090d"/>
         <line x1="335" y1="712" x2="385" y2="712" stroke="${opts.accentColor}" stroke-width="6" stroke-linecap="round"/>`
      : `<rect x="0" y="${opts.horizonY}" width="720" height="${1280 - opts.horizonY}" fill="#090c14"/>
         <line x1="0" y1="${opts.horizonY}" x2="720" y2="${opts.horizonY}" stroke="${opts.accentColor}" stroke-width="4" opacity="0.8"/>
         <line x1="120" y1="${opts.horizonY - 310}" x2="120" y2="${opts.horizonY}" stroke="#1a2233" stroke-width="18"/>
         <line x1="600" y1="${opts.horizonY - 310}" x2="600" y2="${opts.horizonY}" stroke="#1a2233" stroke-width="18"/>
         <path d="M120 ${opts.horizonY - 260} Q360 ${opts.horizonY - 120} 600 ${opts.horizonY - 260}" fill="none" stroke="${opts.accentColor}" stroke-width="3" opacity="0.5"/>
         <ellipse cx="360" cy="${opts.horizonY + 12}" rx="120" ry="18" fill="${opts.accentColor}" opacity="0.35"/>
         <circle cx="360" cy="${opts.horizonY - 96}" r="28" fill="#080a0f"/>
         <path d="M326 ${opts.horizonY - 62} L394 ${opts.horizonY - 62} L416 ${opts.horizonY + 110} L304 ${opts.horizonY + 110} Z" fill="#080a0f"/>`
  }
  <rect x="44" y="48" width="176" height="44" rx="22" fill="rgba(9,11,16,0.72)" stroke="${opts.accentColor}" stroke-width="1.5"/>
  <text x="132" y="76" font-family="Inter,system-ui,sans-serif" font-size="18" font-weight="700" fill="#f4f6fa" text-anchor="middle" letter-spacing="2">SCENE ${opts.scene} · SAMPLE</text>
  <rect x="44" y="1096" width="632" height="132" rx="18" fill="rgba(9,11,16,0.78)" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
  <text x="76" y="1148" font-family="Space Grotesk,system-ui,sans-serif" font-size="34" font-weight="700" fill="#f4f6fa">${opts.label}</text>
  <text x="76" y="1192" font-family="Inter,system-ui,sans-serif" font-size="22" fill="#a8b0c2">${opts.subtitle}</text>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const DEMO_DATE = new Date('2026-04-12T10:00:00.000Z');

export const DEMO_CHARACTER: Character = {
  id: 'char_demo_kael',
  name: 'Kael Vance',
  alias: 'kael',
  description: 'A quiet rain-soaked night courier wearing a matte charcoal techwear raincoat with glowing amber seam piping and a compact visor headset.',
  appearance: {
    body: 'Lean athletic build, late 20s, calm focused posture',
    face: 'Sharp jawline, rain-damp dark short hair, subtle amber smart-visor resting across the brow',
    clothing: 'Matte charcoal waterproof trench shell with subtle amber seam piping, dark cargo trousers, worn tactical boots',
    accessories: 'Sealed titanium courier case strapped across the chest, compact earpiece',
    colors: ['charcoal black', 'amber orange', 'wet slate', 'cyan reflection'],
    distinguishingFeatures: 'Faint diagonal scar above the left eyebrow and glowing amber status LED on his courier case',
  },
  personality: 'Composed, watchful, economical with movement',
  referenceImages: [],
  variants: [],
  promptSnippet: 'Kael Vance, late-20s lean night courier with rain-damp short dark hair, subtle scar above left eyebrow, wearing a matte charcoal waterproof trench shell with amber seam piping and a sealed titanium courier case glowing with a tiny amber LED',
  createdAt: DEMO_DATE,
  updatedAt: DEMO_DATE,
};

export const DEMO_PROJECT: Project = {
  id: 'proj_demo_neon_rain',
  name: 'Neon Rain: The Last Courier',
  description: 'Sample 60-second vertical sci-fi short showing the complete Bosonfield pipeline from Story & Cinema Rig through Image Frame, Voiceover Script, and Video Motion.',
  category: 'Sci-Fi Short',
  theme: 'Urgency, solitude, high-stakes delivery in a rain-drenched city',
  tone: { serious: 80, dark: 70 },
  platform: 'youtube_shorts',
  aspectRatio: '9:16',
  characterIds: ['char_demo_kael'],
  isDemo: true,
  status: 'in_progress',
  tags: ['sample', 'sci-fi', 'vertical', 'walkthrough'],
  promptSettings: {
    styleId: 'cinematic_film',
    moodId: 'mysterious',
    selectedModifiers: ['anamorphic bokeh', 'wet reflections', '35mm film grain'],
    activeNegModules: ['text', 'anatomy'],
    targetGenerator: 'gemini',
  },
  idea: {
    title: 'Neon Rain: The Last Courier',
    concept: 'Before midnight blackout, a lone courier carries the final memory drive across a flooded neon district while drones sweep the alleys below.',
    hookLine: 'Every tower in the city went dark—except the package on my chest.',
    hookScore: 9,
    targetEmotion: 'Suspense',
    scenes_preview: [
      'Rooftop silhouette over a rain-lashed skyline as the grid flickers',
      'Kael drops into a reflective neon alley checking the glowing case',
      'A searchlight sweeps across the wet skybridge overhead',
      'He vaults the barrier and races into the amber fog',
      'The relay door unlocks as his visor scans the final second',
      'Sunlight breaks over a quiet terminal holding a pulsing drive',
    ],
  },
  scenes: [
    {
      id: 'scene_demo_1',
      projectId: 'proj_demo_neon_rain',
      sceneNumber: 1,
      title: 'Rooftop Blackout',
      storyBeat: 'hook',
      description: 'Kael stands on a soaked rooftop ledge as district lights flicker out one block at a time, leaving only the amber LED on his courier case glowing.',
      setting: 'High-rise concrete rooftop at midnight, heavy rain, distant skyline shutting down into dark silhouettes with faint teal fog',
      action: '@kael stands at the ledge facing the skyline, gloved hand shielding the glowing titanium courier case strapped across his chest',
      mood: 'Tense, atmospheric, cold rain',
      duration: 10,
      generatedImageUrl: makeStoryboardFrame({
        scene: 1,
        label: 'Rooftop Blackout',
        subtitle: '9:16 vertical · Amber key vs cold rain',
        topColor: '#122033',
        midColor: '#19324a',
        accentColor: '#f5a524',
        horizonY: 790,
        silhouette: 'rooftop',
      }),
      camera: {
        shotType: 'LS',
        angle: 'low',
        movement: 'dolly_in',
        movementSpeed: 'slow',
        lens: { focalLength: 35, aperture: 2.0, type: 'anamorphic', brand: 'Cooke' },
        sensor: 'Full Frame',
      },
      lighting: {
        setup: 'neon',
        temperature: 4200,
        mood: 'mysterious',
        keyLight: 'amber LED bounce from courier case on chest',
        fillLight: 'cool blue city skylight from behind',
        atmosphere: ['volumetric fog', 'rain streaks'],
        colorGrade: 'teal_orange',
      },
      imagePrompt: {
        id: 'imgp_demo_1',
        sceneId: 'scene_demo_1',
        characterSnippet: DEMO_CHARACTER.promptSnippet,
        settingDescription: 'High-rise concrete rooftop in heavy midnight rain, skyline dimming into dark silhouettes',
        actionDescription: 'Standing at the ledge looking across the darkening city, gloved hand pressed to the glowing titanium case',
        cameraAngle: 'low-angle long shot, 35mm anamorphic lens, f/2.0',
        lightingSetup: 'amber practical key light on chest contrasted with cool 4200K rainy city backlight',
        mood: 'tense, cinematic, solitary',
        artStyle: '35mm cinematic film still, natural wet textures, subtle grain',
        modifiers: ['anamorphic bokeh', 'wet reflections', '35mm film grain'],
        negativePrompt: 'watermark, text overlay, blurry face, extra fingers, deformed hands',
        assembledPrompt: 'Vertical 9:16 portrait framing. Low-angle long shot of Kael Vance, late-20s lean night courier with rain-damp short dark hair, subtle scar above left eyebrow, wearing a matte charcoal waterproof trench shell with amber seam piping and a sealed titanium courier case glowing with a tiny amber LED. He stands frozen on a soaked concrete rooftop ledge watching distant towers flicker dark through heavy midnight rain. Shot on a 35mm Cooke anamorphic lens at f/2.0, full-frame depth, cool 4200K rain skylight rim-lighting his shoulders against the warm amber practical glow on his chest, volumetric fog drifting between skyscrapers, wet reflections, subtle 35mm film grain. --ar 9:16',
        aiEnhancedPrompt: null,
        targetGenerator: 'gemini',
        createdAt: DEMO_DATE,
      },
      script: {
        id: 'scrp_demo_1',
        sceneId: 'scene_demo_1',
        narration: 'Every tower in Sector Nine went dark at midnight—except the case pulsing against my chest.',
        wordCount: 16,
        estimatedDuration: 6.4,
        visualAction: 'Hold on Kael against the dying skyline as amber light pulses twice.',
        soundEffects: ['heavy rain', 'distant transformer hum', 'soft electronic pulse'],
        musicMood: 'Low sub-bass drone rising slowly',
        pacing: 'Measured, deliberate pause after midnight',
        transition: 'Hard cut on thunderclap',
        emotionLevel: 7,
        narrationStyle: 'suspenseful',
        createdAt: DEMO_DATE,
      },
      videoPrompt: {
        id: 'vidp_demo_1',
        sceneId: 'scene_demo_1',
        veoPrompt: 'Vertical 9:16 portrait video. Starting from the rooftop still frame, heavy rain streaks diagonally across the lens as distant skyscraper lights blink off block by block. Slowly dolly in from a low angle behind Kael as his trench shell billows in the wind and he tilts his chin toward the darkening horizon. The tiny amber LED on his titanium chest case pulses steadily, illuminating droplets on his gloved fingers.',
        runwayPrompt: 'Vertical 9:16 video. Low-angle 35mm anamorphic slow dolly-in toward the hooded courier standing on a wet rooftop. Rain intensifies, distant tower windows die sequentially, amber chest-case glow reflects off wet concrete, coat fabric whips softly in the wind.',
        klingPrompt: 'Vertical 9:16 portrait video. Continuous slow push-in toward a night courier standing on a rain-soaked rooftop. Natural wind physics ripple his charcoal trench coat while diagonal rain catches cool skylight and the warm amber LED pulses on his strapped case.',
        wanLtxPrompt: '9:16 vertical cinematic clip, 35mm anamorphic lens, slow dolly forward, low angle. Rain-soaked courier stands on rooftop overlooking blacking-out skyline, wet coat billowing, distant tower lights extinguishing one by one, pulsing amber LED on chest case, heavy rain streaks.',
        generalPrompt: 'Vertical 9:16 cinematic shot starting from the rooftop frame. Slow dolly in as rain pours, skyline lights go out, coat ripples, and the amber courier case pulses.',
        motionBreakdown: {
          seconds_0_3: 'Rain cuts across frame; leftmost tower lights shut down cleanly.',
          seconds_3_7: 'Camera slowly dollies closer; coat hem ripples in crosswind.',
          seconds_7_10: 'Kael tightens his grip on the case; amber LED pulses bright before cut.',
        },
        camera: { type: 'LS', movement: 'dolly_in', speed: 'slow' },
        continuityNote: 'Cut cleanly on the downward tilt of his head into the neon alley below.',
        createdAt: DEMO_DATE,
      },
      notes: 'Opening hook frame — try tweaking the mood or pasting your own Gemini Imagen frame right over this sample!',
    },
    {
      id: 'scene_demo_2',
      projectId: 'proj_demo_neon_rain',
      sceneNumber: 2,
      title: 'Neon Alley Check',
      storyBeat: 'setup',
      description: 'Kael steps into a narrow service alley mirrored with rain puddles and checks the countdown reflection in his smart-visor.',
      setting: 'Tight rain-slicked concrete alley lined with humming AC units, amber signage on the left, cool cyan doorway reflection on the right',
      action: '@kael pauses between two narrow brick walls, tilting his wrist to inspect the tiny amber timer on the courier case',
      mood: 'Noir, watchful, enclosed',
      duration: 10,
      generatedImageUrl: makeStoryboardFrame({
        scene: 2,
        label: 'Neon Alley Check',
        subtitle: '9:16 vertical · Mirror puddle reflections',
        topColor: '#161124',
        midColor: '#241a38',
        accentColor: '#ff9d3b',
        horizonY: 880,
        silhouette: 'alley',
      }),
      camera: {
        shotType: 'MS',
        angle: 'eye_level',
        movement: 'tracking',
        movementSpeed: 'slow',
        lens: { focalLength: 50, aperture: 1.8, type: 'spherical', brand: 'Zeiss' },
        sensor: 'Super 35',
      },
      lighting: {
        setup: 'neon',
        temperature: 3800,
        mood: 'mysterious',
        keyLight: 'warm amber wall sign from camera left',
        fillLight: 'pale cyan reflection off wet asphalt from right',
        atmosphere: ['steam vents', 'wet mist'],
        colorGrade: 'teal_orange',
      },
      imagePrompt: {
        id: 'imgp_demo_2',
        sceneId: 'scene_demo_2',
        characterSnippet: DEMO_CHARACTER.promptSnippet,
        settingDescription: 'Narrow rain-slicked cyberpunk service alley with glowing amber and cyan reflections in dark puddles',
        actionDescription: 'Paused mid-stride checking the small amber LED timer on the strapped titanium courier case',
        cameraAngle: 'eye-level medium shot, 50mm Zeiss lens, f/1.8 shallow depth',
        lightingSetup: 'amber neon wall sign key light from left, cyan doorway fill from right, warm 3800K mix',
        mood: 'noir, claustrophobic, focused',
        artStyle: '35mm film still, crisp droplet specular highlights, organic grain',
        modifiers: ['shallow depth of field', 'puddle reflections', 'steam haze'],
        negativePrompt: 'watermark, text overlay, cartoon style, extra limbs, distorted hands',
        assembledPrompt: 'Vertical 9:16 portrait framing. Eye-level medium shot of Kael Vance, late-20s lean night courier with rain-damp short dark hair, subtle scar above left eyebrow, wearing a matte charcoal waterproof trench shell with amber seam piping and a sealed titanium courier case glowing with a tiny amber LED. He pauses in a narrow rain-slicked alley between brick walls lined with steam vents, tilting the case slightly to inspect its glowing countdown LED. Shot on a 50mm Zeiss lens at f/1.8, shallow depth of field, warm amber wall light on the left cheek and cool cyan puddle reflection on the right shoulder, atmospheric mist. --ar 9:16',
        aiEnhancedPrompt: null,
        targetGenerator: 'gemini',
        createdAt: DEMO_DATE,
      },
      script: {
        id: 'scrp_demo_2',
        sceneId: 'scene_demo_2',
        narration: 'Four minutes left before the relay shuts permanently. One shortcut left—right under the bridge.',
        wordCount: 15,
        estimatedDuration: 6.0,
        visualAction: 'Amber reflection glides across his visor as steam drifts past camera.',
        soundEffects: ['dripping gutter', 'quiet countdown beep', 'steam hiss'],
        musicMood: 'Ticking muffled percussion under synth pad',
        pacing: 'Crisp, urgent whisper',
        transition: 'Match cut upward toward skybridge light',
        emotionLevel: 6,
        narrationStyle: 'whispery',
        createdAt: DEMO_DATE,
      },
      videoPrompt: {
        id: 'vidp_demo_2',
        sceneId: 'scene_demo_2',
        veoPrompt: 'Vertical 9:16 portrait video. Starting from the alley medium shot, thick steam curls slowly across the foreground while rain dimples the neon puddle at Kael’s boots. He raises his gloved thumb to wipe rain off the titanium case glass, glances down at the ticking amber reflection, then whips his gaze upward toward the upper skybridge.',
        runwayPrompt: 'Vertical 9:16 video. Subtle handheld tracking push-in through misty alley steam. Courier wipes droplets off his glowing chest case, checks countdown reflection, then looks sharply up as overhead white light flickers on.',
        klingPrompt: 'Vertical 9:16 portrait video. Realistic steam drift and puddle ripples around Kael in a tight wet alley. Slow breath condensation visible in cool air as he checks the glowing case and snaps his head up.',
        wanLtxPrompt: '9:16 vertical cinematic video, 50mm f/1.8 shallow focus, narrow wet alley, steam drifting across lens. Courier wipes rain from glowing amber case, glances upward sharply, cyan and amber reflections shimmering in dark puddles.',
        generalPrompt: 'Vertical 9:16 video starting in the wet neon alley. Steam drifts past lens, Kael wipes rain off the case, checks the glow, then looks sharply up.',
        motionBreakdown: {
          seconds_0_3: 'Steam curls across lens while Kael wipes rain from the case surface.',
          seconds_3_7: 'Warm amber timer light reflects sharply across his damp face.',
          seconds_7_10: 'A faint searchlight flashes above; Kael snaps his gaze up.',
        },
        camera: { type: 'MS', movement: 'tracking', speed: 'slow' },
        continuityNote: 'White flash from overhead leads straight into Scene 3 skybridge sweep.',
        createdAt: DEMO_DATE,
      },
      notes: 'Try Step 3 browser Table Read here to hear the full sequence play continuously.',
    },
    {
      id: 'scene_demo_3',
      projectId: 'proj_demo_neon_rain',
      sceneNumber: 3,
      title: 'Skybridge Sweep',
      storyBeat: 'rising_action',
      description: 'Kael flattens behind a steel girder on the rain-swept skybridge while a cool white searchlight carves through the mist.',
      setting: 'Suspended steel skybridge spanning flooded city streets, thick fog and bright diagonal searchlight beams cutting across wet cables',
      action: '@kael crouches sharply against the railing as a sweeping light beam misses his shoulder by inches',
      mood: 'High tension, exposed, kinetic',
      duration: 10,
      generatedImageUrl: makeStoryboardFrame({
        scene: 3,
        label: 'Skybridge Sweep',
        subtitle: '9:16 vertical · Searchlight cuts the fog',
        topColor: '#0e1b29',
        midColor: '#1b3854',
        accentColor: '#5cc8ff',
        horizonY: 840,
        silhouette: 'bridge',
      }),
      camera: {
        shotType: 'MCU',
        angle: 'dutch',
        movement: 'pan_right',
        movementSpeed: 'medium',
        lens: { focalLength: 24, aperture: 2.8, type: 'anamorphic', brand: 'ARRI' },
        sensor: 'Large Format',
      },
      lighting: {
        setup: 'chiaroscuro',
        temperature: 6200,
        mood: 'suspenseful',
        keyLight: 'harsh cool white overhead searchlight beam',
        fillLight: 'dim amber LED glow tucked under coat lapel',
        atmosphere: ['god rays', 'heavy rain', 'dense fog'],
        colorGrade: 'cold_blue',
      },
      imagePrompt: null,
      script: {
        id: 'scrp_demo_3',
        sceneId: 'scene_demo_3',
        narration: 'The patrol beam missed my shoulder by half a meter. I held my breath until the concrete trembled.',
        wordCount: 18,
        estimatedDuration: 7.2,
        visualAction: 'Beam rakes across wet cables behind him as he stays frozen low.',
        soundEffects: ['low turbine hum', 'sweeping rotor wash', 'rain hitting steel'],
        musicMood: 'Tight pulsing synth arpeggio building speed',
        pacing: 'Faster breathless cadence',
        transition: 'Whip pan right into sprint',
        emotionLevel: 8,
        narrationStyle: 'dramatic',
        createdAt: DEMO_DATE,
      },
      videoPrompt: null,
      notes: 'Try clicking Generate Image Prompt & Video Motion in Steps 2 & 4 using the Cinema Rig.',
    },
    {
      id: 'scene_demo_4',
      projectId: 'proj_demo_neon_rain',
      sceneNumber: 4,
      title: 'Sprint Through Amber Fog',
      storyBeat: 'climax',
      description: 'Alarms flicker across the lower deck as Kael sprints through thick amber exhaust fog, vaulting a wet steel barrier toward the terminal.',
      setting: 'Wide rain-flooded transit deck filled with glowing amber steam clouds and distant flashing red corridor beacons',
      action: '@kael sprints flat-out toward the camera vaulting a low concrete divider, water splashing violently around his boots',
      mood: 'Explosive urgency, frantic motion',
      duration: 10,
      generatedImageUrl: null,
      camera: {
        shotType: 'MS',
        angle: 'ground_level',
        movement: 'tracking',
        movementSpeed: 'fast',
        lens: { focalLength: 24, aperture: 2.8, type: 'spherical', brand: 'Sony' },
        sensor: 'Full Frame',
      },
      lighting: {
        setup: 'volumetric',
        temperature: 3400,
        mood: 'energetic',
        keyLight: 'amber fog floodlights from behind',
        fillLight: 'pulsing red alarm spill from left corridor',
        atmosphere: ['volumetric fog', 'water spray', 'lens flare'],
        colorGrade: 'warm_vintage',
      },
      imagePrompt: null,
      script: null,
      videoPrompt: null,
      notes: 'Unfinished on purpose — test Batch Generation to finish Scenes 4–6 in one click.',
    },
    {
      id: 'scene_demo_5',
      projectId: 'proj_demo_neon_rain',
      sceneNumber: 5,
      title: 'The Relay Lock',
      storyBeat: 'resolution',
      description: 'Skidding to a halt inside a hushed concrete vault, Kael slams the titanium courier case onto the scanner pad just as the lock turns green.',
      setting: 'Minimal brutalist communications vault with rain still visible beyond frosted glass doors, soft amber and emerald console reflections',
      action: '@kael exhales sharply and presses the glowing courier case flat onto the steel docking plate',
      mood: 'Relief, hushed stillness, triumph',
      duration: 10,
      generatedImageUrl: null,
      camera: {
        shotType: 'CU',
        angle: 'eye_level',
        movement: 'zoom_in',
        movementSpeed: 'slow',
        lens: { focalLength: 85, aperture: 1.4, type: 'spherical', brand: 'Zeiss' },
        sensor: 'Super 35',
      },
      lighting: {
        setup: 'soft',
        temperature: 4800,
        mood: 'hopeful',
        keyLight: 'soft emerald status glow from docking console',
        fillLight: 'cool frosted glass daylight spill from rear',
        atmosphere: ['subtle mist'],
        colorGrade: 'neutral_film',
      },
      imagePrompt: null,
      script: null,
      videoPrompt: null,
      notes: '',
    },
    {
      id: 'scene_demo_6',
      projectId: 'proj_demo_neon_rain',
      sceneNumber: 6,
      title: 'City Reboots',
      storyBeat: 'ending',
      description: 'Through the rain-beaded terminal glass, distant tower windows ripple back to warm gold across the skyline as Kael removes his visor.',
      setting: 'Wide glass observation balcony overlooking the rain-clearing skyline at pre-dawn blue hour as gold window lights cascade on',
      action: '@kael leans both palms on the steel rail with his visor resting in one hand, watching the city wake back up',
      mood: 'Calm, triumphant, cinematic exhale',
      duration: 10,
      generatedImageUrl: null,
      camera: {
        shotType: 'ELS',
        angle: 'eye_level',
        movement: 'crane_up',
        movementSpeed: 'slow',
        lens: { focalLength: 35, aperture: 4.0, type: 'anamorphic', brand: 'Cooke' },
        sensor: 'Large Format',
      },
      lighting: {
        setup: 'blue_hour',
        temperature: 5400,
        mood: 'inspirational',
        keyLight: 'warm gold skyline horizon emerging through clouds',
        fillLight: 'cool pre-dawn sky ambient fill',
        atmosphere: ['clearing mist', 'wet glass reflections'],
        colorGrade: 'teal_orange',
      },
      imagePrompt: null,
      script: null,
      videoPrompt: null,
      notes: '',
    },
  ],
  createdAt: DEMO_DATE,
  updatedAt: DEMO_DATE,
};
