# 📜 CHANGELOG.md — Version History & Iterations

All notable changes to the Bosonfield (formerly Director Studio) application are documented in this file.

---

## [2.0.0] - 2026-12-30

### Added
- **Unified 4-Step Scene Studio:** Consolidated scattered project screens into a single sequential studio (`Story & Cinema Rig` → `Image Prompt & Frame` → `Script & Voice` → `Video Motion`) with a filmstrip scene rail, completion dots, side-by-side frame dropzone (`Ctrl+V` paste / upload), Animatic playback modal, and split-screen responsive layout.
- **One-Prompt Story Builder & Prompt Deck:** Build custom scene counts (`2–12`) from a single prompt with dynamic story arcs, inline Visual Style & Cast toggles, live progress + Cancel, optional one-pass Image Prompt & Voiceover Script generation, shrinking warnings that preserve frames/videos on kept scenes, and a Ready-to-Copy Prompt Deck (`Copy All Prompts`, `Copy & Open Gemini`). Added matching scene-count selectors to New Project and Idea / Script Decompiler.
- **Cast Reference Copy & Stale-Prompt Detection:** Added a visible per-scene Cast bar across Steps 1, 2, and 4, 1-click **Copy Cast Reference Image** (PNG clipboard copy) and **Copy Frame** buttons, mandatory character identity prompt rules, and stale-prompt warning banners when cast, story, style, or Cinema Rig change.
- **3-Tab Voiceover Studio & Kokoro Launcher:** Redesigned Step 3 with optional **Voiceover Direction**, source pills, narration tweak bar, and three tabs (`AI Web Voice` with repeat-bot + OBS guide, `Browser Preview`, and `Local Kokoro TTS` with live status detection and 1-click Pinokio launcher via `/api/tts/kokoro`).
- **Video Clip Upload & Auto Last-Frame Handoff:** Added IndexedDB `sceneVideos` storage (Dexie v2), per-scene video upload, automatic sharpest non-fade final-frame extraction for seamless next-scene continuity, manual timeline frame picker modal, and video clip playback inside Animatic.
- **Multi-Model Video Motion Output:** Expanded Step 4 motion prompt cards to include **Google Veo 3**, **Kling 2.x**, **Wan 2.2 / LTX-2.5**, **Runway Gen-3**, and **Universal Prompt** with clearer generator guidance.
- **Sample Project & Onboarding:** Seeded a complete vertical sample project (**Neon Rain: The Last Courier**) with **Kael Vance (`@kael`)** so first-time users can explore immediately, plus a dismissible 3-step Quick Start banner and multimodal Copilot drawer.

### Fixed
- **Dev CORS Proxy Hardening:** Added preflight `OPTIONS` handling, error/abort guards, and `accept-encoding: identity` forwarding in `vite.config.ts` to prevent gzip corruption on proxied LLM responses.
- **Theme, Controls & Save Reliability:** Refined dark Cinema Editing Bay charcoal + amber theme and light theme, migrated modals to native `<dialog>`, added 350ms debounced IndexedDB saves with `beforeunload` flush, removed background polling calls, and fixed real token usage tracking.

### Changed
- **Repository Cleanup:** Removed obsolete pre-overhaul manual prompt starter folders (`character/`, `output/`, `prompts/`, `templates/`), `QUICK_START.md`, `TODO.md`, and legacy storyboard screenshots; refreshed `README.md` and desktop screenshots.

---

## [1.0.0] - 2026-07-05

### Added
- **Core Base Setup:** Scaffolded SPA routing structure, dark-mode design system, CSS reset, typography system, custom variables, and animations.
- **IndexedDB Layer:** Integrated Dexie.js schema mapping projects, scenes, cast profiles, settings, and chat histories with pre-seeded visual styles.
- **Zustand Store Architecture:** Engineered 6 stores managing API configurations, project entities, character castings, custom modifiers, UI states, and assistant conversations.
- **Soul ID Character Studio:** Base64 reference image uploads, custom modifier keywords snippet generator, and automated AI appearance profile extraction.
- **AI Idea Studio:** Concept wizards, emotional target scorings, trend configurations, and refinement chats.
- **Popcorn Storyboard (Phase 3):** Timeline panel with story arc markers, drag-and-drop scene ordering, reordering panels, and continuity assessment checkers.
- **Image Prompt Studio (Phase 4):** Layered modifiers prompt assemblers, camera framing selectors, lighting temperatures, style builders, and batch prompts generations.
- **Script Writer (Phase 5):** Text narrators, pacing speed counters, sound effect suggestions, background music mood tags, and VO dialogue compiled panels.
- **Video Prompt Studio (Phase 5):** Google Veo, Runway Gen-3, and Kling AI prompt outputs generators.
- **Cinema Studio (Phase 6):** Virtual focal length ranges, aperture f-stops sliders, sensor crops, and volumetric atmospheres.
- **AI Copilot Sidebar (Phase 6):** Context-aware streaming panels aware of cast aliases, project settings, and active scenes.
- **Exporters & Backup Controls (Phase 7):** Markdown downloads, JSON backup files import/export overlays, and factory resets.
- **Command Palette:** Keyboard-activated quick-nav shortcut overlay (`Ctrl + K`).

### Fixed
- Fixed TypeScript verbatim imports and compilation parameters.
- Replaced style key typos (`justifyStyle` to `justifyContent`, `paddingSpan` to `padding`).
- Resolved missing type declarations and React imports.
