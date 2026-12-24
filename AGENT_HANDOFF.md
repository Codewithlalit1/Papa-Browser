# Papa Browser maintenance guide

Read this first when returning to Papa Browser. The application is a Windows x64 Electron browser with a React shell, Chromium tabs, a local AI assistant and a separate license service. A repair can involve several processes. Identify which one failed before changing code.

**Snapshot, 24 December 2026.** Reviewed against commit `ec058c9` and the local working tree. The version in the root manifest is 0.1.0. A version string alone cannot identify which functionality an installer contains. Record the Git revision, installer hash, configured license origin and actual failing Windows build when investigating a release.

## Resume a session

1. Read [AGENTS.md](AGENTS.md) for development rules. Check [PROGRESS.md](PROGRESS.md) for verified work and outstanding tests. Read [SPECIFICATION.md](SPECIFICATION.md), [ARCHITECTURE.md](ARCHITECTURE.md) and [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for intended behavior. [README.md](README.md) has operator instructions. [FEATURE_COMPARISON.md](FEATURE_COMPARISON.md) records the reference and attribution.
2. From the repository root run the commands below. Review changes since the snapshot, including uncommitted work. Preserve unrelated edits. Use current code and tests to establish what ships. When requirements and runtime behavior differ, document the gap.
3. Reproduce with the smallest safe profile and data set. Record the exact entry point, expected and observed result, whether the app was installed or started from source, and the first failing boundary. Keep credentials, personal URLs, license keys, audio, screenshots and conversations out of reports.
4. Fix the owning layer, add a regression test for the failure, then verify through the same entry point. Update the progress log and this guide if the flow changed. Follow the repository's commit and push instructions. Report any checks that could not run.

```powershell
git status --short --branch
git log -8 --oneline
git diff --stat
git diff --cached --stat
git log --oneline ec058c9..HEAD
node --version
npm.cmd --version
```

### What was actually deployed

- The local dashboard and license service worked with a manually configured Neon PostgreSQL database. The initial schema migration ran. Neon CLI sign-in timed out during the original setup. The local CLI link alone proves neither account access nor the selected database.
- At review time the root manifests, .gitignore, licensing/.env.example and licensing/server/migrate.ts had pending Neon edits, and neon.ts was untracked. Check the checkout before relying on that migration's optional direct URL. A fresh clone may differ. The service reads its own `licensing/.env` or process environment. A root Neon env pull alone does not configure it.
- The preferred future design is a local admin dashboard plus public Cloudflare Worker for activation and verification against the same Neon database. **No Worker or confirmed public licensing URL was present at review.** The current Express process serves both admin and desktop routes. There is no API-only flag. Publishing this process also publishes the login page and admin endpoints. Keep the dashboard loopback-only for the proposed design.
- Before distributing a licensed build, verify the public contract below, including denial after revocation. A different license origin can require reactivation and device reset. Treat the installer hash in PROGRESS as historical. Confirm the actual artifact was built from the intended revision and URL.

## Runtime map

```mermaid
flowchart TD
  Launcher[Windows launcher] --> Main[Electron main]
  Main --> Gate[License gate]
  Gate -->|HTTPS in packaged app| API[Licensing API]
  Gate -->|locked| Activation[Isolated activation window]
  Gate -->|allowed| Browser[BrowserWindow and trusted React shell]
  Browser <-->|window.papa via preload and IPC| Main
  Main --> Tabs[Chromium WebContentsView per loaded tab]
  Tabs --> Websites[External websites and site storage]
  Main --> Local[(Local SQLite and Windows safeStorage)]
  Main --> Providers[OpenAI or Gemini]
  Admin[Local React admin dashboard] --> Express[Express admin routes]
  API --> DB[(PostgreSQL on Neon)]
  Express --> DB
```

The API and admin boxes represent routes in one server today. Each desktop uses its own provider keys and calls the provider directly. The licensing server has no AI proxy. Website login, admin login, license activation and provider authentication are four independent identities. Signing in to ChatGPT in a tab does not configure the OpenAI adapter.

### Build and startup

| Entry | Responsibility |
|---|---|
| Root package.json and lockfile | Desktop scripts and versions. Node 24, Electron Forge, TypeScript, Vite, React and Tailwind. Use the Electron runtime for native desktop checks. |
| tsconfig.main.json, tsconfig.renderer.json, vite.config.ts | Main and preload compilation, renderer type checks and bundling. Root build runs TypeScript, scripts/license-config.cjs, then Vite. Edit sources, never generated dist files. |
| src/main/index.ts | Composition root. Registers the app scheme, handles Squirrel startup and single-instance ownership, waits for Electron readiness, then calls startLicensed with openWindow. |
| src/main/license-gate.ts | Owns verification, timers, activation and shutdown. Normal browser services open only after access is granted. |
| src/main/window-options.ts and shell-protocol.ts | Sandboxed shell at `papa://app/` in partition `papa-shell`. Check asset allowlisting and content security policy when a new asset fails to load. |
| src/renderer/main.tsx and App.tsx | Mount React, coordinate address bar, panels, tabs, shortcuts and page geometry. styles.css controls shared presentation. |
| licensing/package.json and lockfile | Separate npm project. TypeScript emits dist/server and Vite builds the administrator UI into dist/public under licensing. Express serves both on the same origin. |

Inside openWindow, main opens SQLite, constructs stores and adapters, marks unfinished replies interrupted, creates the shell and website sessions, attaches page, AI and shortcut handlers, registers IPC, loads the shell, then shows the active page. Check this order when moving initialization. A failure before the shell loads can appear as an activation or startup error.

### Crossing the desktop trust boundary

Only the trusted React shell receives `window.papa`. Follow one existing method end to end when adding an action.

1. Define types in src/shared/shell-api.ts and the relevant shared domain file. src/renderer/window.d.ts supplies the browser-side declaration.
2. Expose the narrow method in src/preload/index.ts. Return an unsubscribe function for events. Keep Electron and arbitrary channel names out of React.
3. Register and validate in src/main/shell-ipc.ts or bookmark-ipc.ts. Verify the sender, main frame and exact shell URL, then validate argument counts, types, bounds and ownership. TypeScript alone cannot validate runtime input.
4. Implement the operation in its main service and wire dependencies in index.ts. Send snapshots or typed events back to the shell. Clean up subscriptions on unmount and guard callbacks after destruction or cancellation.

Websites run separately with their own session and no shell bridge. Keep web security, sandboxing, context isolation, certificate validation and disabled Node integration. The activation window has its own partition and src/preload/activation.ts with a scoped submit channel. Never grant a website or activation renderer access to the full shell API.

## Trace a browser feature

Paths below are relative to src/main unless a renderer or shared file is named.

| Symptom or change | Follow this path |
|---|---|
| Search, typed address or reload | renderer/NavigationControls.tsx and useBrowserTabs.ts → preload → shell-ipc.ts → address.ts for URL/search normalization → tab-pages.ts for actual navigation. Test empty input, unsupported schemes, redirects and failed loads. |
| Tabs out of order, wrong selection, popup or restore | renderer/TabStrip.tsx → browser-tabs.ts owns state and active ID → index.ts snapshot callback saves via tab-session.ts, calls showActive and emits papa:tabs-changed. tab-pages.ts owns live views, navigation callbacks and disposal. Restored pages load lazily. |
| Website covers panel, blank view or incorrect size | renderer/usePageBounds.ts measures the available area. page-surface.ts attaches and sizes native views. Check bounds, active ID and error state. CSS stacking alone cannot position a native WebContentsView. |
| Login lost or Meet media denied | browsing-profile.ts selects the persistent session. site-permissions.ts checks the active secure site, frame, requested device and navigation lifecycle. Check Windows permissions and which Google account is signed in. A previous Meet join succeeded after sign-in. |
| History, bookmarks or downloads | browser-history.ts observes page changes. bookmarks.ts and bookmark-ipc.ts handle saved links. download-dialog.ts gates the target, downloads.ts tracks active items, download-store.ts persists metadata. Match each to its renderer panel. Test cancellation and restart separately. |
| Theme, opacity, reply text size, taskbar | shared/appearance.ts defines valid settings. appearance-settings.ts loads, migrates, validates and applies them. Check renderer/AppearanceSettings.tsx, App.tsx, AssistantSidebar.tsx and CSS. Native opacity affects the window. |

### Shortcuts and window behavior

Start at src/shared/shortcuts.ts for defaults, action IDs and labels. src/main/browser-shortcuts.ts normalizes keys, checks conflicts, migrates old page-key defaults and listens on both shell and site contents. Main handles some actions directly. Others reach renderer/useShortcuts.ts, App.tsx or the mounted assistant components. Test focus in the address bar, a website, the assistant and another app. Saved bindings can override defaults.

| Default | Where to investigate |
|---|---|
| Ctrl+Shift+Y, Ctrl+Shift+L | Assistant panel and listener source/consent flow. Opening a closed panel may require selecting a conversation and pressing the shortcut again. |
| Ctrl+Shift+U, Ctrl+Enter | Window picker and clipboard, then screenshot submission flow below. ExternalQuestion.tsx and shell-ipc.ts also manage opt-in global Ctrl+Enter. |
| Ctrl+Shift+K/J, Alt+K/J | Increase/decrease opacity and scroll website up/down. Former PageUp/PageDown defaults are migration inputs. |
| Ctrl+Alt+Up/Down, Ctrl+Shift+Up/Down | Reply font size and response scrolling respectively. |
| Ctrl+backslash, Ctrl+M | Windows visibility toggle in window-shortcuts.ts and click-through in click-through.ts. These have separate registration lifetimes. Check for OS conflicts, focus, minimized state and cleanup on close. |

Check global shortcut registration failures before changing key parsing. When changing an action update defaults, migration, conflict handling, settings labels, dispatch and tests together. Windows window behavior and capture results require real desktop verification.

## AI and media

**Text.** renderer/AssistantSidebar.tsx owns conversation selection and updates. AssistantComposer.tsx submits via preload. main/assistant-service.ts guards active runs by conversation, reads the selected provider's key, builds history and streams through provider-adapter.ts, openai.ts or gemini.ts. provider-http.ts handles HTTP errors and streaming event parsing. The service persists messages via conversations.ts and emits `papa:assistant-event`. Look at request IDs and AbortController state when a late reply overwrites a newer request. Check failed, cancelled, interrupted and completed states separately.

**Provider failures.** Model constants and endpoint paths live in the adapters. Check the selected conversation provider, key presence, model availability, API response status and parser before changing prompts. Model names in source describe the configured request, not proof of live access. Tests use fixtures. Never log headers, bodies, provider keys or customer content.

**Screenshots.** The active-tab capture button uses page-capture.ts. window-capture.ts enumerates external windows and presents a native chooser. Ctrl+Shift+U copies the selected window and can set a conversation preview. Ctrl+Enter sends an existing preview or opens a chooser that also offers the current tab. Choosing a source in that flow can submit immediately. Trace the capture ID through shell-ipc.ts and the composer. Check cancellation, discard, changed tabs and conversation ownership. Coding guidance is assembled in assistant-service.ts. Clipboard data can outlive the in-memory preview.

**Manual audio.** renderer/useMicrophone.ts and prepareRecording.ts handle recording and preparation. main/assistant-microphone.ts controls permission leases. shared/wav.ts and main/transcription.ts handle encoding and provider transcription. The transcript enters the draft for review. Manual transcription and automatic replies have different submission paths.

**Automatic listener.** The current implementation is in renderer/useMeetListener.ts and meetAudio.ts. Some planning text describes a different lifecycle. Use the following sequence to reproduce current behavior.

1. Start off. Select an idle Gemini conversation. Toggle, choose a source and confirm. Available sources are Meet tab audio, Windows speakers, microphone or mixed speakers and microphone.
2. Check the display-media handler in main/index.ts and the permission lease for the selected source. Meet mode binds to the original tab. Closing or navigating that tab can stop capture. Speaker loopback can include other applications. Video tracks requested by Chromium are stopped immediately.
3. Web Audio feeds shared/speech-detector.ts. Speech segments become WAV input for transcription. The final transcript is submitted as a user message, then Gemini streams the reply. Input processing pauses while transcribing or replying. This is segment-based transcription. Live interim words remain pending.
4. A completed assistant event resumes listening. Check stop during startup, recording, transcription and reply. Abort tracks, close the audio context, cancel outstanding provider work and release subscriptions. Hidden documents, component cleanup, device loss or failure can stop the session. Restore saved text independently of capture. Keep consent and listening status visible.

## Data and recovery

| Location | Contents and maintenance rules |
|---|---|
| Electron `app.getPath('userData')` → browser.sqlite | Local node:sqlite database. settings, visits, bookmarks, downloads, provider_keys, conversations and messages. The runtime path is authoritative, especially under custom profiles. |
| settings-store.ts | Important keys include browser.tabs, browser.shortcuts and browser.appearance. TabSession stores ordered IDs, titles, committed URLs and active ID. It cannot restore unsaved webpage state. |
| Chromium `persist:papa-browser` | Cookies and website storage. A fresh profile behaves like a new browser. Do not clear a real profile as a first diagnostic step. |
| provider-keys.ts and license-store.ts | Provider ciphertext in SQLite and an encrypted activation.bin under userData. Windows safeStorage protects these. Chat text and history are local database records. Treat the entire profile as sensitive. |
| Neon PostgreSQL | Shared licenses and admin_sessions. Desktop profiles have no direct database credentials. Keep secrets in server environment variables. |

For local schema work inspect src/main/database.ts. Append a migration to the ordered versions array. Preserve older migrations. PRAGMA user_version tracks progress, newer schemas are rejected, and migration runs inside a transaction. WAL is enabled. Close the app and back up a consistent profile before migration tests. Exercise a fresh database and an upgrade from an older copy. Avoid opening a newer real profile with an older binary.

For server schema work inspect licensing/migrations/001.sql and licensing/server/migrate.ts. The runner explicitly reads 001.sql. Adding another SQL file requires updating the runner. Verify database identity and backups before production changes. Run integration tests against a disposable database. Preserve atomic device binding under concurrent requests.

## Licensing and access recovery

1. scripts/license-config.cjs writes dist/main/license-config.json at **build time**. PAPA_LICENSE_URL defaults to http://127.0.0.1:3100 for development. Packaged builds require an HTTPS origin without a path or trailing slash. PAPA_GRACE_SECONDS defaults to 300 and accepts integers from 0 to 3600.
2. src/main/license-store.ts persists a random installation credential before binding. The full key is used for activation. Later verification uses the saved ID and device credential. Binding represents a Windows installation profile. Losing the profile can require an admin reset.
3. src/main/license-client.ts posts to the following contract. Keep fields and error semantics compatible when moving hosts. licensing/server/licenses.ts implements the atomic conditional PostgreSQL update and hashes credentials.

| POST route | JSON fields | Required behavior |
|---|---|---|
| /api/license/activate | key, device | Bind an active unexpired license if free or already bound to this device. Simultaneous different devices must yield one winner. |
| /api/license/verify | id, device | Require the current binding. A reset must prevent silent rebinding. |

Both return HTTP 200 with id, serverTime and expiresAt (timestamp or null) on success. Invalid payloads return 400 and rejected licenses return 403. The client treats network failures, 429 and 5xx as temporary. Preserve the distinction between a denial and an unavailable service. A wrong route returning 404 can lock clients.

4. license-gate.ts verifies on startup, schedules 60-second checks and checks on resume. Offline allowance is measured from the last success and capped by expiry. Repeated failures must never renew it. Explicit denial locks access. Cleanup interrupts AI and transcription, cancels downloads, disposes views and destroys the shell. **Retry saved license** after reactivation can relaunch the process. Verify saved data survives.
5. licensing/server/index.ts reads DATABASE_URL, PUBLIC_ORIGIN, ADMIN_USERNAME, ADMIN_PASSWORD_HASH and optional PORT. app.ts validates configuration, protects admin writes with exact Origin and X-Papa-CSRF, rate-limits login and checks an HTTP-only session cookie against server-side session hashes. Use TRUST_PROXY_HOPS only with the matching trusted proxy topology. Keep the bcrypt hash intact, including dollar signs.
6. licensing/dashboard/main.tsx and LicenseList.tsx call /api/admin/login, /logout, /session and /licenses under the admin prefix. The license actions revoke, reactivate and reset-device use PATCH. Issue one key per installation and copy it at creation. Only its hash and prefix remain. Issue a replacement for a lost key. Reactivation preserves binding and expiry. Reset frees the binding for the next explicit activation.

## Run locally on Windows

Use PowerShell from the repository root. The two npm projects need separate installs on a fresh checkout. Inspect scripts in both manifests if commands change.

```powershell
npm.cmd ci
Set-Location licensing
npm.cmd ci
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
npm.cmd run build
```

Configure the private licensing/.env following README. For an empty local database run `npm.cmd run migrate` in licensing after checking the target. For an existing database verify the schema first. Run `npm.cmd start` there. Open http://127.0.0.1:3100 using exactly the configured origin. Issue a test license. In a second terminal at the repository root run `npm.cmd start` for normal Electron activation. A root start rebuilds the client. A licensing start runs compiled files, so rebuild after changing server or dashboard source.

### Diagnose before resetting anything

| Observation | First checks |
|---|---|
| EADDRINUSE on 3100 | Inspect the listener with Get-NetTCPConnection -LocalPort 3100. Check the dashboard title and anonymous GET /api/admin/session (expected 401). Reuse the existing service if healthy. Verify process identity before stopping anything. |
| Missing backend settings or bcryptjs | Check the working directory, licensing dependencies and exact .env filename. Verify presence and hash format without printing values. Restart the server after editing environment variables. |
| Dashboard loads but login fails | Inspect the request status. Check origin and CSRF on 403, credentials or cookie on 401, login rate limit on 429, database connectivity and tables on 503. A static page returning 200 alone does not exercise PostgreSQL. |
| Client cannot activate | Check build-time origin, reachability, TLS, server route and response shape. Inspect expiry, status and binding in the dashboard. After an idle period distinguish a timeout from an explicit denial. Never point a distributed build at loopback. |
| Browser exits or behaves like plain Node | Check ELECTRON_RUN_AS_NODE in the launching terminal. Clear it for the desktop process. Check main startup errors and missing compiled assets. |
| Old behavior after a fix | Identify the running executable, build revision, profile and existing single-instance owner. Rebuild the correct package. Check for saved shortcut overrides or a still-running server. |

## Verification and release

From root, run the checks relevant to the touched paths. The desktop Node tests import compiled output. Use npm test to build first. Smoke tests use temporary profiles and synthetic fixtures. They do not prove normal activation or live provider access.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
npm.cmd run smoke
node scripts/smoke-profile.cjs
```

- Browser regressions live under test/ with filenames matching their modules. For startup, also check shell-protocol, shell-ipc, window-options, tab-session and license-client. For AI, run assistant-service, provider, media and capture checks. Inspect src/main/smoke-test.ts and assistant-smoke.ts for fixture scope. The Windows CI workflow does not establish live licensing or AI connectivity.
- For service changes, build both projects, stop the local test listener on 3100 and use a fresh development terminal with the default desktop license origin. In licensing set DATABASE_URL and TEST_DATABASE_URL to the same **disposable** database. Check DATABASE_URL_UNPOOLED also points there if present, including values loaded from .env. Use a separate test checkout or isolated environment if production settings exist. Run the following from licensing.

```powershell
npm.cmd run build
npm.cmd run migrate
npm.cmd test
node test/desktop.mjs
```

- licensing/test/access.test.mjs covers authentication and device lifecycle. desktop.mjs starts its own local service and uses an isolated Windows Electron profile to activate and observe revocation. Allow a full polling interval. Test restart, expiry, offline deadline and retry after reactivation separately. Never use the live customer database as TEST_DATABASE_URL.
- Verify real Windows loopback and mixed input, native window selection, clipboard paste, authenticated websites and live provider calls with authorized accounts before claiming coverage. Check PROGRESS for open gaps. Test stop and resource release as carefully as successful output.
- For distribution, set PAPA_LICENSE_URL to the verified public API origin in the build terminal, then run `npm.cmd run make` from root. Check forge.config.cjs for the HTTPS gate, file allowlist, Electron fuses and Squirrel settings. The expected file is `out/make/squirrel.windows/x64/Papa Browser Setup.exe`. Record its SHA-256 with Get-FileHash. Prior builds were unsigned. Leave installers and private files out of Git.
- Packaged builds ignore the development smoke switch. Verify a real install on a separate Windows profile, activate, restart, test a provider and site, revoke from the dashboard, confirm lock, reactivate and retry. Test upgrade and uninstall on a disposable profile. Verify the admin surface stays private if deploying an API-only host.

## Prompt for the next agent

> Read AGENTS.md and AGENT_HANDOFF.md, then inspect the current Git state, progress log, requirements and relevant sources. My issue is [symptom]. It happens on [installed version or source revision] when I [steps]. I expected [result] and observed [result or redacted error]. Reproduce it, identify the failing layer, make a focused fix, test the original flow and related regressions, then record what changed, the verification results and any remaining gaps. Preserve existing profiles, credentials and unrelated work.
