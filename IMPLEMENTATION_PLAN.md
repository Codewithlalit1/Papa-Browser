# Papa Browser implementation milestones

Milestones 1–52 cover the initial browser release. Milestones 53–61 cover the AI Listener. Run each milestone's acceptance test plus `npm run lint`, `npm run typecheck`, and `npm test`. Use `npm start` for developer smoke checks and `npm run make` for Windows packaging. Record actual evidence in `PROGRESS.md`, commit each verified increment separately, and push it to `origin/main` when the remote is accessible.

## Foundation

1. Bootstrap Forge, Electron and strict TypeScript. A clean install launches Papa Browser.
2. Add lint, type checks, unit tests and Windows CI. A clean checkout runs the same checks locally and in CI.
3. Add the React and Tailwind shell. The frame renders with keyboard focus and accessible controls.
4. Serve packaged assets from a secure local app origin. Navigation stays on the app origin and CSP permits only intended assets.
5. Add typed preload and IPC validation. Reject invalid payloads and calls from unexpected frames.
6. Add the persistent guest profile and secure view defaults. A fixture website loads without Node or app APIs.
7. Add SQLite initialization and migrations. Fresh and existing fixtures open, and failed migrations preserve prior data.
8. Package and launch an early Windows build. It opens and can create and reopen its SQLite database.

## Browsing and shortcuts

9. Bound the active website view to the page region. Resize, DPI and sidebar changes preserve bounds.
10. Build the tab strip and new-tab page. A new tab focuses the address bar.
11. Resolve addresses and Google queries. Domains, explicit HTTPS and HTTP, and encoded queries resolve correctly.
12. Bind back, forward, reload and stop. Controls reflect the active tab's Chromium state.
13. Show loading, title and navigation failures. Failed pages offer recovery.
14. Implement tab switching. Revisiting a tab preserves its open document.
15. Add drag and keyboard reordering. Both inputs produce the same order.
16. Add close and reopen. Closing selects a neighbor or creates a new tab, and the last closed tab can be reopened.
17. Manage new-tab links and popups. An allowed test popup opens in a secure managed tab.
18. Apply scheme, redirect and permission policy. Unsupported loads and denied requests are handled in the UI.
19. Persist the tab snapshot. Tab order, URLs and selection reflect the latest committed state.
20. Restore tabs after clean exit and forced shutdown. The active page loads and background tabs wait for selection.
21. Verify cookie persistence and clearing. A fixture login survives restart, then expires when the user clears site data.
22. Add app-focused browser and sidebar shortcuts. Commands work from site and shell focus.
23. Add shortcut settings. Valid bindings survive restart and conflicts and resets behave predictably.

## Library

24. Record successful top-level visits. Ignore internal pages and failed loads and avoid duplicate reload visits.
25. Add searchable history, removal and clear-all. Search results reopen and deletions persist.
26. Add bookmark storage. A URL has one saved record and can be toggled.
27. Add bookmark controls and a library view. Users can add, edit, open and remove saved pages.
28. Integrate the native download save dialog. Fixture downloads save to the selected path or cancel on dismissal.
29. Show progress, cancel and reveal-in-folder. The list reflects terminal state.
30. Persist download metadata. Completed entries reopen and unfinished entries are interrupted.

## AI

31. Add secure provider key storage. Keys reopen after restart and plaintext fixture keys are absent on disk.
32. Add provider settings. Configure, replace and remove each key independently.
33. Add conversations and messages. Ordered turns are saved transactionally with provider identity.
34. Build the sidebar and conversation list. Users can create, switch and read conversations with the keyboard.
35. Add stream orchestration. A fixture verifies request routing and ordered deltas.
36. Integrate OpenAI streaming. A provider response fixture reaches the sidebar and finishes correctly.
37. Integrate Gemini streaming. The same controls work with the Gemini adapter.
38. Add cancellation, retry and provider errors. Offline, unauthorized, rate-limited and disconnected requests reach a visible terminal state.
39. Restore and delete conversations. Completed and partial replies reopen, and deletions persist.

## Media

40. Capture and preview the active viewport. A document change during capture discards the stale result.
41. Add OpenAI image requests. A confirmed image and prompt reach the adapter and stream a reply.
42. Add Gemini image requests. The same preview and send controls work with Gemini.
43. Add permission-based mic recording. Device denial, stop, device loss and cancellation release tracks and update the indicator.
44. Encode bounded WAV. A deterministic fixture verifies samples, timing and size.
45. Add OpenAI transcription. A confirmed recording returns editable text.
46. Add Gemini transcription. The same flow returns editable text with Gemini.
47. Verify consent and cleanup. Discard makes no provider request and capture bytes are absent from app files and logs.

## Release

48. Add packaged security checks. Verify website isolation, permissions, certificate behavior and inert AI output.
49. Build the Squirrel x64 installer. `Setup.exe` installs and launches Papa Browser with a Start menu entry.
50. Test install, upgrade and uninstall. Upgrade preserves existing profile and application state.
51. Run installed live smoke checks. Record Google, ChatGPT and provider outcomes, including visible third-party limits.
52. Finish delivery documentation. Verify diagrams, installation instructions, feature checklist, installer path and milestone commit history.

## Shortcut-based AI Listener

53. **Add the listener shortcut and lifecycle controller.** Register `Ctrl+Shift+L` through the existing shortcut settings and introduce typed listener state. Verify off on startup, operation from shell and site focus, customizable bindings, and preservation of existing bindings during migration.
54. **Add the visible listener controls.** Show status and a stop action in the toolbar and assistant. Verify status remains visible when the sidebar closes or the active tab changes.
55. **Add permission-based microphone streaming.** Implement a dedicated trusted-shell capture module with exclusive microphone ownership and immediate teardown. Verify permission denial, rapid toggles during permission pending, device loss, minimize, and window close.
56. **Add local VAD and speech boundaries.** Use deterministic PCM fixtures to verify speech onset, tolerance for short pauses, natural-pause finalization, bounded buffering, and silence that produces no provider requests.
57. **Add Gemini Live transcription.** Implement a separate adapter that uses the existing encrypted key store and emits interim and final text. Verify a streaming fixture, duplicate final events, disconnect handling, and cancellation with no late UI updates.
58. **Stream automatic Gemini replies.** Start the existing text stream only after a nonempty finalized transcript and transcription-stream teardown. Verify automatic submission exactly once, no overlapping listener requests, bounded context, and immediate cancellation during generation.
59. **Restore the bound Gemini conversation.** Verify stop and reactivation use the same stored turns, finalized transcripts and partial replies survive restart, and restart never opens the microphone. Verify that deleting the bound conversation stops the listener.
60. **Verify failure recovery and resource cleanup.** Cover absent or rejected keys, permission denial, network failure, provider timeouts and rate limits. Verify one listener under rapid toggles, microphone and connection cleanup, no automatic replay, and no effect from browser navigation or tab switching.
61. **Verify and document the installed listener.** Run packaged Windows smoke tests with a synthetic microphone and deterministic provider fixtures. Exercise activation, deactivation, context restoration and cleanup. Record a live Gemini result when an authorized test key is available, and update the release checklist and installer.
62. **Add listener input selection.** Verify microphone-only, Windows output-only and mixed input through the explicit activation flow. Ensure the active sources are visible, no unselected source opens, and denial, hide, minimize and shutdown release both inputs and stop the provider operation.
