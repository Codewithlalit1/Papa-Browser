# Papa Browser

Papa Browser is a Windows desktop browser with a docked AI assistant. It uses Chromium for websites and a local React shell for tabs, navigation, browser tools and the assistant.

## Install on Windows

1. Run `Papa Browser Setup.exe` on Windows 11 x64.
2. Open **Papa Browser** from the Start menu. On a licensed build, connect to the internet and enter the key supplied by your administrator. Future launches verify the saved activation automatically.
3. Enter a URL or Google search in the address bar. Use the toolbar to open history, bookmarks, downloads, settings or the assistant.

The 0.1.0 installer is unsigned. A locally built installer is written to `out/make/squirrel.windows/x64/Papa Browser Setup.exe`. Windows Settings lists Papa Browser under **Apps → Installed apps** for uninstall.

## Use the assistant

1. Open **AI settings** in the toolbar and save an OpenAI or Gemini API key. Both keys can be configured independently and Windows protects them at rest.
2. Open **Assistant**, choose a provider and create a conversation. The selected provider receives messages from that conversation and streams the reply in the sidebar.
3. Use **Capture page** to preview the active tab's visible viewport. Use **Send** to submit the screenshot, with an optional prompt, or discard it.
4. For dictation, select **Record mic** and allow Windows microphone access when prompted. The recording control displays elapsed time. Stop the recording, then select **Transcribe** to send it to the conversation's provider. Edit the returned text in the composer before sending it as a chat message.

Screenshots and microphone recordings stay in memory before submission. The microphone recording limit is two minutes. Conversation transcripts are stored locally and can be deleted from the sidebar.

## Feature checklist

- [x] Single-device activation, periodic verification, bounded offline access and private license administration.

- [x] Google search, HTTP(S) navigation, back and forward, reload, stop and page-error recovery.
- [x] Multiple tabs, keyboard selection, drag reordering, close and reopen, and managed website popups.
- [x] Persistent Chromium website storage, cookie clearing, tab order and active-tab restoration.
- [x] Searchable history, saved and editable bookmarks, and downloads with progress, cancel and Explorer reveal.
- [x] Persistent AI conversations, provider selection, streaming replies, cancellation and text retry.
- [x] Active-tab screenshot preview and confirmation with OpenAI and Gemini.
- [x] Explicit microphone recording, WAV transcription with either provider, and editable transcript text.
- [x] Windows-backed storage for separately managed API keys.
- [x] Customizable app-focused shortcuts with conflict feedback and reset.
- [x] Windows x64 installer, Start menu entry, upgrade and uninstall.

### Default shortcuts

| Action | Shortcut |
| --- | --- |
| Focus address bar | Ctrl+L |
| New, close or reopen tab | Ctrl+T, Ctrl+W, Ctrl+Shift+T |
| Next or previous tab | Ctrl+Tab, Ctrl+Shift+Tab |
| Back or forward | Alt+←, Alt+→ |
| Reload | Ctrl+R |
| Toggle assistant | Ctrl+Shift+Y |
| Choose another window and copy its screenshot | Ctrl+Shift+U |
| Hide or restore the browser window on Windows | `Ctrl+\` |
| Toggle whether clicks go to the window underneath on Windows | Ctrl+M |
| Increase or decrease window opacity by 5 percentage points | Ctrl+Shift+K or Ctrl+Shift+J |
| Scroll the active website up or down by one page | Alt+K or Alt+J |
| Move the restored browser window | Ctrl+Arrow keys |
| Send the preview or choose a window to send with the current draft | Ctrl+Enter |
| Increase or decrease reply size from 12 to 28 px | Ctrl+Alt+Up or Ctrl+Alt+Down |
| Select listener input or stop listening in a Gemini conversation | Ctrl+Shift+L |
| Go to the previous or next AI response | Ctrl+[ or Ctrl+] |
| Scroll AI responses up or down | Ctrl+Shift+Up or Ctrl+Shift+Down |
| Open confirmation to delete the selected conversation | Ctrl+Shift+E |

Use **AI settings** to edit app-focused bindings or reset them. Assistant commands require an open sidebar and a selected conversation.

The earlier Page Up and Page Down combinations still work as secondary bindings when the corresponding action uses its default shortcut and the key combination is free.

The screenshot shortcut opens a window picker and copies the selected window as a PNG. An open assistant conversation can preview it before sending. **Capture page** in the assistant still captures the active tab.

With a conversation open, **Ctrl+Enter** sends the current preview. With no preview, choose another window or the current tab from the menu. Selecting a window immediately sends its screenshot and your draft to the conversation’s provider. Escape cancels the picker. For a coding question, the assistant requests an approach, complete code, examples, edge cases and complexity. Type a preferred language in the draft if needed.

### AI listener

For questions in another application, enable **Use Ctrl+Enter from other apps** in the conversation before switching windows. This reserves Ctrl+Enter across Windows while active. Closing the sidebar or starting the listener releases the shortcut.

Open a Gemini conversation with a saved key. Choose **AI listener**, select Meet audio, Windows speakers, microphone, or speakers and microphone. Windows speakers include all applications on the output device. With everyone’s permission select **Start with consent**. The listener starts off and shows the selected source while running. Speech segments go to Gemini after pauses. Input pauses during transcription and response generation. Stop with the sidebar button or Ctrl+Shift+L. Hiding the window, closing the sidebar or changing conversations ends the session. Conversation text stays in local history.

Open **Settings → Appearance** to choose System, Light, or Dark, adjust window opacity, and set the assistant reply font size.

Enable **Hide from the Windows taskbar** and save to remove the Papa Browser window's taskbar button. Launch Papa Browser from the Start menu to bring its existing window into focus.

The Windows visibility shortcut uses a fixed, system-wide binding. Hiding the window keeps tabs, downloads, and the assistant session running. Launch Papa Browser again from the Start menu to reveal its existing window if the key is unavailable.

Ctrl+M has a fixed binding. Activate it while Papa Browser is focused. The browser stays on top while clicks go to the window underneath, and the title bar shows when click-through is on. Ctrl+M turns it off and restores the previous window stacking even when another window has focus. Hiding, minimizing, or reopening Papa Browser from the Start menu restores normal mouse control.

## Architecture

```mermaid
flowchart LR
  User --> Chrome["React and Tailwind browser chrome"]
  Chrome --> Bridge["Typed, sandboxed preload"]
  Bridge --> Main["Electron main process"]
  Main --> Guest["Sandboxed website WebContentsView"]
  Guest --> Site["HTTP(S) websites"]
  Guest --> Profile["Persistent Chromium partition"]
  Main --> SQLite[("SQLite app data")]
  Main --> KeyStore["Windows safeStorage"]
  Main --> Providers["OpenAI and Gemini APIs"]
