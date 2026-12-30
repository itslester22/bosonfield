# Bosonfield

**The free, open-source Higgsfield alternative for AI video pre-production — no GPU, no subscription.**

Bosonfield is a local-first web studio that directs your AI video workflow end-to-end: one-prompt story building, Soul ID character consistency sheets, Cinema Rig framing & lighting, image prompt engineering, scripts & voiceover, and video last-frame handoff. It does **not** render images or videos itself—it uses a single free LLM API key for planning, prompting, and vision analysis while letting you generate frames and clips in whatever free or paid tools you already use.

---

## How It Works

1. **Connect one LLM key** — Plug in a free API key (Gemini via Google AI Studio, OpenRouter, or local Ollama / any OpenAI-compatible endpoint) in **Settings**. Used only for story outlines, prompts, scripts, and optional vision analysis.
2. **Build your story in one prompt** — Open the **One-Prompt Story Builder**, pick **2–12 scenes**, choose duration & visual style, toggle your cast, and generate every scene outline plus copy-ready image prompts in one pass.
3. **Generate frames in your favorite tool** — Use the **Ready-to-Copy Prompt Deck** (or Step 2) to copy each prompt and your cast reference image straight into Gemini, ChatGPT, Flux, or Midjourney, then `Ctrl+V` the generated frame right back into Bosonfield.
4. **Add voiceover & video motion** — Draft tight narration scripts, use the **3-tab Voiceover Studio** (`AI Web Voice`, `Browser Preview`, or `Local Kokoro TTS`), and generate tailored motion prompts for Google Veo 3, Kling 2.x, Wan 2.2 / LTX-2.5, and Runway Gen-3.
5. **Chain clips with auto last-frame handoff** — Upload each generated video clip to preview it in **Animatic** and automatically pull its sharpest non-fade final frame as the starting frame for the next scene.
6. **Export & back up** — Export your complete pre-production package or portable `.dsp` project backup anytime.

---

## Screenshots

### Dashboard
![Bosonfield Dashboard](screenshots/dashboard_desktop.png)

### Unified Scene Studio (Image Prompt & Frame)
![Bosonfield Scene Studio](screenshots/scene_studio_desktop.png)

### One-Prompt Story Builder
![Bosonfield One-Prompt Story Builder](screenshots/story_builder_desktop.png)

### Video Motion & Last-Frame Handoff
![Bosonfield Video Motion](screenshots/video_motion_desktop.png)

---

## Key Features

- **One-Prompt Story Builder (2–12 Scenes)** — Write your concept once to autofill custom scene counts (`2–12`) with dynamic story arcs (`hook` → `ending`), inline visual style & cast toggles, live progress with Cancel, and a **Ready-to-Copy Prompt Deck** (`Copy All Prompts` and `Copy & Open Gemini`).
- **Unified 4-Step Scene Studio** — Filmstrip scene rail with completion dots and sequential tabs: `1 Story & Cinema Rig` → `2 Image Prompt & Frame` → `3 Script & Voice` → `4 Video Motion`.
- **Soul ID Character Studio** — Reusable character sheets with `@alias` injection, per-scene Cast bar, 1-click **Copy Cast Reference Image** (PNG clipboard copy), mandatory identity rules, and stale-prompt detection when cast or Cinema Rig changes.
- **Cinema Rig Controls** — Virtual shot types, camera angles & movement, lens focal length, aperture (`f-stop`), Kelvin color temperature, lighting setups, color grades, and atmosphere tags compiled directly into every AI prompt.
- **3-Tab Voiceover Studio** — Includes optional **Voiceover Direction**, source pills, narration tweak bar, **`AI Web Voice`** (Gemini / ChatGPT repeat-bot prompt + OBS recording guide), **`Browser Preview`** (`SpeechSynthesis`), and **`Local Kokoro TTS`** with live status detection and a 1-click Pinokio launcher.
- **Video Clip Upload & Auto Last-Frame Handoff** — Upload generated MP4/WebM clips per scene, automatically extract the sharpest non-fade final frame for the next scene (or scrub manually with the frame picker modal), and play back clips inside the **Animatic** viewer.
- **Multi-Model Video Motion Prompts** — Motion prompts tuned for **Google Veo 3**, **Kling 2.x**, **Wan 2.2 / LTX-2.5**, **Runway Gen-3**, plus a **Universal Prompt** fallback.
- **Multimodal AI Copilot & Script Decompiler** — Context-aware assistant drawer available across the workspace, plus a Creative Director & Script Decompiler supporting custom scene counts.
- **`.dsp` Project Backups & Local-First Storage** — Portable import/export backups (supports both Bosonfield and legacy Director Studio `.dsp` files). Everything stays in your browser's IndexedDB (Dexie)—no accounts, no backend servers, no telemetry.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, React Router 7
- **State & Storage:** Zustand 5, Dexie (IndexedDB)
- **UI & Feedback:** Lucide React, Sonner, Framer Motion
- **Linting:** Oxlint

---

## Getting Started

```bash
git clone https://github.com/itslester22/bosonfield.git
cd bosonfield
npm install
npm run dev
```

Open the local URL shown in your terminal, then go to **Settings** and add your API key (Gemini's free OpenAI-compatible endpoint, OpenRouter, or local Ollama).

> **CORS & Local Kokoro note:** The Vite dev server includes `/api/proxy` (CORS proxy with safe identity encoding) and `/api/tts/kokoro` (local Kokoro status check and Pinokio launcher). In static production builds, the browser calls provider APIs directly—Gemini's OpenAI-compatible endpoint and OpenRouter work out of the box, while local Ollama requires setting `OLLAMA_ORIGINS` to allow your origin.

### Scripts

- `npm run dev` — Start the Vite dev server
- `npm run build` — Type-check (`tsc -b`) and build for production into `dist/`
- `npm run lint` — Run Oxlint
- `npm run preview` — Preview the production build locally

---

*Not affiliated with or endorsed by Higgsfield AI.*

## License

This project is licensed under the [MIT License](./LICENSE).
