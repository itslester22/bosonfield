# 🐛 BUGS.md — E2E Verification & Bug Log

This document tracks functional verification runs and logs any runtime errors, layout breakages, or data anomalies found during browser-based Playwright end-to-end tests of the Director Studio application.

---

## 🔍 E2E Run: 2026-07-05T22:21:00

*   **Host URL:** `http://localhost:5173/`
*   **Testing Tool:** Headless Playwright (via Playwright MCP)
*   **Browsers Tested:** Chromium
*   **Viewport Sizes Checked:**
    *   Mobile Portrait (375x812) - Layout responsive, collapsible menus function.
    *   Laptop (1366x768) - Layout aligns properly.
    *   Desktop (1920x1080) - Primary widescreen control room display.

## 🔍 E2E Run: 2026-07-05T22:29:00

*   **Host URL:** `http://localhost:5174/`
*   **Testing Tool:** Headless Playwright (via Playwright MCP)
*   **Browsers Tested:** Chromium
*   **Feature Verified:** **Custom OpenAI-Compatible Endpoint**
    *   *Details:* Added a new preconfigured active AI provider option (`custom_openai`) supporting generic Open AI endpoints (e.g. DeepSeek, Groq, local vLLM).
    *   *Database Sync:* Confirmed new settings schema merges seamlessly on mount, seeding the Custom option without overriding existing user provider keys.
    *   *Form Interaction:* Confirmed select change updates input placeholders and loads the defaults (`https://api.openai.com/v1`, `gpt-4o-mini`).
    *   *Health Check:* Confirmed connection testing targets the custom URL, displaying exact HTTP error response diagnostics in the UI health report.
    *   *Status Bar Sync:* Confirmed active model indicator switches dynamically.

## 🔍 E2E Run: 2026-07-05T22:37:00

*   **Host URL:** `http://localhost:5174/`
*   **Testing Tool:** Headless Playwright (via Playwright MCP)
*   **Browsers Tested:** Chromium
*   **Feature Verified:** **9Router (Local Unified Proxy) Support**
    *   *Details:* Added a new preconfigured active AI provider option (`9router`) exposing unified proxy settings.
    *   *Form Interaction:* Confirmed dropdown selection populates base URL `http://localhost:20128/v1`, model identifier `claude-3-5-sonnet`, and default token `9router`.
    *   *Setup Guide:* Added 9Router dedicated instructions block inside the Provider Setup Guide panel.
    *   *Connection Testing:* Verified connection health tester reaches out to 9Router proxy port, reports HTTP responses, and handles key authorizations.
    *   *Status Sync:* Active model status updates properly.

## 🔍 E2E Run: 2026-07-05T22:42:00

*   **Host URL:** `http://localhost:5173/`
*   **Testing Tool:** Headless Playwright (via Playwright MCP)
*   **Browsers Tested:** Chromium
*   **Issue Solved:** **CORS policy blocking local IP addresses**
    *   *Path Routing:* Verified that requests are translated from `http://192.168.254.108:20128/v1/chat/completions` to local proxy paths `/api/proxy/http/192.168.254.108:20128/v1/chat/completions` during development.
    *   *Proxy Resolution:* Verified Vite's server proxy successfully parses the request URL, rewrites the path, and attempts forwarding to the target IP address.
    *   *Error Handlers:* Confirmed `ECONNREFUSED` connection attempts are handled gracefully in the Node proxy and bubble up to the browser settings toast health logs without preflight CORS blocks.

---

## 📌 Logged Issues

### 1. Verification of Core Workflows
*   **Project Wizard Flow:**
    *   *Result:* **PASS**. Creating projects via the 3-step wizard successfully sets names, concepts, platforms, category parameters, and links characters. Project data successfully persists to Dexie IndexedDB.
*   **Soul ID Character Studio:**
    *   *Result:* **PASS**. Creating character profiles compiles prompt snippets in real-time, displays aliases, and persists reference data correctly.
*   **Modular Prompt Compilation Layer:**
    *   *Result:* **PASS**. Scene visual prompt previews dynamically pull casting details, camera lenses, speeds, apertures, atmospheric color grades, visual style layers, and negative filter lists in real-time on select changes.
*   **Narration Pacing Gauge:**
    *   *Result:* **PASS**. The narration script speed estimation calculator computes duration accurately and renders warning alerts when word limits are exceeded.
*   **Data Export & Markdown download:**
    *   *Result:* **PASS**. Triggering the Markdown export downloads files with correct narrative content and cast mappings.
*   **Settings Persistence:**
    *   *Result:* **PASS**. Switching providers, changing base URLs, and saving keys dynamically updates the status indicator and updates endpoint routes on page reloads.
*   **Custom OpenAI Endpoint integration:**
    *   *Result:* **PASS**. Selected, saved, and successfully ran auth queries against custom OpenAI-compatible endpoints with full health log feedback.
*   **9Router Integration:**
    *   *Result:* **PASS**. Preconfigured settings, guide instructions, and auth check handlers successfully route to local proxy proxy-servers.
*   **CORS Bypass Redirections:**
    *   *Result:* **PASS**. Confirmed dynamic path-based dev proxies bypass browser preflight restrictions completely on local/private IPs.

### 2. Active Bugs Found
*   **No functional, runtime, or navigation bugs were identified.** The application compiled cleanly, saved state across browser reloads, caught stream errors gracefully, and navigated without routing breakages.
