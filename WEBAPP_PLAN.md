# 🎬 WEBAPP_PLAN.md — AI Video Production Studio

## Hyper-Comprehensive Implementation Plan

> **Higgsfield-Inspired AI Video Production Platform**
> Built with React + Vite + TypeScript (TSX)
> AI Backend: Any OpenAI-compatible API (Gemini, OpenRouter, Ollama, etc.)
> Actual image/video generation: Done manually on Gemini website / other tools
> This app handles: Ideation, prompting, scripting, storyboarding, and prompt management

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Architecture & Tech Stack](#2-architecture--tech-stack)
3. [Folder Structure](#3-folder-structure)
4. [Feature Breakdown (Higgsfield Feature Parity)](#4-feature-breakdown)
5. [Data Models & TypeScript Types](#5-data-models--typescript-types)
6. [Page-by-Page UI Specification](#6-page-by-page-ui-specification)
7. [AI Integration Layer](#7-ai-integration-layer)
8. [Prompt Engineering System](#8-prompt-engineering-system)
9. [Built-in Categories, Modifiers & Presets](#9-built-in-categories-modifiers--presets)
10. [State Management](#10-state-management)
11. [Routing & Navigation](#11-routing--navigation)
12. [Styling & Design System](#12-styling--design-system)
13. [Implementation Phases](#13-implementation-phases)
14. [Component Tree](#14-component-tree)

---

## 1. Project Overview

### What This App Is
A **local-first, API-powered creative control room** — inspired by Higgsfield.ai — that acts as your personal AI Director for video production. You talk to the app via any OpenAI-compatible API (Gemini, GPT, Claude, local models via Ollama/LM Studio), and it orchestrates the entire pre-production pipeline:

- **Generates ideas** from categories/themes you select
- **Creates storyboards** with 6-scene breakdowns
- **Writes image prompts** optimized for AI image generators
- **Writes video prompts** optimized for Veo, Runway, Kling, Minimax
- **Writes scripts** with narration, SFX, and pacing for each scene
- **Manages characters** with persistent identity descriptions (Soul ID equivalent)
- **Provides cinematic presets** for camera, lighting, mood, and style
- **Organizes projects** with full history and asset tracking

### What This App Is NOT
- NOT an image generator (you copy prompts to Gemini/ChatGPT/Midjourney)
- NOT a video generator (you copy prompts to Veo/Runway/Kling)
- NOT a video editor (you use CapCut/DaVinci for assembly)

### Core Philosophy
**One-click prompt generation with full creative control.** Like Higgsfield, the app should feel like talking to an AI Director who understands cinematography, storytelling, and prompt engineering.

---

## 2. Architecture & Tech Stack

### Frontend
| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| Framework | React | 19.x | UI rendering |
| Build Tool | Vite | 6.x | Fast dev/build |
| Language | TypeScript (TSX) | 5.x | Type safety |
| Routing | React Router | 7.x | SPA navigation |
| State | Zustand | 5.x | Global state management |
| Storage | IndexedDB (via Dexie.js) | 4.x | Persistent local storage for projects, characters, history |
| Styling | Vanilla CSS + CSS Modules | — | Scoped, maintainable styles |
| Icons | Lucide React | latest | Consistent icon system |
| Markdown | react-markdown | latest | Render AI responses |
| Toasts | Sonner | latest | Notifications |
| DnD | @dnd-kit/core | latest | Drag-and-drop for storyboard reordering |
| Animations | Framer Motion | 12.x | Page transitions, micro-animations |

### AI Backend (API-Based)
| Config Field | Description | Example |
|-------------|-------------|---------|
| `apiKey` | Your API key | `AIzaSy...` |
| `baseUrl` | API endpoint | `https://generativelanguage.googleapis.com/v1beta/openai` |
| `model` | Model identifier | `gemini-2.5-flash` |
| `temperature` | Creativity (0-2) | `0.9` |
| `maxTokens` | Response length limit | `8192` |

The app will use the **OpenAI-compatible chat completions format** (`/chat/completions`) so it works with:
- Google Gemini (via OpenAI-compatible endpoint)
- OpenRouter (any model)
- OpenAI (GPT-4o, etc.)
- Ollama / LM Studio (local models)
- Any OpenAI-compatible proxy

### Data Persistence
All data is stored **locally in IndexedDB** — no backend server needed. Projects, characters, prompts, history, and settings all persist across sessions.

---

## 3. Folder Structure

```
src/
├── main.tsx                          # App entry point
├── App.tsx                           # Root component with router
├── vite-env.d.ts                     # Vite type declarations
│
├── api/
│   ├── client.ts                     # OpenAI-compatible API client
│   ├── types.ts                      # API request/response types
│   └── prompts/                      # System prompt templates
│       ├── ideaGenerator.ts          # Idea generation system prompt
│       ├── sceneBreaker.ts           # Scene breakdown system prompt
│       ├── imagePrompter.ts          # Image prompt system prompt
│       ├── videoPrompter.ts          # Video prompt system prompt
│       ├── scriptWriter.ts           # Script writing system prompt
│       ├── characterDesigner.ts      # Character description system prompt
│       ├── storyboardDirector.ts     # Full storyboard system prompt
│       ├── negativePromptBuilder.ts  # Negative prompt system prompt
│       └── promptEnhancer.ts         # Prompt refinement system prompt
│
├── components/
│   ├── layout/
│   │   ├── AppShell.tsx              # Main layout wrapper
│   │   ├── Sidebar.tsx               # Navigation sidebar
│   │   ├── Header.tsx                # Top bar with project selector
│   │   ├── CommandPalette.tsx        # Cmd+K quick actions
│   │   └── StatusBar.tsx             # Bottom status bar (API status, tokens used)
│   │
│   ├── common/
│   │   ├── Button.tsx                # Primary button component
│   │   ├── Input.tsx                 # Text input
│   │   ├── TextArea.tsx              # Multi-line input
│   │   ├── Select.tsx                # Dropdown select
│   │   ├── Modal.tsx                 # Modal dialog
│   │   ├── Tabs.tsx                  # Tab navigation
│   │   ├── Card.tsx                  # Content card
│   │   ├── Badge.tsx                 # Status/category badge
│   │   ├── Chip.tsx                  # Selectable chip/tag
│   │   ├── ChipGroup.tsx            # Group of selectable chips
│   │   ├── Slider.tsx                # Range slider
│   │   ├── Toggle.tsx                # Toggle switch
│   │   ├── Tooltip.tsx               # Hover tooltip
│   │   ├── ProgressBar.tsx           # Progress indicator
│   │   ├── LoadingSpinner.tsx        # Loading state
│   │   ├── EmptyState.tsx            # Empty content placeholder
│   │   ├── CopyButton.tsx            # One-click copy to clipboard
│   │   ├── MarkdownRenderer.tsx      # Render markdown from AI
│   │   ├── ImageUploader.tsx         # Drag-drop image upload
│   │   └── ConfirmDialog.tsx         # Confirmation modal
│   │
│   ├── ai/
│   │   ├── AIChatPanel.tsx           # Chat interface for AI copilot
│   │   ├── AIResponseCard.tsx        # Formatted AI response display
│   │   ├── StreamingText.tsx         # Streaming response renderer
│   │   ├── TokenCounter.tsx          # Real-time token count display
│   │   └── ModelSelector.tsx         # Model switching dropdown
│   │
│   ├── project/
│   │   ├── ProjectCard.tsx           # Project thumbnail card
│   │   ├── ProjectGrid.tsx           # Grid of project cards
│   │   ├── NewProjectWizard.tsx      # Multi-step project creation
│   │   └── ProjectSettings.tsx       # Project-level settings
│   │
│   ├── character/
│   │   ├── CharacterCard.tsx         # Character profile card
│   │   ├── CharacterEditor.tsx       # Full character editor
│   │   ├── CharacterGallery.tsx      # Browse saved characters
│   │   ├── CharacterSheet.tsx        # Front/side/back reference display
│   │   └── SoulIdBadge.tsx           # Character identity indicator
│   │
│   ├── storyboard/
│   │   ├── StoryboardTimeline.tsx    # Horizontal timeline of 6 scenes
│   │   ├── SceneCard.tsx             # Individual scene in storyboard
│   │   ├── SceneEditor.tsx           # Edit a single scene's details
│   │   ├── SceneReorderPanel.tsx     # Drag-drop scene reordering
│   │   └── StoryArcIndicator.tsx     # Visual arc (hook → climax → end)
│   │
│   ├── prompt/
│   │   ├── PromptBuilder.tsx         # Main prompt assembly interface
│   │   ├── PromptPreview.tsx         # Live preview of generated prompt
│   │   ├── PromptHistory.tsx         # Past generated prompts
│   │   ├── ModifierPicker.tsx        # Select modifiers from categories
│   │   ├── CategorySelector.tsx      # Pick categories/themes
│   │   ├── NegativePromptPanel.tsx   # Negative prompt builder
│   │   ├── CameraPresetPicker.tsx    # Cinema camera presets
│   │   ├── LightingPresetPicker.tsx  # Lighting mood presets
│   │   ├── StylePresetPicker.tsx     # Visual style presets
│   │   ├── MotionPresetPicker.tsx    # Camera motion presets
│   │   ├── AspectRatioPicker.tsx     # Aspect ratio selector
│   │   └── PromptExportPanel.tsx     # Export all prompts for copying
│   │
│   ├── script/
│   │   ├── ScriptEditor.tsx          # Full script editing interface
│   │   ├── SceneScript.tsx           # Individual scene script
│   │   ├── NarrationTimer.tsx        # Word count → estimated duration
│   │   ├── ScriptTimeline.tsx        # Visual timeline with timestamps
│   │   └── ScriptExport.tsx          # Export compiled script
│   │
│   ├── cinema/
│   │   ├── CinemaControls.tsx        # Camera rig controls panel
│   │   ├── LensSelector.tsx          # Focal length / lens type
│   │   ├── ShotTypeSelector.tsx      # Shot type (CU, MS, WS, etc.)
│   │   ├── CameraMotionBuilder.tsx   # Build camera movement sequence
│   │   └── CinemaPresetLibrary.tsx   # Saved cinema setups
│   │
│   ├── export/
│   │   ├── ExportDashboard.tsx       # Master export view
│   │   ├── PromptCopyCard.tsx        # Individual prompt with copy button
│   │   ├── BulkExport.tsx            # Export all as JSON/TXT/MD
│   │   └── WorkflowChecklist.tsx     # Step-by-step checklist
│   │
│   └── settings/
│       ├── ApiSettings.tsx           # API key, base URL, model config
│       ├── PresetManager.tsx         # Manage custom presets
│       ├── CategoryManager.tsx       # Manage custom categories
│       └── ThemeSettings.tsx         # Dark/light mode, accent color
│
├── pages/
│   ├── DashboardPage.tsx             # Home — project overview
│   ├── IdeaGeneratorPage.tsx         # Step 1: Generate video ideas
│   ├── CharacterStudioPage.tsx       # Character management (Soul ID)
│   ├── StoryboardPage.tsx            # Step 2: Scene breakdown + storyboard
│   ├── ImagePromptStudioPage.tsx     # Step 3: Image prompt generation
│   ├── ScriptWriterPage.tsx          # Step 4: Scene scripts
│   ├── VideoPromptStudioPage.tsx     # Step 5: Video prompt generation
│   ├── CinemaStudioPage.tsx          # Camera/lighting controls
│   ├── ExportPage.tsx                # Step 6: Export everything
│   ├── PromptLibraryPage.tsx         # Browse/search all saved prompts
│   ├── SettingsPage.tsx              # App settings
│   └── ProjectPage.tsx               # Individual project workspace
│
├── store/
│   ├── useProjectStore.ts            # Project state
│   ├── useCharacterStore.ts          # Character state
│   ├── usePromptStore.ts             # Generated prompts state
│   ├── useScriptStore.ts             # Scripts state
│   ├── usePresetStore.ts             # Presets & modifiers state
│   ├── useSettingsStore.ts           # App settings state
│   ├── useAIStore.ts                 # AI chat/response state
│   └── useUIStore.ts                 # UI state (sidebar, modals, etc.)
│
├── db/
│   ├── database.ts                   # Dexie.js database setup
│   ├── migrations.ts                 # Schema migrations
│   └── seeds.ts                      # Default presets, categories, modifiers
│
├── hooks/
│   ├── useAIChat.ts                  # AI chat with streaming support
│   ├── useProject.ts                 # Project CRUD operations
│   ├── useCharacter.ts               # Character CRUD operations
│   ├── usePromptBuilder.ts           # Prompt assembly logic
│   ├── useClipboard.ts               # Copy to clipboard
│   ├── useKeyboardShortcuts.ts       # Global keyboard shortcuts
│   ├── useLocalStorage.ts            # LocalStorage wrapper
│   ├── useDebounce.ts                # Debounce utility
│   └── useWordCount.ts               # Word count + time estimate
│
├── utils/
│   ├── promptAssembler.ts            # Assemble prompt from parts
│   ├── tokenEstimator.ts             # Estimate token count
│   ├── exportFormats.ts              # JSON/TXT/MD export helpers
│   ├── storyArc.ts                   # Story arc structure helpers
│   ├── timeCalculator.ts             # Words → seconds calculator
│   ├── idGenerator.ts                # UUID generation
│   └── validators.ts                 # Input validation helpers
│
├── data/
│   ├── categories.ts                 # Built-in content categories
│   ├── themes.ts                     # Built-in themes
│   ├── cameraPresets.ts              # Camera angle/motion presets
│   ├── lightingPresets.ts            # Lighting mood presets
│   ├── stylePresets.ts               # Visual style presets
│   ├── motionPresets.ts              # Camera motion presets
│   ├── negativePrompts.ts            # Common negative prompt modules
│   ├── shotTypes.ts                  # Cinematography shot types
│   ├── lensTypes.ts                  # Lens/focal length database
│   ├── aspectRatios.ts               # Supported aspect ratios
│   ├── genres.ts                     # Video genres
│   ├── moods.ts                      # Mood/atmosphere options
│   ├── colorGrades.ts                # Color grading presets
│   └── platforms.ts                  # Target platform specs
│
├── types/
│   ├── project.ts                    # Project types
│   ├── character.ts                  # Character types
│   ├── scene.ts                      # Scene types
│   ├── prompt.ts                     # Prompt types
│   ├── script.ts                     # Script types
│   ├── preset.ts                     # Preset types
│   ├── cinema.ts                     # Cinema control types
│   └── settings.ts                   # Settings types
│
└── styles/
    ├── index.css                     # Global styles + CSS variables
    ├── reset.css                     # CSS reset
    ├── variables.css                 # Design tokens
    ├── animations.css                # Keyframe animations
    ├── typography.css                # Font styles
    └── components/                   # Component-specific CSS modules
        ├── Sidebar.module.css
        ├── PromptBuilder.module.css
        ├── StoryboardTimeline.module.css
        └── ...
```

---

## 4. Feature Breakdown

### 4.1 — Dashboard & Project Management
*Inspired by: Higgsfield's centralized creative hub*

| Feature | Description | Priority |
|---------|-------------|----------|
| Project Grid | Card-based grid showing all projects with thumbnails | P0 |
| New Project Wizard | Multi-step creation: name, category, theme, platform, character | P0 |
| Project Templates | Pre-built templates (YouTube Short, TikTok Ad, Product Demo, etc.) | P1 |
| Project Duplication | Clone a project with all its prompts and settings | P1 |
| Project Archive | Soft-delete with restore capability | P2 |
| Recent Activity | Timeline of recent actions across all projects | P2 |
| Search & Filter | Search projects by name, category, tag, date | P1 |
| Project Stats | Token usage, prompt count, scene count per project | P2 |

### 4.2 — Idea Generator
*Inspired by: Higgsfield's AI Creative Copilot + Supercomputer Agent*

| Feature | Description | Priority |
|---------|-------------|----------|
| Category Selector | Pick from built-in or custom categories (Comedy, Horror, Motivational, etc.) | P0 |
| Theme Picker | Select themes (Underdog story, Revenge arc, Coming of age, etc.) | P0 |
| Tone Dial | Slider from Serious ↔ Funny, Dark ↔ Light | P0 |
| Platform Target | Select target platform (TikTok, YouTube Shorts, Reels, YouTube) | P0 |
| Audience Selector | Target audience (Gen Z, Professionals, Kids, etc.) | P1 |
| Trend Integration | Text input for current trends/hashtags to incorporate | P1 |
| Idea Variations | Generate 3-5 idea variations from same inputs | P0 |
| Idea Refinement | Chat with AI to refine/iterate on selected idea | P0 |
| Idea History | Browse previously generated ideas | P1 |
| One-Click Storyboard | Select an idea → auto-generate 6-scene breakdown | P0 |
| Hook Analyzer | AI analyzes the hook strength (first 3 seconds) of an idea | P2 |
| Competitor Analysis Input | Paste a competitor video description for AI to analyze | P2 |

### 4.3 — Character Studio (Soul ID Equivalent)
*Inspired by: Higgsfield's Soul ID, Cast Feature, Character Consistency*

| Feature | Description | Priority |
|---------|-------------|----------|
| Character Creator | Define character: name, appearance, clothing, accessories, personality | P0 |
| Character Image Upload | Upload reference image(s) of your character | P0 |
| Character Description Generator | AI generates detailed visual description from uploaded image | P0 |
| Character Gallery | Browse all saved characters | P0 |
| Character Sheet View | Display front/side/back description (text-based reference) | P1 |
| Character Variants | Save multiple outfits/poses for same character | P1 |
| Character Tagging | Summon characters with @CharacterName in prompts | P1 |
| Character Consistency Prompt | Auto-inject character description into every image prompt | P0 |
| Character Import/Export | JSON export/import for sharing characters | P2 |
| Multi-Character Scenes | Support for multiple characters in same scene | P1 |

### 4.4 — Storyboard & Scene Breakdown
*Inspired by: Higgsfield Popcorn Storyboard, Shot List, Auto/Manual Modes*

| Feature | Description | Priority |
|---------|-------------|----------|
| Auto Storyboard Mode | One-click: Idea → 6 connected scenes with full descriptions | P0 |
| Manual Scene Editor | Edit each scene individually: setting, action, mood, camera | P0 |
| Scene Timeline | Horizontal scrollable timeline showing all 6 scenes | P0 |
| Scene Reordering | Drag-and-drop to reorder scenes | P1 |
| Story Arc Indicator | Visual indicator: Hook → Setup → Rising → Climax → Resolution → Ending | P0 |
| Scene Thumbnails | Placeholder slots for uploading generated scene images | P1 |
| Scene Continuity Check | AI validates that scenes flow logically from one to next | P1 |
| Scene Duration Control | Set custom duration per scene (default: 10s each) | P1 |
| Total Duration Calculator | Shows total video duration based on scene configs | P0 |
| Scene Notes | Free-text notes field per scene | P1 |
| Storyboard Export | Export storyboard as markdown/JSON/PDF | P1 |
| Shot List Generator | From storyboard, generate detailed shot-by-shot list | P1 |

### 4.5 — Image Prompt Studio
*Inspired by: Higgsfield's Smart Prompt Generator, Modular Prompting, Reference-Aware Generation*

| Feature | Description | Priority |
|---------|-------------|----------|
| Prompt Builder UI | Visual prompt assembly with selectable categories | P0 |
| Character Auto-Inject | Automatically include character description in every prompt | P0 |
| Scene Context | Auto-include scene setting, action, mood from storyboard | P0 |
| Camera Preset Selector | Pick from built-in camera angles/shots | P0 |
| Lighting Preset Selector | Pick from built-in lighting setups | P0 |
| Style Preset Selector | Pick from built-in art styles | P0 |
| Mood/Atmosphere Selector | Pick mood keywords | P0 |
| Negative Prompt Builder | Modular negative prompt categories | P1 |
| Prompt Preview | Live preview of assembled prompt text | P0 |
| AI Enhancement | One-click: AI refines/enhances your prompt | P0 |
| Prompt Variations | Generate 3 variations of same prompt | P1 |
| Copy to Clipboard | One-click copy entire prompt | P0 |
| Batch Generate | Generate all 6 scene prompts at once | P0 |
| Custom Modifiers | Add your own modifiers to any category | P0 |
| Prompt Scoring | AI rates prompt quality (1-10) with suggestions | P2 |
| Platform-Specific Optimization | Optimize prompt for specific generator (Gemini, Midjourney, DALL-E) | P1 |
| Prompt Templates | Save frequently used prompt structures as templates | P1 |

### 4.6 — Script Writer
*Inspired by: Higgsfield's production workflow, UGC Builder voice/emotion controls*

| Feature | Description | Priority |
|---------|-------------|----------|
| Per-Scene Script Generator | AI writes narration for each scene (constrained to ~25 words/10s) | P0 |
| Word Count → Duration | Real-time word count with estimated speaking duration | P0 |
| Narration Style Selector | Pick style: dramatic, casual, energetic, whispered, etc. | P0 |
| Emotion/Energy Dial | Set emotion intensity per scene | P1 |
| Sound Effects Suggestions | AI suggests SFX for each scene | P0 |
| Music Mood Selector | Pick background music mood per scene | P1 |
| Pacing Notes | AI generates pacing instructions per scene | P0 |
| Transition Suggestions | AI suggests transitions between scenes | P0 |
| Full Script Compiler | Compile all 6 scene scripts into one master document | P0 |
| Script Export | Export as TXT, MD, or JSON | P0 |
| Voiceover Script View | Clean view showing only narration text (for TTS input) | P1 |
| Hook Optimization | AI specifically optimizes Scene 1 for maximum hook power | P1 |
| CTA Generator | AI generates strong closing CTA for Scene 6 | P1 |

### 4.7 — Video Prompt Studio
*Inspired by: Higgsfield Cinema Studio, Camera Rig, Motion Presets*

| Feature | Description | Priority |
|---------|-------------|----------|
| Per-Scene Video Prompt Generator | AI writes video generation prompt for each scene | P0 |
| Multi-Platform Prompts | Generate separate prompts optimized for Veo, Runway, Kling, Minimax | P0 |
| Camera Motion Selector | Pick from motion presets (pan, tilt, zoom, dolly, orbit, crane, etc.) | P0 |
| Motion Speed Control | Set motion speed: slow, medium, fast | P0 |
| Motion Breakdown | 0-3s / 3-7s / 7-10s action timeline per scene | P0 |
| Shot Type Override | Override shot type per scene (CU, MS, WS, etc.) | P0 |
| Lens Simulator | Pick focal length + aperture for depth-of-field description | P1 |
| Sensor Type Selector | Cinema camera sensor type (for prompt flavor) | P2 |
| Continuity Notes | Auto-include how scene ends → how next scene begins | P1 |
| Batch Generate | Generate all 6 video prompts at once | P0 |
| Copy to Clipboard | One-click copy per prompt | P0 |
| Video Prompt Templates | Save and reuse video prompt structures | P1 |

### 4.8 — Cinema Studio Controls
*Inspired by: Higgsfield Cinema Studio 3.5+ with virtual camera racks*

| Feature | Description | Priority |
|---------|-------------|----------|
| Virtual Camera Rack | Simulated camera control panel | P1 |
| Lens Library | Browse lenses by brand (Cooke, Zeiss, etc.) and focal length | P2 |
| Focal Length Slider | 8mm (ultra-wide) to 200mm (telephoto) | P1 |
| Aperture Control | f/1.4 to f/22 with bokeh description preview | P2 |
| Sensor Type | Full Frame, Super 35, IMAX, etc. | P2 |
| Camera Movement Builder | Build multi-step camera movements | P1 |
| Motion Preset Library | Browse and apply pre-built motion sequences | P1 |
| Save Custom Camera Setups | Save your favorite camera configurations | P1 |
| Shot Composition Guides | Rule of thirds, golden ratio, leading lines | P2 |

### 4.9 — Prompt Library & History
*Inspired by: Higgsfield's Apps Library, project management*

| Feature | Description | Priority |
|---------|-------------|----------|
| All Prompts View | Searchable list of every prompt ever generated | P1 |
| Filter by Type | Filter: image prompts, video prompts, scripts, ideas | P1 |
| Filter by Project | Filter by project | P1 |
| Favorite Prompts | Star/bookmark prompts for quick access | P1 |
| Prompt Tagging | Custom tags on any prompt | P2 |
| Prompt Reuse | One-click reuse a past prompt in new project | P1 |
| Prompt Comparison | Side-by-side compare two prompts | P2 |
| Bulk Export | Export all prompts for a project as ZIP | P2 |

### 4.10 — Export & Workflow Dashboard
*Inspired by: Higgsfield's production pipeline, workflow orchestration*

| Feature | Description | Priority |
|---------|-------------|----------|
| Master Export View | All assets for a project in one view | P0 |
| Workflow Checklist | Step-by-step visual checklist with completion tracking | P0 |
| Per-Scene Export Card | Card per scene: image prompt + video prompt + script + copy buttons | P0 |
| Bulk Copy | Copy all 6 image prompts (or video prompts) at once | P0 |
| Export as Markdown | Full project export as .md file | P0 |
| Export as JSON | Structured data export | P1 |
| Export for Gemini | Specially formatted for pasting into Gemini | P0 |
| Print-Ready Storyboard | Printable storyboard layout | P2 |

### 4.11 — AI Copilot Chat (Persistent Sidebar)
*Inspired by: Higgsfield Supercomputer Agent, AI Creative Copilot*

| Feature | Description | Priority |
|---------|-------------|----------|
| Slide-Out Chat Panel | Always-accessible AI chat on right side | P0 |
| Context-Aware | Chat automatically knows current project, scene, and assets | P0 |
| Streaming Responses | Real-time streaming of AI responses | P0 |
| Conversation History | Per-project chat history | P1 |
| Quick Actions | Buttons: "Improve this prompt", "Make it more dramatic", etc. | P0 |
| Token Counter | Show tokens used per message and total | P1 |
| System Prompt Viewer | View/edit the system prompt being sent | P2 |

### 4.12 — Settings & Configuration

| Feature | Description | Priority |
|---------|-------------|----------|
| API Configuration | API key, base URL, model, temperature, max tokens | P0 |
| Multi-Provider Support | Save multiple API configs and switch between them | P1 |
| Connection Test | Test API connection with one click | P0 |
| Custom Categories | Create/edit/delete custom content categories | P0 |
| Custom Modifiers | Create/edit/delete custom prompt modifiers | P0 |
| Custom Presets | Create/edit/delete custom camera/lighting/style presets | P1 |
| Theme Toggle | Dark mode / Light mode | P0 |
| Accent Color | Customizable accent color | P2 |
| Data Management | Import/export all app data as JSON | P1 |
| Reset to Defaults | Reset presets/categories to built-in defaults | P1 |
| Keyboard Shortcuts | Customizable keyboard shortcuts reference | P2 |

---

## 5. Data Models & TypeScript Types

### Project
```typescript
interface Project {
  id: string;
  name: string;
  description: string;
  category: string;
  theme: string;
  tone: { serious: number; dark: number }; // 0-100 sliders
  platform: Platform;
  characterIds: string[];
  idea: Idea | null;
  scenes: Scene[];
  status: 'draft' | 'in_progress' | 'completed' | 'archived';
  createdAt: Date;
  updatedAt: Date;
  tags: string[];
}

type Platform = 'youtube_shorts' | 'tiktok' | 'instagram_reels' | 'youtube' | 'custom';
```

### Character (Soul ID)
```typescript
interface Character {
  id: string;
  name: string;
  alias: string; // @mention name
  description: string; // Detailed visual description
  appearance: {
    body: string;
    face: string;
    clothing: string;
    accessories: string;
    colors: string[];
    distinguishingFeatures: string;
  };
  personality: string;
  referenceImages: string[]; // Base64 or file paths
  variants: CharacterVariant[];
  promptSnippet: string; // Auto-generated prompt-ready description
  createdAt: Date;
  updatedAt: Date;
}

interface CharacterVariant {
  id: string;
  name: string; // e.g., "Battle Armor", "Casual"
  description: string;
  promptSnippet: string;
}
```

### Scene
```typescript
interface Scene {
  id: string;
  projectId: string;
  sceneNumber: number; // 1-6
  title: string;
  storyBeat: StoryBeat;
  description: string;
  setting: string;
  action: string;
  mood: string;
  duration: number; // seconds (default: 10)
  
  // Generated content
  imagePrompt: ImagePrompt | null;
  videoPrompt: VideoPrompt | null;
  script: SceneScript | null;
  
  // Cinema controls
  camera: CameraConfig;
  lighting: LightingConfig;
  
  // User uploads
  generatedImageUrl: string | null; // Uploaded after external generation
  notes: string;
}

type StoryBeat = 'hook' | 'setup' | 'rising_action' | 'climax' | 'resolution' | 'ending';
```

### Image Prompt
```typescript
interface ImagePrompt {
  id: string;
  sceneId: string;
  characterSnippet: string;
  settingDescription: string;
  actionDescription: string;
  cameraAngle: string;
  lightingSetup: string;
  mood: string;
  artStyle: string;
  modifiers: string[];
  negativePrompt: string;
  
  assembledPrompt: string; // Final combined prompt
  aiEnhancedPrompt: string | null; // AI-refined version
  
  targetGenerator: 'gemini' | 'midjourney' | 'dalle' | 'flux' | 'general';
  createdAt: Date;
}
```

### Video Prompt
```typescript
interface VideoPrompt {
  id: string;
  sceneId: string;
  
  veoPrompt: string; // Optimized for Google Veo
  runwayPrompt: string; // Optimized for Runway Gen-3
  klingPrompt: string; // Optimized for Kling
  generalPrompt: string; // General purpose
  
  motionBreakdown: {
    seconds_0_3: string;
    seconds_3_7: string;
    seconds_7_10: string;
  };
  
  camera: {
    type: string; // CU, MS, WS, etc.
    movement: string; // Pan, tilt, dolly, etc.
    speed: 'slow' | 'medium' | 'fast';
  };
  
  continuityNote: string; // How this scene transitions to next
  createdAt: Date;
}
```

### Scene Script
```typescript
interface SceneScript {
  id: string;
  sceneId: string;
  narration: string;
  wordCount: number;
  estimatedDuration: number; // seconds
  visualAction: string;
  soundEffects: string[];
  musicMood: string;
  pacing: string;
  transition: string;
  emotionLevel: number; // 1-10
  narrationStyle: NarrationStyle;
  createdAt: Date;
}

type NarrationStyle = 'dramatic' | 'casual' | 'energetic' | 'whispery' | 
                      'authoritative' | 'playful' | 'suspenseful' | 'inspirational';
```

### Cinema Configuration
```typescript
interface CameraConfig {
  shotType: ShotType;
  angle: CameraAngle;
  movement: CameraMovement;
  movementSpeed: 'slow' | 'medium' | 'fast';
  lens: {
    focalLength: number; // 8-200mm
    aperture: number; // f/1.4 - f/22
    type: string; // anamorphic, spherical, etc.
    brand: string; // Cooke, Zeiss, etc.
  };
  sensor: string; // Full Frame, Super 35, etc.
}

interface LightingConfig {
  setup: string; // Rembrandt, butterfly, etc.
  temperature: number; // Kelvin: 2700-6500
  mood: string;
  keyLight: string;
  fillLight: string;
  atmosphere: string[]; // volumetric, god rays, etc.
  colorGrade: string;
}

type ShotType = 'ECU' | 'CU' | 'MCU' | 'MS' | 'MLS' | 'LS' | 'ELS' |
               'OTS' | 'POV' | 'aerial' | 'low_angle' | 'high_angle' | 'dutch';

type CameraAngle = 'eye_level' | 'low' | 'high' | 'birds_eye' | 'worms_eye' |
                   'dutch' | 'overhead' | 'ground_level';

type CameraMovement = 'static' | 'pan_left' | 'pan_right' | 'tilt_up' | 'tilt_down' |
                      'dolly_in' | 'dolly_out' | 'truck_left' | 'truck_right' |
                      'crane_up' | 'crane_down' | 'orbit_cw' | 'orbit_ccw' |
                      'zoom_in' | 'zoom_out' | 'crash_zoom' | 'rack_focus' |
                      'handheld' | 'steadicam' | 'fpv_drone' | 'tracking' | 'whip_pan';
```

### Settings
```typescript
interface AppSettings {
  api: {
    providers: ApiProvider[];
    activeProviderId: string;
  };
  ui: {
    theme: 'dark' | 'light' | 'system';
    accentColor: string;
    sidebarCollapsed: boolean;
  };
  defaults: {
    sceneDuration: number;
    sceneCount: number;
    platform: Platform;
    imageGenerator: string;
    videoGenerator: string;
  };
}

interface ApiProvider {
  id: string;
  name: string; // "Gemini", "OpenRouter", "Local Ollama"
  apiKey: string;
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number;
  isDefault: boolean;
}
```

---

## 6. Page-by-Page UI Specification

### 6.1 — Dashboard Page
```
┌──────────────────────────────────────────────────────────────┐
│  [Logo] AI Video Studio          [+ New Project]  [⚙ Settings]│
├──────────┬───────────────────────────────────────────────────┤
│          │                                                    │
│ Sidebar  │  📊 Welcome Back                                   │
│          │  ┌──────────┬──────────┬──────────┐               │
│ ⚡ Dash   │  │ 12       │ 48       │ 288      │               │
│ 💡 Ideas  │  │ Projects │ Scenes   │ Prompts  │               │
│ 👤 Chars  │  └──────────┴──────────┴──────────┘               │
│ 🎬 Story  │                                                    │
│ 🖼️ Image  │  Recent Projects                                   │
│ 📝 Script │  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐     │
│ 🎥 Video  │  │Project1│ │Project2│ │Project3│ │ + New  │     │
│ 🎯 Cinema │  │ 🎬     │ │ 🎬     │ │ 🎬     │ │        │     │
│ 📤 Export │  │ 6/6 ✓  │ │ 3/6    │ │ 1/6    │ │        │     │
│ 📚 Library│  └────────┘ └────────┘ └────────┘ └────────┘     │
│           │                                                    │
│ ──────── │  Quick Actions                                      │
│ ⚙ Settings│  [💡 Generate Idea] [🎬 New Storyboard] [👤 New Char]│
│           │                                                    │
└──────────┴───────────────────────────────────────────────────┘
```

### 6.2 — Idea Generator Page
```
┌──────────────────────────────────────────────────────────────┐
│  💡 IDEA GENERATOR                                     [AI 🤖]│
├──────────────────────────┬───────────────────────────────────┤
│                          │                                    │
│  Category                │  Generated Ideas                   │
│  ┌────┐┌────┐┌────┐     │                                    │
│  │Com ││Hor ││Mot │     │  💡 Idea 1: "A skeleton warrior..." │
│  │edy ││ror ││iva │     │     ⭐ Hook Score: 8/10              │
│  └────┘└────┘└────┘     │     [Use This] [Refine] [Vary]      │
│  ┌────┐┌────┐┌────┐     │                                    │
│  │Act ││Edu ││Dra │     │  💡 Idea 2: "The last skeleton..."  │
│  │ion ││cat ││ma  │     │     ⭐ Hook Score: 7/10              │
│  └────┘└────┘└────┘     │     [Use This] [Refine] [Vary]      │
│  [+ Custom]              │                                    │
│                          │  💡 Idea 3: "In a world where..."   │
│  Theme                   │     ⭐ Hook Score: 9/10              │
│  ┌────────────────┐      │     [Use This] [Refine] [Vary]      │
│  │ Underdog Story │      │                                    │
│  │ Revenge Arc    │      │                                    │
│  │ Fish Out Water │      │                                    │
│  │ Quest/Journey  │      │                                    │
│  └────────────────┘      │                                    │
│                          │                                    │
│  Tone    [■■■■□□□] 60%   │                                    │
│  Dark    [■■□□□□□] 30%   │                                    │
│                          │                                    │
│  Platform  [TikTok ▼]    │                                    │
│  Audience  [Gen Z  ▼]    │                                    │
│  Character [@Skeleton ▼]  │                                    │
│                          │                                    │
│  [🎲 Generate Ideas]     │                                    │
│                          │                                    │
└──────────────────────────┴───────────────────────────────────┘
```

### 6.3 — Storyboard Page
```
┌────────────────────────────────────────────────────────────────┐
│  🎬 STORYBOARD — "Skeleton's Quest"           [Auto] [Manual] │
├────────────────────────────────────────────────────────────────┤
│                                                                │
│  Story Arc:  🪝Hook → 📖Setup → 📈Rising → 💥Climax → 📉Resolve → 🏁End │
│                                                                │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ │
│  │ Scene 1  │ │ Scene 2  │ │ Scene 3  │ │ Scene 4  │ │ Scene 5  │ │ Scene 6  │ │
│  │ 🪝 HOOK  │ │ 📖 SETUP │ │ 📈 RISE  │ │ 💥 CLIMAX│ │ 📉 RESOLV│ │ 🏁 END   │ │
│  │          │ │          │ │          │ │          │ │          │ │          │ │
│  │ [img📷]  │ │ [img📷]  │ │ [img📷]  │ │ [img📷]  │ │ [img📷]  │ │ [img📷]  │ │
│  │          │ │          │ │          │ │          │ │          │ │          │ │
│  │ 0:00-10  │ │ 0:10-20  │ │ 0:20-30  │ │ 0:30-40  │ │ 0:40-50  │ │ 0:50-60  │ │
│  │ [Edit]   │ │ [Edit]   │ │ [Edit]   │ │ [Edit]   │ │ [Edit]   │ │ [Edit]   │ │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘ │
│                                                                │
│  Total Duration: 60s    Scenes: 6/6    Status: ✅ Complete       │
│                                                                │
│  ┌─── Scene Editor (Scene 1 selected) ─────────────────────┐  │
│  │ Title: "The Awakening"                                   │  │
│  │ Setting: Dark dungeon, cobwebs, dim torch light          │  │
│  │ Action: Skeleton rises from stone slab, eyes glow blue   │  │
│  │ Mood: Mysterious, eerie, anticipatory                    │  │
│  │ Camera: [Wide Shot ▼]  Motion: [Slow Dolly In ▼]        │  │
│  │ Notes: ___________________________________________        │  │
│  │ [📷 Gen Image Prompt] [📝 Gen Script] [🎥 Gen Video Prompt]│  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

### 6.4 — Image Prompt Studio Page
```
┌────────────────────────────────────────────────────────────────┐
│  🖼️ IMAGE PROMPT STUDIO — Scene 1 of 6         [◀ Prev] [Next ▶]│
├─────────────────────────────┬──────────────────────────────────┤
│  PROMPT BUILDER             │  PROMPT PREVIEW                   │
│                             │                                   │
│  👤 Character               │  ┌─────────────────────────────┐  │
│  ┌────────────────────┐     │  │                             │  │
│  │ @Skeleton (locked)  │     │  │  "A skeleton warrior with   │  │
│  └────────────────────┘     │  │   glowing blue eyes, wearing│  │
│                             │  │   tattered black cape,       │  │
│  📸 Camera Angle            │  │   standing in a dark        │  │
│  ┌────┐┌────┐┌────┐┌────┐  │  │   dungeon lit by flickering │  │
│  │ CU ││ MS ││ WS ││ Low│  │  │   torches. Wide shot, eye   │  │
│  └────┘└────┘└────┘└────┘  │  │   level. Rembrandt lighting  │  │
│                             │  │   with warm 3000K tungsten.  │  │
│  💡 Lighting                │  │   Cinematic film grain.      │  │
│  ┌────┐┌────┐┌────┐┌────┐  │  │   Mysterious atmosphere     │  │
│  │Rem ││But ││Neon││Nat │  │  │   with volumetric fog."      │  │
│  └────┘└────┘└────┘└────┘  │  │                             │  │
│                             │  └─────────────────────────────┘  │
│  🎨 Art Style               │                                   │
│  ┌────┐┌────┐┌────┐┌────┐  │  Token Est: ~85 tokens             │
│  │Cin ││Ani ││Pho ││CGI │  │  Quality Score: ⭐⭐⭐⭐ 8/10         │
│  └────┘└────┘└────┘└────┘  │                                   │
│                             │  [📋 Copy] [✨ Enhance] [🔄 Vary]  │
│  🌙 Mood                    │                                   │
│  ┌────┐┌────┐┌────┐┌────┐  │  ── Negative Prompt ──            │
│  │Mys ││Epi ││Ten ││Joy │  │  "blur, noise, extra limbs,       │
│  └────┘└────┘└────┘└────┘  │   watermark, text, deformed"      │
│                             │  [📋 Copy]                         │
│  ➕ Custom Modifiers         │                                   │
│  [fog] [grain] [bokeh] [+] │  [Generate All 6 Scenes ▶▶]       │
│                             │                                   │
└─────────────────────────────┴──────────────────────────────────┘
```

### 6.5 — Export Dashboard Page
```
┌────────────────────────────────────────────────────────────────┐
│  📤 EXPORT — "Skeleton's Quest"               [📥 Export All]  │
├────────────────────────────────────────────────────────────────┤
│                                                                │
│  ✅ Workflow Checklist                                          │
│  ☑ Idea Generated    ☑ Storyboard Complete    ☑ Image Prompts  │
│  ☑ Scripts Written   ☑ Video Prompts          ☐ Images Uploaded│
│                                                                │
│  ┌─── Scene 1: "The Awakening" ────────────────────────────┐  │
│  │                                                          │  │
│  │  🖼️ IMAGE PROMPT                            [📋 Copy]    │  │
│  │  "A skeleton warrior with glowing blue..."               │  │
│  │                                                          │  │
│  │  📝 SCRIPT (10s)                             [📋 Copy]    │  │
│  │  "In the depths of an ancient dungeon..."                │  │
│  │                                                          │  │
│  │  🎥 VIDEO PROMPT (Veo)                       [📋 Copy]    │  │
│  │  "Camera slowly dollies in as skeleton's..."             │  │
│  │                                                          │  │
│  │  🎥 VIDEO PROMPT (Runway)                    [📋 Copy]    │  │
│  │  "Medium wide shot, slow dolly forward..."               │  │
│  │                                                          │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                │
│  ┌─── Scene 2: "The Discovery" ────────────────────────────┐  │
│  │  ... (same layout)                                       │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                │
│  [📋 Copy All Image Prompts] [📋 Copy All Scripts]              │
│  [📋 Copy All Video Prompts] [📥 Export as Markdown]            │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

---

## 7. AI Integration Layer

### API Client Architecture

```typescript
// api/client.ts — Core AI Client

class AIClient {
  private config: ApiProvider;
  
  async chat(messages: ChatMessage[], options?: ChatOptions): Promise<string>;
  async chatStream(messages: ChatMessage[], onChunk: (text: string) => void): Promise<string>;
  async testConnection(): Promise<{ success: boolean; model: string; error?: string }>;
  
  // Pre-built pipelines
  async generateIdeas(input: IdeaInput): Promise<Idea[]>;
  async generateStoryboard(idea: Idea, character: Character): Promise<Scene[]>;
  async generateImagePrompt(scene: Scene, character: Character, modifiers: Modifier[]): Promise<ImagePrompt>;
  async generateVideoPrompt(scene: Scene, platform: string): Promise<VideoPrompt>;
  async generateScript(scene: Scene, style: NarrationStyle): Promise<SceneScript>;
  async enhancePrompt(prompt: string): Promise<string>;
  async analyzeHookStrength(idea: string): Promise<{ score: number; feedback: string }>;
  async checkContinuity(scenes: Scene[]): Promise<{ issues: string[]; suggestions: string[] }>;
}
```

### System Prompt Templates
Each AI function uses a carefully crafted system prompt stored in `api/prompts/`. These are the core of the app's intelligence:

| Prompt File | Purpose | Key Instructions |
|------------|---------|------------------|
| `ideaGenerator.ts` | Generate video ideas | Takes category, theme, tone, platform, character. Returns 3-5 structured ideas with hook scores |
| `sceneBreaker.ts` | Break idea into 6 scenes | Takes idea + character. Returns 6 scenes following Hook→Setup→Rising→Climax→Resolution→End arc |
| `imagePrompter.ts` | Write image gen prompts | Takes scene + character + modifiers. Returns self-contained image prompt with all visual details |
| `videoPrompter.ts` | Write video gen prompts | Takes scene + camera config. Returns platform-specific prompts with motion breakdowns |
| `scriptWriter.ts` | Write 10s scene scripts | Takes scene + style. Returns narration (≤25 words), SFX, pacing, transitions |
| `characterDesigner.ts` | Generate character description | Takes uploaded image description. Returns structured character profile |
| `promptEnhancer.ts` | Refine/improve prompts | Takes raw prompt. Returns enhanced version with cinematographic details |
| `negativePromptBuilder.ts` | Build negative prompts | Takes art style + common issues. Returns categorized negative prompts |

### Response Parsing
All AI responses use structured JSON output format:

```typescript
// Example: System prompt forces JSON output
const IDEA_GENERATOR_SYSTEM = `
You are an AI video idea generator. Always respond in this exact JSON format:
{
  "ideas": [
    {
      "title": "...",
      "concept": "...",
      "hookLine": "...",
      "hookScore": 8,
      "targetEmotion": "...",
      "scenes_preview": ["scene1_summary", "scene2_summary", ...]
    }
  ]
}
`;
```

---

## 8. Prompt Engineering System

### How Prompts Are Assembled

The Image Prompt Studio assembles prompts from **modular layers** (inspired by Higgsfield's "One Task, One Prompt" rule):

```
┌──────────────────────────────────────────┐
│           ASSEMBLED IMAGE PROMPT          │
├──────────────────────────────────────────┤
│                                          │
│  Layer 1: CHARACTER (auto-injected)      │
│  "A skeleton warrior with glowing blue   │
│   eyes, wearing a tattered black cape"   │
│                                          │
│  Layer 2: SCENE CONTEXT (from storyboard)│
│  "standing in a dark medieval dungeon    │
│   with cobwebbed stone walls"            │
│                                          │
│  Layer 3: ACTION (from scene editor)     │
│  "raising a glowing magical sword above  │
│   their head triumphantly"               │
│                                          │
│  Layer 4: CAMERA (from preset picker)    │
│  "low-angle wide shot, looking up at     │
│   the character heroically"              │
│                                          │
│  Layer 5: LIGHTING (from preset picker)  │
│  "dramatic Rembrandt lighting with warm  │
│   3000K torch light, rim-lit from behind"│
│                                          │
│  Layer 6: STYLE (from preset picker)     │
│  "cinematic film still, shallow depth    │
│   of field, 35mm film grain"             │
│                                          │
│  Layer 7: MOOD (from selector)           │
│  "epic, triumphant atmosphere with       │
│   volumetric light rays"                 │
│                                          │
│  Layer 8: MODIFIERS (user-selected)      │
│  "4K, ultra detailed, masterpiece,       │
│   award-winning cinematography"          │
│                                          │
├──────────────────────────────────────────┤
│  NEGATIVE PROMPT (separate)              │
│  "blur, noise, extra limbs, watermark,   │
│   text, deformed, low quality"           │
└──────────────────────────────────────────┘
```

### Prompt Assembly Algorithm
```typescript
function assembleImagePrompt(config: PromptConfig): string {
  const layers = [
    config.character?.promptSnippet,      // Layer 1
    config.scene?.setting,                // Layer 2
    config.scene?.action,                 // Layer 3
    formatCamera(config.camera),          // Layer 4
    formatLighting(config.lighting),      // Layer 5
    config.stylePreset?.promptText,       // Layer 6
    config.mood?.promptText,              // Layer 7
    config.modifiers.map(m => m.text).join(', '), // Layer 8
  ].filter(Boolean);
  
  return layers.join('. ') + '.';
}
```

---

## 9. Built-in Categories, Modifiers & Presets

### 9.1 — Content Categories (User Selectable + Custom)
```typescript
const CATEGORIES = [
  // Entertainment
  { id: 'comedy', label: 'Comedy', icon: '😂', color: '#FFD700' },
  { id: 'horror', label: 'Horror', icon: '👻', color: '#8B0000' },
  { id: 'action', label: 'Action', icon: '💥', color: '#FF4500' },
  { id: 'drama', label: 'Drama', icon: '🎭', color: '#4B0082' },
  { id: 'romance', label: 'Romance', icon: '❤️', color: '#FF69B4' },
  { id: 'scifi', label: 'Sci-Fi', icon: '🚀', color: '#00CED1' },
  { id: 'fantasy', label: 'Fantasy', icon: '🧙', color: '#9B59B6' },
  { id: 'mystery', label: 'Mystery', icon: '🔍', color: '#2C3E50' },
  
  // Educational / Info
  { id: 'educational', label: 'Educational', icon: '📚', color: '#3498DB' },
  { id: 'motivational', label: 'Motivational', icon: '🔥', color: '#E67E22' },
  { id: 'documentary', label: 'Documentary', icon: '🎬', color: '#95A5A6' },
  { id: 'explainer', label: 'Explainer', icon: '💡', color: '#F39C12' },
  
  // Commercial
  { id: 'product_demo', label: 'Product Demo', icon: '📦', color: '#1ABC9C' },
  { id: 'ugc_ad', label: 'UGC Ad', icon: '📱', color: '#E74C3C' },
  { id: 'testimonial', label: 'Testimonial', icon: '⭐', color: '#F1C40F' },
  { id: 'brand_story', label: 'Brand Story', icon: '🏢', color: '#34495E' },
  
  // Trending
  { id: 'storytime', label: 'Storytime', icon: '📖', color: '#8E44AD' },
  { id: 'satisfying', label: 'Satisfying', icon: '😌', color: '#27AE60' },
  { id: 'asmr', label: 'ASMR', icon: '🎧', color: '#D5A6BD' },
  { id: 'challenge', label: 'Challenge', icon: '🏆', color: '#C0392B' },
];
```

### 9.2 — Story Themes
```typescript
const THEMES = [
  { id: 'underdog', label: 'Underdog Story', description: 'Nobody → Hero' },
  { id: 'revenge', label: 'Revenge Arc', description: 'Wronged → Justice' },
  { id: 'fish_out_of_water', label: 'Fish Out of Water', description: 'Wrong place, adapt & thrive' },
  { id: 'quest', label: 'Quest / Journey', description: 'Mission with obstacles' },
  { id: 'rags_to_riches', label: 'Rags to Riches', description: 'Nothing → Everything' },
  { id: 'forbidden', label: 'Forbidden / Taboo', description: 'Breaking rules, facing consequences' },
  { id: 'redemption', label: 'Redemption', description: 'From villain to hero' },
  { id: 'survival', label: 'Survival', description: 'Against all odds' },
  { id: 'rivalry', label: 'Rivalry', description: 'Two forces clash' },
  { id: 'transformation', label: 'Transformation', description: 'Becoming something new' },
  { id: 'mystery_reveal', label: 'Mystery / Reveal', description: 'Building to a twist' },
  { id: 'coming_of_age', label: 'Coming of Age', description: 'Growth and self-discovery' },
  { id: 'heist', label: 'Heist / Scheme', description: 'Planning and executing a plan' },
  { id: 'last_stand', label: 'Last Stand', description: 'Final battle, everything at stake' },
  { id: 'love_story', label: 'Love Story', description: 'Connection against odds' },
  { id: 'what_if', label: 'What If...?', description: 'Speculative / alternate reality' },
];
```

### 9.3 — Camera Presets
```typescript
const SHOT_TYPES = [
  { id: 'ecu', label: 'Extreme Close-Up', abbr: 'ECU', description: 'Eyes, hands, details only' },
  { id: 'cu', label: 'Close-Up', abbr: 'CU', description: 'Face fills the frame' },
  { id: 'mcu', label: 'Medium Close-Up', abbr: 'MCU', description: 'Head and shoulders' },
  { id: 'ms', label: 'Medium Shot', abbr: 'MS', description: 'Waist up' },
  { id: 'mls', label: 'Medium Long Shot', abbr: 'MLS', description: 'Knees up' },
  { id: 'ls', label: 'Long Shot', abbr: 'LS', description: 'Full body with environment' },
  { id: 'els', label: 'Extreme Long Shot', abbr: 'ELS', description: 'Tiny figure in vast landscape' },
  { id: 'ots', label: 'Over-the-Shoulder', abbr: 'OTS', description: 'Looking over character\'s shoulder' },
  { id: 'pov', label: 'Point of View', abbr: 'POV', description: 'Through character\'s eyes' },
  { id: 'aerial', label: 'Aerial / Drone', description: 'High overhead view' },
  { id: 'low_angle', label: 'Low Angle (Hero)', description: 'Looking up — power, dominance' },
  { id: 'high_angle', label: 'High Angle', description: 'Looking down — vulnerability' },
  { id: 'dutch', label: 'Dutch Angle', description: 'Tilted frame — unease, tension' },
  { id: 'two_shot', label: 'Two Shot', description: 'Two characters in frame' },
];

const CAMERA_MOVEMENTS = [
  // Static
  { id: 'static', label: 'Static', description: 'No camera movement', category: 'static' },
  
  // Pan (horizontal rotation)
  { id: 'pan_left', label: 'Pan Left', description: 'Camera rotates left', category: 'pan' },
  { id: 'pan_right', label: 'Pan Right', description: 'Camera rotates right', category: 'pan' },
  { id: 'whip_pan', label: 'Whip Pan', description: 'Ultra-fast horizontal pan', category: 'pan' },
  
  // Tilt (vertical rotation)
  { id: 'tilt_up', label: 'Tilt Up', description: 'Camera tilts upward', category: 'tilt' },
  { id: 'tilt_down', label: 'Tilt Down', description: 'Camera tilts downward', category: 'tilt' },
  
  // Dolly (forward/backward)
  { id: 'dolly_in', label: 'Dolly In', description: 'Camera physically moves closer', category: 'dolly' },
  { id: 'dolly_out', label: 'Dolly Out', description: 'Camera pulls away', category: 'dolly' },
  
  // Truck (lateral)
  { id: 'truck_left', label: 'Truck Left', description: 'Camera slides left', category: 'truck' },
  { id: 'truck_right', label: 'Truck Right', description: 'Camera slides right', category: 'truck' },
  
  // Crane
  { id: 'crane_up', label: 'Crane Up', description: 'Camera rises vertically', category: 'crane' },
  { id: 'crane_down', label: 'Crane Down', description: 'Camera descends vertically', category: 'crane' },
  
  // Orbit
  { id: 'orbit_cw', label: 'Orbit Clockwise', description: '360° around subject CW', category: 'orbit' },
  { id: 'orbit_ccw', label: 'Orbit Counter-CW', description: '360° around subject CCW', category: 'orbit' },
  
  // Zoom
  { id: 'zoom_in', label: 'Zoom In', description: 'Lens zoom closer', category: 'zoom' },
  { id: 'zoom_out', label: 'Zoom Out', description: 'Lens zoom wider', category: 'zoom' },
  { id: 'crash_zoom', label: 'Crash Zoom', description: 'Dramatic fast zoom', category: 'zoom' },
  
  // Complex
  { id: 'tracking', label: 'Tracking Shot', description: 'Camera follows subject movement', category: 'complex' },
  { id: 'steadicam', label: 'Steadicam', description: 'Smooth floating movement', category: 'complex' },
  { id: 'handheld', label: 'Handheld', description: 'Shaky, documentary feel', category: 'complex' },
  { id: 'fpv_drone', label: 'FPV Drone', description: 'First-person drone flight through', category: 'complex' },
  { id: 'rack_focus', label: 'Rack Focus', description: 'Shift focus foreground ↔ background', category: 'complex' },
  { id: 'bullet_time', label: 'Bullet Time', description: 'Frozen moment, camera orbits', category: 'complex' },
];
```

### 9.4 — Lighting Presets
```typescript
const LIGHTING_PRESETS = [
  // Classic Cinema
  { id: 'rembrandt', label: 'Rembrandt', description: 'Triangle of light on shadow side of face — dramatic, thriller mood', temperature: 3500 },
  { id: 'butterfly', label: 'Butterfly / Paramount', description: 'Light from above — glamorous, emphasizes cheekbones', temperature: 4000 },
  { id: 'split', label: 'Split Lighting', description: 'Half face lit, half dark — duality, mystery', temperature: 3000 },
  { id: 'loop', label: 'Loop Lighting', description: 'Small shadow of nose on cheek — natural, flattering', temperature: 4500 },
  { id: 'broad', label: 'Broad Lighting', description: 'Lit side faces camera — open, approachable', temperature: 4000 },
  
  // Atmospheric
  { id: 'golden_hour', label: 'Golden Hour', description: 'Warm, golden sunlight — nostalgic, romantic', temperature: 3000 },
  { id: 'blue_hour', label: 'Blue Hour', description: 'Cool twilight tones — melancholy, ethereal', temperature: 6500 },
  { id: 'neon', label: 'Neon / Cyberpunk', description: 'Colorful neon lighting — futuristic, energetic', temperature: null },
  { id: 'moonlight', label: 'Moonlight', description: 'Cool, silver moonlit scene — mysterious, serene', temperature: 6000 },
  { id: 'candlelight', label: 'Candlelight', description: 'Warm, flickering soft light — intimate, ancient', temperature: 2700 },
  
  // Dramatic
  { id: 'chiaroscuro', label: 'Chiaroscuro', description: 'Extreme contrast light/dark — intense, painterly', temperature: 3500 },
  { id: 'silhouette', label: 'Silhouette', description: 'Backlit, subject in shadow — mysterious, iconic', temperature: 5000 },
  { id: 'rim_light', label: 'Rim Light', description: 'Edge-lit from behind — ethereal, separating from background', temperature: 5000 },
  { id: 'volumetric', label: 'Volumetric / God Rays', description: 'Light beams through atmosphere — epic, divine', temperature: 4500 },
  { id: 'under_light', label: 'Under Lighting', description: 'Light from below — sinister, horror', temperature: 3000 },
  
  // Studio
  { id: 'soft_box', label: 'Soft Box', description: 'Even, diffused studio light — clean, professional', temperature: 5000 },
  { id: 'ring_light', label: 'Ring Light', description: 'Even face lighting, circular catchlights — beauty, social media', temperature: 5000 },
  { id: 'natural', label: 'Natural / Available', description: 'Whatever light exists — documentary, authentic', temperature: null },
];
```

### 9.5 — Visual Style Presets
```typescript
const STYLE_PRESETS = [
  // Cinematic
  { id: 'cinematic', label: 'Cinematic Film', promptText: 'cinematic film still, 35mm, shallow depth of field, film grain, color graded' },
  { id: 'blockbuster', label: 'Blockbuster', promptText: 'blockbuster movie still, IMAX quality, epic scale, dramatic color grading' },
  { id: 'indie_film', label: 'Indie Film', promptText: 'indie film aesthetic, natural lighting, muted colors, intimate framing' },
  { id: 'noir', label: 'Film Noir', promptText: 'film noir style, black and white, high contrast, dramatic shadows, venetian blind lighting' },
  
  // Animation
  { id: 'pixar', label: 'Pixar / 3D Animation', promptText: '3D animated, Pixar-style rendering, smooth textures, expressive eyes, vibrant colors' },
  { id: 'anime', label: 'Anime', promptText: 'anime style, cel-shaded, detailed line work, vibrant colors, dynamic composition' },
  { id: 'ghibli', label: 'Studio Ghibli', promptText: 'Studio Ghibli inspired, watercolor backgrounds, soft lighting, detailed nature, whimsical' },
  { id: 'disney_2d', label: 'Classic 2D Animation', promptText: 'classic hand-drawn animation style, clean lines, painted backgrounds, expressive characters' },
  
  // Photorealistic
  { id: 'photorealistic', label: 'Photorealistic', promptText: 'photorealistic, 8K, ultra detailed, natural lighting, RAW photo quality' },
  { id: 'iphone', label: 'iPhone / Smartphone', promptText: 'iPhone photo, realistic, natural, unfiltered, authentic social media aesthetic' },
  { id: 'dslr', label: 'Professional DSLR', promptText: 'professional DSLR photograph, sharp focus, beautiful bokeh, studio quality' },
  
  // Stylized
  { id: 'comic', label: 'Comic Book', promptText: 'comic book style, bold outlines, halftone dots, dynamic angles, speech bubbles optional' },
  { id: 'watercolor', label: 'Watercolor', promptText: 'watercolor painting, soft edges, color bleeding, paper texture, artistic' },
  { id: 'oil_painting', label: 'Oil Painting', promptText: 'oil painting on canvas, visible brushstrokes, rich colors, classical art' },
  { id: 'concept_art', label: 'Concept Art', promptText: 'concept art, digital painting, matte painting, environment design, cinematic composition' },
  { id: 'retro_vhs', label: 'Retro VHS', promptText: 'VHS aesthetic, scan lines, tracking distortion, retro 80s colors, analog noise' },
  { id: 'cyberpunk', label: 'Cyberpunk', promptText: 'cyberpunk aesthetic, neon lights, rain-soaked streets, holographic elements, tech noir' },
  { id: 'fantasy_art', label: 'Fantasy Art', promptText: 'fantasy art, magical atmosphere, ethereal glow, detailed fantasy environment' },
  { id: 'horror', label: 'Horror', promptText: 'horror atmosphere, unsettling, dark shadows, eerie lighting, suspenseful composition' },
  
  // Viral / Social Media
  { id: 'y2k', label: 'Y2K Aesthetic', promptText: 'Y2K aesthetic, chrome, iridescent, bubblegum pink, early 2000s nostalgia' },
  { id: 'vaporwave', label: 'Vaporwave', promptText: 'vaporwave aesthetic, pink and purple gradients, retro technology, greek statues, glitch' },
  { id: 'dark_academia', label: 'Dark Academia', promptText: 'dark academia aesthetic, warm tones, old books, gothic architecture, moody' },
  { id: 'cottagecore', label: 'Cottagecore', promptText: 'cottagecore aesthetic, pastoral, wildflowers, warm sunlight, cozy rustic' },
];
```

### 9.6 — Mood & Atmosphere
```typescript
const MOODS = [
  { id: 'epic', label: 'Epic', keywords: 'epic, grand, sweeping, monumental, awe-inspiring' },
  { id: 'mysterious', label: 'Mysterious', keywords: 'mysterious, enigmatic, foggy, shadows, hidden' },
  { id: 'tense', label: 'Tense', keywords: 'tense, suspenseful, edge-of-seat, anxious, gripping' },
  { id: 'joyful', label: 'Joyful', keywords: 'joyful, bright, happy, uplifting, celebratory' },
  { id: 'melancholic', label: 'Melancholic', keywords: 'melancholic, somber, wistful, bittersweet, lonely' },
  { id: 'peaceful', label: 'Peaceful', keywords: 'peaceful, serene, tranquil, calm, meditative' },
  { id: 'chaotic', label: 'Chaotic', keywords: 'chaotic, frenzied, explosive, intense, overwhelming' },
  { id: 'romantic', label: 'Romantic', keywords: 'romantic, intimate, tender, warm, dreamy' },
  { id: 'eerie', label: 'Eerie', keywords: 'eerie, unsettling, uncanny, haunting, otherworldly' },
  { id: 'triumphant', label: 'Triumphant', keywords: 'triumphant, victorious, powerful, heroic, glorious' },
  { id: 'whimsical', label: 'Whimsical', keywords: 'whimsical, playful, fantastical, curious, magical' },
  { id: 'gritty', label: 'Gritty', keywords: 'gritty, raw, harsh, urban, unpolished' },
  { id: 'nostalgic', label: 'Nostalgic', keywords: 'nostalgic, vintage, warm memories, faded, sentimental' },
  { id: 'futuristic', label: 'Futuristic', keywords: 'futuristic, sleek, advanced, high-tech, neon-lit' },
  { id: 'dark', label: 'Dark', keywords: 'dark, ominous, foreboding, shadowy, threatening' },
  { id: 'inspiring', label: 'Inspiring', keywords: 'inspiring, uplifting, motivational, hopeful, luminous' },
];
```

### 9.7 — Negative Prompt Modules
```typescript
const NEGATIVE_PROMPT_MODULES = {
  general_quality: [
    'blurry', 'noise', 'grain', 'pixelated', 'low resolution', 'jpeg artifacts',
    'compression artifacts', 'overexposed', 'underexposed', 'out of focus'
  ],
  anatomy: [
    'extra fingers', 'extra limbs', 'deformed hands', 'deformed face',
    'mutated', 'disfigured', 'bad anatomy', 'wrong proportions',
    'extra arms', 'extra legs', 'fused fingers', 'too many fingers'
  ],
  unwanted_elements: [
    'watermark', 'signature', 'text', 'logo', 'border', 'frame',
    'username', 'copyright', 'url', 'website'
  ],
  style_issues: [
    'oversaturated', 'ugly', 'amateur', 'poorly drawn', 'bad art',
    'cartoonish (when photorealistic)', 'plastic looking', 'uncanny valley'
  ],
  photography_artifacts: [
    'lens flare', 'chromatic aberration', 'vignette', 'barrel distortion',
    'motion blur (when unwanted)', 'double exposure'
  ],
};
```

### 9.8 — Aspect Ratios
```typescript
const ASPECT_RATIOS = [
  { id: '9:16', label: '9:16 (Vertical)', description: 'TikTok, YouTube Shorts, Reels', icon: '📱' },
  { id: '16:9', label: '16:9 (Landscape)', description: 'YouTube, TV, Cinema', icon: '🖥️' },
  { id: '1:1', label: '1:1 (Square)', description: 'Instagram, thumbnails', icon: '⬜' },
  { id: '4:3', label: '4:3 (Classic)', description: 'Classic TV, presentations', icon: '📺' },
  { id: '3:4', label: '3:4 (Portrait)', description: 'Portrait photography', icon: '🖼️' },
  { id: '21:9', label: '21:9 (Ultra-Wide)', description: 'Cinematic widescreen', icon: '🎬' },
  { id: '4:5', label: '4:5 (Instagram)', description: 'Instagram portrait post', icon: '📸' },
];
```

### 9.9 — Color Grading Presets
```typescript
const COLOR_GRADES = [
  { id: 'teal_orange', label: 'Teal & Orange', description: 'Hollywood blockbuster standard' },
  { id: 'bleach_bypass', label: 'Bleach Bypass', description: 'Desaturated, high contrast' },
  { id: 'warm_vintage', label: 'Warm Vintage', description: 'Golden, faded, retro' },
  { id: 'cold_blue', label: 'Cold Blue', description: 'Steel blue, clinical, sci-fi' },
  { id: 'neon_pop', label: 'Neon Pop', description: 'Vibrant, saturated, electric' },
  { id: 'pastel_dream', label: 'Pastel Dream', description: 'Soft, muted, ethereal' },
  { id: 'monochrome', label: 'Monochrome', description: 'Black and white, high contrast' },
  { id: 'sepia', label: 'Sepia', description: 'Warm brown tones, old-fashioned' },
  { id: 'cross_processed', label: 'Cross Processed', description: 'Unusual color shifts, experimental' },
  { id: 'muted_earth', label: 'Muted Earth Tones', description: 'Desaturated greens and browns' },
];
```

### 9.10 — Lens Library
```typescript
const LENS_PRESETS = [
  // Wide
  { id: '8mm', focalLength: 8, type: 'Fisheye', look: 'Extreme distortion, immersive, VR-like' },
  { id: '14mm', focalLength: 14, type: 'Ultra Wide', look: 'Vast landscapes, epic scale, slight distortion' },
  { id: '24mm', focalLength: 24, type: 'Wide', look: 'Environmental portraits, establishing shots' },
  { id: '28mm', focalLength: 28, type: 'Wide', look: 'Street photography, documentary feel' },
  
  // Standard
  { id: '35mm', focalLength: 35, type: 'Standard Wide', look: 'Cinema standard, natural perspective, versatile' },
  { id: '50mm', focalLength: 50, type: 'Normal', look: 'Human eye equivalent, neutral, portraiture' },
  
  // Telephoto
  { id: '85mm', focalLength: 85, type: 'Short Telephoto', look: 'Portrait king, beautiful bokeh, compression' },
  { id: '135mm', focalLength: 135, type: 'Telephoto', look: 'Strong compression, isolated subjects, dreamy' },
  { id: '200mm', focalLength: 200, type: 'Long Telephoto', look: 'Extreme compression, sports, wildlife, voyeuristic' },
  
  // Special
  { id: 'anamorphic', focalLength: 40, type: 'Anamorphic', look: 'Oval bokeh, horizontal flares, cinematic widescreen' },
  { id: 'tilt_shift', focalLength: 45, type: 'Tilt-Shift', look: 'Miniature effect, selective focus plane' },
  { id: 'macro', focalLength: 100, type: 'Macro', look: 'Extreme close-up, tiny details made huge' },
];
```

---

## 10. State Management

### Zustand Store Architecture

```typescript
// 8 focused stores instead of 1 monolithic store

// useProjectStore — Project CRUD + active project
// useCharacterStore — Character CRUD + active character
// usePromptStore — Generated prompts + prompt history
// useScriptStore — Generated scripts
// usePresetStore — All presets, categories, modifiers (built-in + custom)
// useSettingsStore — API config, UI settings
// useAIStore — AI chat state, streaming, message history
// useUIStore — Sidebar state, active modals, active page, active scene index
```

### Data Flow
```
User Action → Zustand Store → Component Re-render
                    ↓
              IndexedDB (persistent)
                    ↓
              AI API Call (when generating)
                    ↓
              Zustand Store Update → Component Re-render
```

---

## 11. Routing & Navigation

```typescript
const routes = [
  { path: '/', element: <DashboardPage /> },
  { path: '/ideas', element: <IdeaGeneratorPage /> },
  { path: '/characters', element: <CharacterStudioPage /> },
  { path: '/project/:projectId', element: <ProjectPage /> },
  { path: '/project/:projectId/storyboard', element: <StoryboardPage /> },
  { path: '/project/:projectId/images', element: <ImagePromptStudioPage /> },
  { path: '/project/:projectId/scripts', element: <ScriptWriterPage /> },
  { path: '/project/:projectId/video', element: <VideoPromptStudioPage /> },
  { path: '/project/:projectId/cinema', element: <CinemaStudioPage /> },
  { path: '/project/:projectId/export', element: <ExportPage /> },
  { path: '/library', element: <PromptLibraryPage /> },
  { path: '/settings', element: <SettingsPage /> },
];
```

### Sidebar Navigation
```
⚡ Dashboard
💡 Idea Generator
👤 Character Studio
─── Active Project ───
🎬 Storyboard
🖼️ Image Prompts
📝 Script Writer
🎥 Video Prompts
🎯 Cinema Studio
📤 Export
─── Tools ───
📚 Prompt Library
⚙ Settings
```

---

## 12. Styling & Design System

### Design Tokens (CSS Variables)
```css
:root {
  /* Colors — Dark theme default (Higgsfield-inspired dark UI) */
  --bg-primary: #0a0a0f;
  --bg-secondary: #12121a;
  --bg-tertiary: #1a1a28;
  --bg-card: #16161f;
  --bg-hover: #1e1e2e;
  --bg-active: #252538;
  
  --text-primary: #e8e8f0;
  --text-secondary: #9898b0;
  --text-muted: #5a5a72;
  
  --accent-primary: #7c5cfc;    /* Purple — main accent */
  --accent-secondary: #5c8cfc;  /* Blue — secondary */
  --accent-success: #4cdc8c;    /* Green */
  --accent-warning: #fcb85c;    /* Amber */
  --accent-danger: #fc5c6c;     /* Red */
  --accent-glow: rgba(124, 92, 252, 0.15); /* Glow effect */
  
  /* Borders */
  --border-subtle: rgba(255, 255, 255, 0.06);
  --border-default: rgba(255, 255, 255, 0.1);
  --border-hover: rgba(255, 255, 255, 0.15);
  --border-accent: rgba(124, 92, 252, 0.4);
  
  /* Spacing */
  --space-xs: 4px;
  --space-sm: 8px;
  --space-md: 16px;
  --space-lg: 24px;
  --space-xl: 32px;
  --space-2xl: 48px;
  
  /* Typography */
  --font-sans: 'Inter', -apple-system, sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
  --text-xs: 0.75rem;
  --text-sm: 0.875rem;
  --text-base: 1rem;
  --text-lg: 1.125rem;
  --text-xl: 1.25rem;
  --text-2xl: 1.5rem;
  --text-3xl: 2rem;
  
  /* Radius */
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --radius-xl: 24px;
  --radius-full: 9999px;
  
  /* Shadows */
  --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.3);
  --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.4);
  --shadow-lg: 0 8px 32px rgba(0, 0, 0, 0.5);
  --shadow-glow: 0 0 20px var(--accent-glow);
  
  /* Transitions */
  --ease-default: cubic-bezier(0.4, 0, 0.2, 1);
  --duration-fast: 150ms;
  --duration-normal: 250ms;
  --duration-slow: 400ms;
  
  /* Layout */
  --sidebar-width: 260px;
  --sidebar-collapsed: 64px;
  --header-height: 56px;
  --chat-panel-width: 400px;
}
```

### Key UI Patterns
1. **Glassmorphism cards** with subtle blur and semi-transparent backgrounds
2. **Glowing accent borders** on active/selected elements
3. **Smooth page transitions** using Framer Motion
4. **Chip/tag-based selection** for categories, modifiers, presets (like Higgsfield's prompt builder)
5. **Slide-out panels** for AI chat and scene editors
6. **Timeline-based storyboard** with horizontal scroll
7. **Live preview** of assembled prompts updating in real-time
8. **One-click copy** buttons on every generated prompt
9. **Toast notifications** for copy confirmations, AI completions, errors
10. **Keyboard shortcuts** (Ctrl+K for command palette, Ctrl+Enter to generate, etc.)

---

## 13. Implementation Phases

### Phase 1 — Foundation (Week 1)
> Core infrastructure + settings + basic AI integration

- [ ] Initialize Vite + React + TypeScript project
- [ ] Set up folder structure
- [ ] Install dependencies (Zustand, Dexie, React Router, Framer Motion, Lucide, Sonner)
- [ ] Build design system (CSS variables, typography, colors)
- [ ] Build layout components (AppShell, Sidebar, Header)
- [ ] Build common components (Button, Input, TextArea, Select, Modal, Card, Chip, Badge, Toggle, CopyButton)
- [ ] Set up Zustand stores (settings, UI)
- [ ] Build Settings page (API configuration with connection test)
- [ ] Build AI client (`api/client.ts`) with streaming support
- [ ] Build Dashboard page (empty state + project grid placeholder)
- [ ] Set up React Router with all routes
- [ ] Set up IndexedDB with Dexie.js (database schema + seeds)

### Phase 2 — Characters & Ideas (Week 2)
> Character studio + Idea generator

- [ ] Build Character store + Character types
- [ ] Build CharacterEditor component
- [ ] Build CharacterGallery component
- [ ] Build CharacterCard component
- [ ] Build Character Studio page
- [ ] Build character description AI generator (system prompt)
- [ ] Build Idea Generator store
- [ ] Build CategorySelector with all built-in categories
- [ ] Build ThemePicker, ToneDial, PlatformSelector
- [ ] Build Idea Generator page with full UI
- [ ] Build idea generation AI pipeline (system prompt)
- [ ] Build idea history + variation generation
- [ ] Seed all built-in categories, themes, moods

### Phase 3 — Storyboard & Scene System (Week 3)
> Scene breakdown + storyboard timeline

- [ ] Build Scene types + Scene store
- [ ] Build StoryboardTimeline component
- [ ] Build SceneCard component
- [ ] Build SceneEditor component
- [ ] Build StoryArcIndicator
- [ ] Build SceneReorderPanel with drag-and-drop
- [ ] Build Storyboard page
- [ ] Build storyboard AI generator (auto-mode: idea → 6 scenes)
- [ ] Build scene continuity checker
- [ ] Build Project store (connect projects → characters → scenes)
- [ ] Build NewProjectWizard
- [ ] Build ProjectPage (project workspace)

### Phase 4 — Image Prompt Studio (Week 4)
> The core prompt builder with all presets and modifiers

- [ ] Build Preset store + seed all preset data
- [ ] Build CameraPresetPicker
- [ ] Build LightingPresetPicker
- [ ] Build StylePresetPicker
- [ ] Build MotionPresetPicker
- [ ] Build MoodSelector
- [ ] Build ModifierPicker (with custom modifier support)
- [ ] Build NegativePromptPanel
- [ ] Build AspectRatioPicker
- [ ] Build PromptBuilder (main assembly UI)
- [ ] Build PromptPreview (live preview)
- [ ] Build prompt assembly algorithm (`promptAssembler.ts`)
- [ ] Build Image Prompt Studio page
- [ ] Build image prompt AI generator (system prompt)
- [ ] Build prompt enhancement AI pipeline
- [ ] Build batch generation (all 6 scenes)
- [ ] Build CopyButton with toast confirmation

### Phase 5 — Script Writer + Video Prompts (Week 5)
> Script generation + video prompt generation

- [ ] Build Script types + Script store
- [ ] Build SceneScript component
- [ ] Build NarrationTimer (word count → duration)
- [ ] Build ScriptTimeline
- [ ] Build ScriptEditor
- [ ] Build Script Writer page
- [ ] Build script AI generator (system prompt, ≤25 words enforcement)
- [ ] Build narration style selector
- [ ] Build SFX/music mood suggestion system
- [ ] Build Video Prompt types
- [ ] Build multi-platform video prompt generator (Veo, Runway, Kling)
- [ ] Build MotionBreakdown component
- [ ] Build CameraMotionBuilder
- [ ] Build Video Prompt Studio page
- [ ] Build batch video prompt generation

### Phase 6 — Cinema Studio + AI Copilot (Week 6)
> Advanced cinema controls + persistent AI chat

- [ ] Build CinemaControls component
- [ ] Build LensSelector with lens library
- [ ] Build focal length slider
- [ ] Build ShotTypeSelector
- [ ] Build Cinema Studio page
- [ ] Build CinemaPresetLibrary (save/load camera setups)
- [ ] Build AIChatPanel (slide-out sidebar)
- [ ] Build StreamingText component
- [ ] Build context-aware AI chat (knows current project/scene)
- [ ] Build TokenCounter
- [ ] Build quick action buttons ("Make it more dramatic", etc.)
- [ ] Build conversation history (per-project)

### Phase 7 — Export + Library + Polish (Week 7)
> Export dashboard, prompt library, and UX polish

- [ ] Build ExportDashboard page
- [ ] Build WorkflowChecklist component
- [ ] Build PromptCopyCard (per-scene export card)
- [ ] Build BulkExport (all prompts as MD/JSON/TXT)
- [ ] Build PromptLibrary page (search, filter, tag, favorite)
- [ ] Build CommandPalette (Ctrl+K)
- [ ] Build keyboard shortcuts system
- [ ] Build custom category manager
- [ ] Build custom modifier manager
- [ ] Build data import/export (full app backup)
- [ ] Add page transitions (Framer Motion)
- [ ] Add micro-animations throughout
- [ ] Dark/light theme toggle
- [ ] Responsive design pass
- [ ] Performance optimization pass
- [ ] Error handling + loading states everywhere

---

## 14. Component Tree

```
App
├── AppShell
│   ├── Sidebar
│   │   ├── Logo
│   │   ├── NavItem (Dashboard)
│   │   ├── NavItem (Ideas)
│   │   ├── NavItem (Characters)
│   │   ├── ProjectNavSection
│   │   │   ├── NavItem (Storyboard)
│   │   │   ├── NavItem (Images)
│   │   │   ├── NavItem (Scripts)
│   │   │   ├── NavItem (Video)
│   │   │   ├── NavItem (Cinema)
│   │   │   └── NavItem (Export)
│   │   ├── NavItem (Library)
│   │   └── NavItem (Settings)
│   │
│   ├── Header
│   │   ├── ProjectSelector
│   │   ├── Breadcrumbs
│   │   └── AICopilotToggle
│   │
│   ├── MainContent (React Router Outlet)
│   │   └── [Active Page]
│   │
│   ├── AIChatPanel (slide-out)
│   │   ├── ChatHeader
│   │   ├── MessageList
│   │   │   └── AIResponseCard[]
│   │   ├── QuickActions
│   │   ├── ChatInput
│   │   └── TokenCounter
│   │
│   ├── CommandPalette (Ctrl+K overlay)
│   └── StatusBar
│
└── Toaster (Sonner)
```

---

## Summary

This plan creates a **Higgsfield-grade creative control room** that runs locally in your browser. Key differentiators:

| Higgsfield Feature | Our Equivalent |
|---|---|
| Supercomputer Agent | AI Copilot Chat (any API) |
| Soul ID | Character Studio with persistent descriptions |
| Cinema Studio 3.5 | Cinema Studio with lens/camera/lighting controls |
| Smart Prompt Generator | Image Prompt Studio with modular layers |
| Popcorn Storyboard | Storyboard with auto/manual modes |
| Marketing Studio | Export Dashboard with platform-optimized prompts |
| 80+ Apps Library | Built-in presets + custom modifiers system |
| Multi-Model Routing | Multi-platform prompt generation (Veo, Runway, Kling) |
| AI Creative Copilot | Context-aware AI chat with streaming |

**Total estimated components: ~80+**
**Total estimated pages: 11**
**Total built-in presets: 150+**
**Estimated development time: 7 weeks (solo dev)**