```

The browser chrome runs on a dedicated local origin. Main validates its IPC sender and payloads before running privileged actions. Website views receive a separate Chromium profile and load without access to the application bridge. Main controls tab view ownership and dimensions. SQLite transactions and migrations preserve local records across launches.

```mermaid
sequenceDiagram
  participant User
  participant Sidebar
  participant Main
  participant API as Chosen provider
  User->>Sidebar: Capture active tab
  Sidebar->>Main: Request viewport screenshot
  Main-->>Sidebar: Preview and attachment ID
  User->>Sidebar: Confirm send
  Sidebar->>Main: Submit prompt and attachment ID
  Main->>API: Send approved content
  API-->>Main: Stream response
  Main-->>Sidebar: Update reply and save checkpoints
```

## Set up licensing

Run one Node.js 24 service and one PostgreSQL database. Express serves both the React dashboard at `/` and the API. There is no registration, billing system or separate frontend deployment. Desktop users only receive the installer and a key.

```mermaid
flowchart LR
  Admin[Administrator browser] -->|Session cookie| API[Express]
  Desktop[Electron main process] -->|Activate or verify| API
  API --> DB[(PostgreSQL)]
  Desktop --> Store[Windows safeStorage]
```

### Local service on Windows

Create an empty PostgreSQL database called `papa_licenses` and a role with permission to create tables in it. In PowerShell from the repository root, install the separate service dependencies and generate a bcrypt hash. Use a unique password of 16–72 UTF-8 bytes.

```powershell
Set-Location licensing
npm.cmd ci
Copy-Item .env.example .env
$secret = Read-Host 'Admin password' -AsSecureString
try {
  $env:PAPA_HASH_INPUT = [System.Net.NetworkCredential]::new('', $secret).Password
  node --input-type=module -e "import {hash} from 'bcryptjs'; const p=process.env.PAPA_HASH_INPUT; if(Buffer.byteLength(p)<16||Buffer.byteLength(p)>72) throw Error('Check password length'); console.log(await hash(p,12))"
} finally {
  Remove-Item Env:PAPA_HASH_INPUT
  $secret.Dispose()
}
```

Edit `licensing/.env` privately. Set `DATABASE_URL` to the PostgreSQL URI with URL-encoded credentials, `ADMIN_USERNAME` to your chosen username and `ADMIN_PASSWORD_HASH` to the entire printed hash, including dollar signs. Leave the other example settings unchanged locally. Keep secrets out of source control, client builds and logs.

```powershell
npm.cmd run build
npm.cmd run migrate
npm.cmd start
```

Open [the local dashboard](http://127.0.0.1:3100) using that exact address. Sign in with the original password. Leave the service running and use a second terminal for the desktop.

### Manage access

- Enter a client name and optionally the last valid UTC date. Generate and copy the full key immediately. Deliver it privately and clear the clipboard. Only a prefix and SHA-256 digest remain in PostgreSQL. Revoke and replace lost keys.
- Search by client name. Active includes unexpired, unrevoked licenses awaiting first use. Check the device column and last verification time separately. Reload for current server state.
- The first successful activation binds a random installation credential to that Windows profile. This is not hardware attestation. Use **Reset device** after moving computers or losing the profile, then enter the original key on the intended device. Whoever activates first with the full key gets the binding. Replace a compromised key instead.
- Confirm **Revoke** to block access on the next successful server check. **Reactivate** preserves the binding and original expiry. Select **Retry saved license** on the desktop. Issue a new key if expired.
- Sign out after administration. Sessions expire after eight hours. To rotate credentials, update the server variables, restart and run `DELETE FROM admin_sessions;` in the licensing database to invalidate all sessions.

The desktop verifies at startup and every 60 seconds. A denial locks the browser immediately. Transient failures allow up to five minutes from the last successful check by default, capped by expiry. Restarting does not refresh this allowance. Locking stops active work including downloads and audio, preserving saved tabs, history, settings and conversations. Audio still requires explicit activation. The licensing service never handles AI content. AI requests use local provider keys directly. Any future shared AI endpoint must verify the binding, status and expiry server-side on every request. Local checks cannot prevent a modified client from bypassing local features.

### Deploy and package

1. Use a single Node.js web service with working directory `licensing` and persistent PostgreSQL. A free tier is sufficient for testing. Sleeping hosts can delay activation or exhaust offline grace. Keep backups and use the database host's verified TLS connection configuration.
2. Set the same private environment variables in the host's secret settings. Set `NODE_ENV=production`, `PUBLIC_ORIGIN` to the exact HTTPS origin without a trailing slash, and use the host's assigned `PORT`. Put Express behind one trusted TLS reverse proxy, set `TRUST_PROXY_HOPS=1`, block direct public access to the Node port and have the proxy overwrite forwarded IP and protocol headers. Avoid logging request bodies and cookies.
3. Build with `npm ci --include=dev && npm run build`, run `npm run migrate` before starting the release, then run `npm start`. Visit the HTTPS origin and generate a test license. Only the administrator needs dashboard access. Use a single instance for the in-memory IP rate limits.
4. In a clean Windows terminal at the repository root, install dependencies with `npm.cmd ci`. Replace the example origin below with that deployment. Only the public origin and grace setting enter the desktop build. Changing origin requires new activation and may require resetting device bindings.

```powershell
$env:PAPA_LICENSE_URL = 'https://licenses.example.com'
$env:PAPA_GRACE_SECONDS = '300'
npm.cmd run make
```

Grace accepts whole seconds from 0 to 3600. Zero disables fallback after a failed check. Packaging rejects HTTP. Before distribution, activate a test key on the installed build, restart, revoke it while running, verify the lock and retry after reactivation. Earlier installers do not gain licensing until upgraded.

## Develop and build

Use Node.js 24 and npm on Windows. Start the local service above first. The default development origin is `http://127.0.0.1:3100`.

