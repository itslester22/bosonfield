# 📜 CHANGELOG.md — Version History & Iterations

All notable changes to the Bosonfield (formerly Director Studio) application are documented in this file.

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
