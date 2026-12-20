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

The window capture shortcut uses a native picker backed by desktop window enumeration in main. Copy the selected image through the trusted shell IPC path. Persist appearance in SQLite, apply whole-window opacity in main, and apply shell colors and reply font size in React.

## AI Listener

```mermaid
flowchart LR
  Shortcut["App-focused shortcut"] --> Listener["Main listener controller"]
  Listener --> Capture["Trusted shell microphone capture"]
  Capture --> VAD["Local voice activity detection"]
  VAD --> Live["Gemini Live transcription"]
  Live --> Final["Finalize transcript and close stream"]
  Final --> Reply["Gemini text reply stream"]
  Reply --> Sidebar["Assistant sidebar"]
  Listener --> Status["Toolbar and sidebar status"]
  Final --> History[("SQLite conversations")]
  Reply --> History
```

- **Lifecycle and shortcuts.** Register the toggle through the existing app-focused shortcut dispatcher. Main owns the single listener session and publishes typed state to the shell. Keep the controller independent of website views and tab state. Scope async work to an activation ID and a turn ID so a late permission result, transcript, or reply cannot rearm a stopped session or update a newer one.
- **Capture and VAD.** Give the trusted shell exclusive microphone ownership shared with manual dictation. After permission is granted, use a separate audio capture module to read, downmix, and resample microphone input to 16 kHz mono signed PCM. Run VAD locally in its own module with bounded pre-roll, trailing silence detection, a maximum utterance duration, and a bounded handshake buffer. Transport only the current detected speech and its boundary padding over validated IPC. Drop frames during finalization and reply streaming.
- **Audio sources.** Keep Windows output capture behind the same explicit listener activation and status indicator. Open only the selected inputs. Mix microphone and output audio locally when both are selected and pass a single bounded PCM stream to VAD. Stop both sources on deactivation or failure.
- **Transcription and reply.** Keep the Gemini Live transcription adapter separate from the Gemini text adapter. From main, open one `gemini-transcribe-live-1` stream on speech onset. Use manual activity boundaries from local VAD, emit interim transcript updates, and close the stream after the final transcript before starting the existing Gemini text stream. Send one text request for each finalized nonempty utterance. Reuse request ownership and the bounded context builder to prevent competing requests for the bound conversation. Decrypt the Gemini key through the existing `safeStorage` service. [Gemini Live transcription](https://aistudio.google.com/docs/live-api/live-transcribe) · [Gemini text generation](https://aistudio.google.com/api-reference/generate-content)
- **Persistence and cleanup.** Save the bound Gemini conversation ID and use existing user-message and assistant-reply records. Commit finalized transcripts and checkpoint reply deltas. Keep interim transcripts, raw audio, provider connections and activation state in memory. On stop, cancel pending work, stop microphone tracks, release the audio pipeline and timers, clear transient buffers, and mark any saved partial reply stopped or interrupted. Restore saved text and the target conversation ID independently of activation.

## Build and verification

Use Electron Forge with strict TypeScript, React, Tailwind CSS and reproducible npm dependencies. Check core flows with local fixtures, Electron smoke tests, and packaged Windows tests. Test the built runtime's SQLite support early. Package with Squirrel.Windows, with signing through an approved secret store when signing credentials are available.
