# Bosonfield

**The free, open-source Higgsfield alternative for AI video pre-production — no GPU, no subscription.**

Bosonfield is a local-first web studio that directs your AI video workflow end-to-end: ideation, character consistency sheets (Soul ID), 6-scene storyboards, image prompt engineering, scripts, and vision-based video motion prompts. It does **not** render images or videos itself—it uses a single free LLM API key for planning, prompting, and vision analysis while letting you generate frames and clips in whatever free or paid tools you already use.

---

## How It Works

1. **Connect one LLM key** — Plug in a free API key (Gemini via Google AI Studio, OpenRouter, or local Ollama / any OpenAI-compatible endpoint) in Settings. Used only for prompt, script, and vision generation.
2. **Plan your video** — Generate an idea, build a 6-scene storyboard, and compile consistent image prompts.
3. **Generate frames manually** — Paste the prompts into your favorite free image tool (ChatGPT, Gemini, Flux, etc.).
4. **Drop the images back in** — Bosonfield inspects each frame with vision to write matching scene scripts and motion prompts tailored for Veo, Kling, and Runway.
5. **Repeat & export** — Work through all 6 scenes and export your complete pre-production package or `.dsp` project backup.

---

## Key Features

- **Soul ID Character Studio** — Reusable visual character profiles with `@alias` injection for consistent scenes.
- **6-Beat Storyboard** — Structured Hook → Setup → Rising Action → Climax → Resolution → Ending timeline with drag-and-drop reordering.
- **Image Prompt Studio** — Layered prompt builder with framing, lighting, style presets, negative prompts, and batch output.
- **Cinema Studio Controls** — Virtual focal length (8mm–200mm), aperture (`f/1.4`–`f/22`), and atmosphere knobs.
- **Multi-Platform Video Prompts** — Motion prompts tuned for Google Veo, Runway Gen-3, and Kling AI.
- **Context-Aware AI Chat Copilot** — Project-aware assistant for brainstorming, pacing, and edits.
- **Script Decompiler** — Turn rough ideas or scripts into structured visual concepts and storyboards.
- **Optional Local Kokoro TTS** — Voiceover playback via local Gradio Kokoro TTS with browser `SpeechSynthesis` fallback.
- **`.dsp` Project Import/Export** — Portable backups (supports both Bosonfield and legacy Director Studio `.dsp` files).
- **Local-First Storage** — Saved directly in your browser's IndexedDB (Dexie). No accounts, no backend servers, no telemetry.

---

## Screenshots

![Bosonfield Desktop Dashboard](screenshots/dashboard_desktop.png)

![Bosonfield Storyboard View](screenshots/storyboard_desktop.png)

<p align="center">
  <img src="screenshots/dashboard_mobile_portrait.png" alt="Bosonfield Mobile Dashboard" width="320" />
</p>

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, React Router 7
- **State & Storage:** Zustand 5, Dexie (IndexedDB)
- **UI & Motion:** Framer Motion, Lucide React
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

> **CORS note:** The Vite dev server includes a built-in `/api/proxy` middleware. In production builds, the browser calls provider APIs directly—Gemini's OpenAI-compatible endpoint and OpenRouter work out of the box, while local Ollama requires setting `OLLAMA_ORIGINS` to allow your origin.

### Scripts

- `npm run dev` — Start the Vite dev server
- `npm run build` — Type-check (`tsc -b`) and build for production into `dist/`
- `npm run lint` — Run Oxlint
- `npm run preview` — Preview the production build locally

---

*Not affiliated with or endorsed by Higgsfield AI.*

## License

This project is licensed under the [MIT License](./LICENSE).
