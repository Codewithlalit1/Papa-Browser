# Papa Browser specification

## Browser

Papa Browser is a single-window Windows 11 x64 desktop browser with one persistent Chromium profile. Users can enter HTTP or HTTPS URLs or search Google from the address bar. Typed hostnames default to HTTPS. Show an insecure indicator for HTTP. Provide back, forward, reload, stop, and a recoverable error view for failed or crashed pages.

The tab strip supports creating, selecting, reordering, closing, and reopening tabs. Opening a permitted website link or popup creates a managed tab. Keep initialized pages alive while users switch tabs. Restore the previous tab order, last committed URLs, and selected tab after restart. Open the selected page first and lazily load other restored pages. Keep website cookies and storage in the persistent Chromium partition and provide a way to clear site data.

Users can browse ordinary websites including ChatGPT. Test direct access and sign-in separately. Sign-in availability depends on the website and identity provider. Provide an explicit action to open an unsupported authentication flow in the system browser. Ask for site camera or microphone consent at the top-level secure origin and expire consent when the document changes. Deny other privileged site permissions by default.

## Library and shortcuts

- History lists committed page visits, supports search, individual removal and clear-all, and opens results in a tab.
- Bookmarks support adding, opening, updating and deleting saved pages. The same saved URL has one bookmark record.
- Downloads use an explicit native destination dialog and show progress, terminal state, cancellation, and show-in-folder. Keep download records across restart and mark unfinished transfers interrupted.
- App-focused keyboard shortcuts cover navigation, tabs, the sidebar and screenshot capture. Provide a settings editor with conflict feedback and reset to defaults. Shortcut handling works from the shell and the active site view.
- Use a minimal, neutral interface with visible keyboard focus, accessible names, clear errors, and predictable focus restoration.

## AI assistant

The sidebar can create, select and delete local conversations. Choose OpenAI or Gemini for each new conversation and retain that choice for its subsequent turns. Provider settings allow configuring, replacing and removing separate API keys in a masked input. The UI displays key status. Main decrypts keys only when authorized operations need them.

Submissions show text as it streams and allow cancellation or user-initiated retry. Handle missing keys, invalid credentials, provider blocks, quotas, timeouts and interrupted streams with actionable messages. Preserve submitted turns, completed replies and checkpointed partial replies. Mark unfinished replies interrupted after restart.

Use a user action to capture the visible active-tab viewport. Preview it in the sidebar and send it with a prompt only after confirmation. Keep the attachment in RAM and clear it on discard, send completion or conversation dismissal. Never capture the desktop or another window through the assistant.

Use a user action to request microphone access. Show a recording indicator and duration. Stop on user action, two-minute limit, device loss, sidebar dismissal or exit. The recording can be discarded or explicitly sent to the selected provider for transcription. The resulting text is editable in the composer before sending a chat request. Keep raw audio in memory. Exclude covert recording, proctoring bypass and screen-sharing evasion.

## Delivery

Deliver a Forge Squirrel.Windows x64 installer and a README with architecture diagrams, installation and development instructions, verification results, and a complete feature checklist. Verify the installed build and document the availability of live provider and sign-in tests. Track each meaningful implementation increment in Git and `PROGRESS.md`.
