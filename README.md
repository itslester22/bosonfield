# 🎬 Director Studio — Higgsfield-Inspired AI Pre-Production Control Room

Director Studio is a local-first, API-powered creative control room that acts as your personal AI Director for video production. Inspired by Higgsfield.ai, it orchestrates the pre-production pipeline: ideation, character visual sheets management (Soul ID), popcorn storyboarding (6 connected scenes with narrative beats), image prompt compilation (layered engineering), script voiceover narration (strict 10-second duration limits), video motion prompting (Veo, Runway, Kling-optimized), and master project export.

## 🚀 Key Features

*   **Supercomputer AI Copilot Sidebar:** Persistent slide-out assistant aware of your project settings, cast lists, and storyboard timelines to help brainstorm scene settings or draft pacing cues.
*   **Soul ID Character Studio:** Design consistent visual profiles and mention aliases (e.g., `@skeleton`) that automatically inject into all scene prompt assemblies.
*   **Popcorn Storyboard (6 Scenes):** Horizontal visual timelines mapped to Hook, Setup, Rising Action, Climax, Resolution, and Ending beats.
*   **Modular Image Prompt Studio:** Interactive visual knobs for focal lengths, camera angles, lighting temperature, styles, negative filters, and batch generation.
*   **Cinema Studio Controls:** Virtual lens selector (8mm to 200mm), apertures dials (f/1.4 - f/22), and volumetric atmosphere triggers.
*   **Multi-Platform Video Prompting:** Auto-drafts customized motion prompts tailored for Google Veo 3.0, Runway Gen-3, and Kling AI in parallel.
*   **Local-First Architecture:** Persistent storage using IndexedDB (via Dexie.js). No external servers required. Supports full database backups import/export.

---

## 🛠️ Architecture & Tech Stack

*   **Framework:** React 19 + TypeScript + Vite 6
*   **State Management:** Zustand 5 (granular stores)
*   **Database:** IndexedDB (via Dexie.js)
*   **Routing:** React Router v7 (SPA HashRouter)
*   **Styling:** Custom CSS Variables + Reset + Animations
*   **Icons:** Lucide React
*   **Animations:** Framer Motion 12
*   **Markdown:** React Markdown (for Copilot responses)

---

## 🏁 Get Started

### 1. Prerequisites
Make sure you have Node.js (v18+) installed.

### 2. Install Dependencies
```bash
npm install
```

### 3. Run Development Server
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### 4. Build for Production
```bash
npm run build
```

---

## 🧪 Testing & Verification

To verify that the code compiles cleanly and builds without errors, run:
```bash
npm run build
```

### End-to-End browser-based testing (Playwright)
To execute browser E2E flows (available via Playwright MCF), check the `.playwright-mcp` directory instructions.

---

## 📂 Project Directory Structure

```text
src/
├── main.tsx             # Main entry point (loads design system)
├── App.tsx              # Router schema & startup syncs
├── api/                 # AI client (chat, streaming, structured pipelines)
│   ├── client.ts
│   └── prompts/         # Structured pipeline system prompts
├── components/          # Reusable layout and common components
│   ├── layout/          # AppShell, Collapsible Sidebar, Header, CommandPalette, StatusBar
│   ├── common/          # Button, Input, TextArea, Select, Card, Modal, Badge, Chip, CopyButton, LoadingSpinner
│   ├── ai/              # AI Chat sidebar
│   └── pages/           # Pages (Dashboard, Ideas, Characters, Storyboard, Prompts, scripts, Settings)
├── db/                  # IndexedDB Dexie tables & seeds
├── store/               # Granular Zustand stores
├── utils/               # Prompts assembler, markdown export helper
├── types/               # Type definitions
└── styles/              # Design tokens, reset, typography, animations
```