```powershell
npm ci
npm start
```

```powershell
npm run lint
npm run typecheck
npm test
npm run smoke
node scripts/smoke-profile.cjs
```

The Windows workflow runs the browser build checks and development smoke tests with temporary profiles. Packaged builds ignore the development smoke switch. For licensing tests, stop the local service, leave port 3100 free and use a separate disposable database. In a fresh terminal with default local settings run the following from the root.

```powershell
npm.cmd run build
Set-Location licensing
$env:TEST_DATABASE_URL = 'postgresql://localhost:5432/papa_license_test'
$env:DATABASE_URL = $env:TEST_DATABASE_URL
npm.cmd run build
npm.cmd run migrate
npm.cmd test
node test/desktop.mjs
```

The last test uses a temporary Electron profile and local debugging port to activate through the UI and verify revocation after one polling interval. Run it only on a trusted development machine.

## Verification

The 0.1.0 installed release loaded Google Search and the public ChatGPT page. Local checks passed for website isolation, browser navigation, download bytes, cookie persistence, secure storage, provider request formatting and streams, microphone consent, screenshot preview, and TLS validation. An installed 0.1.0 to 0.1.1 test upgrade preserved tabs, a bookmark, an AI conversation, a persistent cookie and an encrypted API key. The Squirrel uninstaller removed the test installation.

Authenticated ChatGPT sign-in and live OpenAI and Gemini requests require a test account or valid API keys. Website login lifetimes and authentication policies remain controlled by each site. Use **Open in default browser** if an identity provider rejects the embedded browser. [Google sign-in requirements](https://support.google.com/accounts/answer/7675428?hl=en)

The runtime npm audit reported zero findings during release verification. The Squirrel build toolchain retained six moderate npm findings without a compatible update from npm.

See [the specification](SPECIFICATION.md), [the detailed architecture](ARCHITECTURE.md), [the milestone log](PROGRESS.md), and [the reference comparison](FEATURE_COMPARISON.md). Cheating Daddy is GPL-3.0 and served as a behavioral reference. Papa Browser uses independently authored code and assets. [Cheating Daddy license](https://github.com/sohzm/cheating-daddy/blob/master/LICENSE)
