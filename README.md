# Papa Browser

Papa Browser is a Windows desktop browser with a docked AI assistant. It uses Chromium for websites and a local React shell for tabs, navigation, browser tools and the assistant.

## Install on Windows

1. Run `Papa Browser Setup.exe` on Windows 11 x64.
2. Open **Papa Browser** from the Start menu.
3. Enter a URL or Google search in the address bar. Use the toolbar to open history, bookmarks, downloads, settings or the assistant.

The 0.1.0 installer is unsigned. A locally built installer is written to `out/make/squirrel.windows/x64/Papa Browser Setup.exe`. Windows Settings lists Papa Browser under **Apps → Installed apps** for uninstall.

## Use the assistant

1. Open **AI settings** in the toolbar and save an OpenAI or Gemini API key. Both keys can be configured independently and Windows protects them at rest.
2. Open **Assistant**, choose a provider and create a conversation. The selected provider receives messages from that conversation and streams the reply in the sidebar.
3. Use **Capture page** to preview the active tab's visible viewport. Use **Send** to submit the screenshot, with an optional prompt, or discard it.
4. For dictation, select **Record mic** and allow Windows microphone access when prompted. The recording control displays elapsed time. Stop the recording, then select **Transcribe** to send it to the conversation's provider. Edit the returned text in the composer before sending it as a chat message.

Screenshots and microphone recordings stay in memory before submission. The microphone recording limit is two minutes. Conversation transcripts are stored locally and can be deleted from the sidebar.

## Feature checklist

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

## Develop and build

Use Node.js 24 and npm on Windows. The lockfile pins the project dependencies.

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
npm run make
./scripts/smoke-package.ps1 -Executable 'out/Papa Browser-win32-x64/PapaBrowser.exe'
```

The Windows workflow runs the build checks and smoke tests. The packaged smoke script uses a temporary untrusted certificate to check that Chromium rejects it. The developer smoke tests use synthetic microphone input, local website fixtures and temporary profiles.

## Verification

The 0.1.0 installed release loaded Google Search and the public ChatGPT page. Local checks passed for website isolation, browser navigation, download bytes, cookie persistence, secure storage, provider request formatting and streams, microphone consent, screenshot preview, and TLS validation. An installed 0.1.0 to 0.1.1 test upgrade preserved tabs, a bookmark, an AI conversation, a persistent cookie and an encrypted API key. The Squirrel uninstaller removed the test installation.

Authenticated ChatGPT sign-in and live OpenAI and Gemini requests require a test account or valid API keys. Website login lifetimes and authentication policies remain controlled by each site. Use **Open in default browser** if an identity provider rejects the embedded browser. [Google sign-in requirements](https://support.google.com/accounts/answer/7675428?hl=en)

The runtime npm audit reported zero findings during release verification. The Squirrel build toolchain retained six moderate npm findings without a compatible update from npm.

See [the specification](SPECIFICATION.md), [the detailed architecture](ARCHITECTURE.md), [the milestone log](PROGRESS.md), and [the reference comparison](FEATURE_COMPARISON.md). Cheating Daddy is GPL-3.0 and served as a behavioral reference. Papa Browser uses independently authored code and assets. [Cheating Daddy license](https://github.com/sohzm/cheating-daddy/blob/master/LICENSE)
