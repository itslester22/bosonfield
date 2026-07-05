# 🧠 DECISIONS.md — Architecture & Design Rationale

During the autonomous implementation of the local-first Director Studio AI Web Application, the following architectural, data-layer, styling, and framework decisions were made to achieve maximum stability, premium aesthetics, and complete autonomy.

---

### 1. Framework and SPA Setup
- **Decision:** React Router v7 HashRouter.
- **Rationale:** Since this is a local-first application designed to run inside any environment without requiring a dedicated node server backend (like standard Next.js routing might require when serving static files), using standard Single Page App client-side routing guarantees seamless workspace loads and eliminates 404 page-refresh issues on local dev hosts.

### 2. State Management & Persistent Synchronization
- **Decision:** Granular Zustand stores backed by Dexie.js (IndexedDB wrapper).
- **Rationale:**
  - Standard state managers like Redux or native React Context introduce high render overhead or boilerplate.
  - Zustand provides a lightweight pub/sub layout with precise selectors.
  - Every update action in our stores (e.g. `updateProject`, `updateScene`, `addCharacter`) automatically pushes updates asynchronously to Dexie IndexedDB and updates the React state block sequentially. This guarantees "local-first" durability: if the browser tab is closed, the project states are 100% saved.

### 3. Styling & Aesthetics
- **Decision:** Custom Pure CSS variables with absolute dark mode styling and premium neon glow gradients (`#7c5cfc` primary accent, `#4cdc8c` success, `#222224` dark secondary bg).
- **Rationale:**
  - TailwindCSS and utility toolkits can clutter React components and lead to layout drift.
  - Standard Vanilla CSS combined with custom variables (defined in `styles/variables.css`) allows full thematic control, responsive breakpoints, smooth CSS transitions, glassmorphic filters, and clean HTML readability.
  - Micro-animations (glows, spinner cycles, hover card translations) were implemented in `styles/animations.css` to deliver a premium Hollywood-grade executive feel.

### 4. API Client & Streaming Format
- **Decision:** Unified OpenAI request schema with markdown parse filters.
- **Rationale:**
  - Multi-provider configurations can lead to duplicate API connectors.
  - To support Google Gemini, OpenRouter, and local Ollama interfaces seamlessly, our `src/api/client.ts` models a standard OpenAI REST API endpoint format `/chat/completions`.
  - Gemini's OpenAI compatibility layer (`https://generativelanguage.googleapis.com/v1beta/openai`) fits this schema perfectly.
  - Structured pipeline endpoints (e.g. `generateStoryboard`) ask the LLM for JSON outputs wrapped inside markdown code fences. A robust regex parser extracts and cleans the JSON blocks dynamically, preventing JSON parsing crashes.

### 5. Storyboard & Narration Guidelines
- **Decision:** Strict 6-scene storyboards with word count and voice speed estimators.
- **Rationale:**
  - Higgsfield's vertical formats thrive on continuous narratives. A fixed 6-scene layout provides clean structural pacing (Hook -> Ending progression).
  - To prevent voice narration from lagging behind visual pacing, a standard voice-reading pacing formula was configured: `Word Count * 0.4 seconds`. If the narration length exceeds the scene length (10 seconds) or is > 25 words, visual warnings prompt the user to edit the script block.

### 6. Command Palette
- **Decision:** Universal keyboard listener (`Ctrl + K`).
- **Rationale:**
  - Prompts and scripting tasks require rapid keyboard shortcuts.
  - The universal command palette lets the user switch screens, trigger continuity tests, execute backups, or clear database tables without lifting their hands from the keyboard.
