# Papa Browser architecture

## Processes and views

```mermaid
flowchart LR
  User --> Shell[React browser chrome]
  Shell --> Preload[Typed preload]
  Preload --> Main[Electron main]
  Main --> Site[Sandboxed WebContentsView]
  Site --> Profile[Persistent Chromium profile]
  Main --> DB[(SQLite)]
  Main --> Vault[Windows safeStorage]
  Main --> Providers[OpenAI and Gemini APIs]
```

The shell loads from a trusted local app protocol and owns presentation and interaction state. Main owns the browser window, tab registry, active web contents and layout. The shell reports its content rectangle in device-independent coordinates. Main validates and clamps it to the window before applying it to the active view. It attaches only the active website view and explicitly closes tab web contents at the end of their lifetime.

Use sandboxing, context isolation, web security and a restrictive shell CSP. Website views have no application bridge. The shared Chromium profile lives in a separate persistent partition. Restrict website navigation and child creation to permitted schemes, preserve Chromium's default certificate validation, and apply the same security configuration to child views. Scope site media grants to the requesting top-level document. Main validates the sender web contents, sender frame, shell origin and payload for privileged IPC.

## Data and contracts

Keep Electron adapters, browser operations, provider adapters, persistence, and the React shell modular. TypeScript contracts describe commands and event payloads shared by main and the shell. Keep filesystem paths, database handles, provider keys, native images and media ownership inside their respective trusted boundary.

Use built-in `node:sqlite` in main with prepared statements, schema versioning, transactions, foreign keys, and bounded result pages. Track settings, tab IDs and order, last committed URLs, history, bookmark URLs, download status and metadata, conversations, and messages. Store provider key ciphertext using the asynchronous Windows safe storage API. Chromium owns cookies and site storage. Restrict status and error reports to information suitable for display and omit sensitive inputs from logs.

## AI and capture

Each provider implements streaming chat and transcription. Accept text and an optional bounded image for chat. Main binds requests to a provider, conversation and request ID. Send ordered delta and terminal events, abort active requests when canceled, and checkpoint replies while streaming. Restore unfinished requests as interrupted. Avoid executing commands based on model output.

Capture the active viewport with `webContents.capturePage()` following a trusted user gesture. Check the tab and navigation generation again when the capture resolves. Return a bounded preview to the shell and send the selected attachment only on user confirmation. Keep screenshot and microphone data in memory. For microphone dictation, record in the trusted renderer, use bounded mono WAV, and submit only when the user chooses Transcribe.

## Build and verification

Use Electron Forge with strict TypeScript, React, Tailwind CSS and reproducible npm dependencies. Check core flows with local fixtures, Electron smoke tests, and packaged Windows tests. Test the built runtime's SQLite support early. Package with Squirrel.Windows, with signing through an approved secret store when signing credentials are available.
