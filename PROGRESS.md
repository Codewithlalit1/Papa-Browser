# Progress

## Completed

- Added AGENT_HANDOFF.md for returning maintainers, covering the desktop and licensing flows, persistence, troubleshooting, verification and the proposed Cloudflare deployment. Linked it from AGENTS.md.

- Documented local administration, recovery, tests and HTTPS deployment. Removed the backend's unintended dependency on the desktop package. Clean service install, repeat migration, PostgreSQL integration tests, lint, type checks and Forge hook checks for HTTP rejection and HTTPS acceptance passed. A production deployment and licensed installer test still require a live HTTPS service.

- Integrated license activation and Windows safe storage ahead of normal browser startup. Added verification every 60 seconds, bounded offline use and shutdown on denial. Two isolated runs of the normal Electron build activated through the UI, then closed the shell and restored activation after server revocation. All 45 desktop tests, lint, type checks and the assistant smoke test passed.

- Reviewed the published Cheating Daddy source, documented the relevant architecture and limitations, and approved a 52-milestone plan.
- Prepared the six planning documents before beginning application code.
- Milestone 1. Pinned Forge, Electron 45.8.2 and TypeScript. `npm run build` and the hidden Windows desktop smoke test passed. The official runtime ZIP matched the checksum supplied by the Electron package.
- Milestone 2. Added ESLint, TypeScript verification, Node tests and a Windows CI workflow. Lint, type checks, both tests and the desktop launch smoke check passed locally.
- Milestone 3. Added React and Tailwind browser chrome and an address-bar focus target. Lint, both TypeScript projects, two unit tests and the packaged-assets desktop smoke check passed.
- Milestone 4. Served the shell and its assets on the isolated secure app origin with a restrictive CSP. Lint, type checks, four tests and the secure-origin desktop smoke check passed.
- Milestone 5. Added the sandboxed preload and validated application-version IPC. Lint, type checks, five tests and a real shell-to-main IPC desktop smoke check passed.
- Milestone 6. Added the persistent Chromium profile and locked-down website views. Lint, type checks, six tests and the local-site isolation smoke check passed.
- Milestone 7. Initialized the application SQLite database in Electron and verified persistence and transaction rollback. Lint, type checks, eight tests and the desktop smoke check passed.
- Milestone 8. Built and launched the early Windows x64 executable. The source and packaged smoke tests both loaded the shell and fixture and wrote and reopened SQLite data. Lint, type checks and eight tests passed.
- Milestone 9. Bound the website view to the shell content rectangle. Lint, type checks, ten tests and the desktop layout smoke check passed.
- Milestone 10. Added the live tab strip, new-tab page and address-bar focus. Lint, type checks, 11 tests and the desktop tab IPC check passed.
- Milestone 11. Implemented Google query resolution and HTTP(S) navigation through the address bar. Lint, type checks, 14 tests and a real address-bar navigation against a local website fixture passed.
- Milestone 12. Bound navigation controls to the active Chromium history and loading state. Lint, type checks, 14 tests and the two-page Chromium history smoke check passed.
- Milestone 13. Added page loading status, the HTTP security indicator and retryable failure UI. Lint, type checks, 14 tests and a deliberately failed main-frame desktop smoke check passed.
- Milestone 14. Added tab selection with mouse and arrow keys. Lint, type checks, 15 tests and a desktop smoke check verified that switching preserves the original website view.
- Milestone 15. Added drag and keyboard tab reordering. Lint, type checks, 16 tests and the desktop smoke check passed.
- Milestone 16. Added closing and reopening tabs, including selection of an adjacent tab and replacement of the final tab. Lint, type checks, 17 tests and the desktop smoke check passed.
- Milestone 17. Routed website popups into managed tabs, preserving Chromium opener behavior and guest isolation. Lint, type checks, 17 tests and the real desktop popup smoke check passed.
- Milestone 18. Constrained site media permission to the active top-level HTTPS document and added an explicit default-browser action. Lint, type checks, 18 tests and the desktop smoke check passed.
- Milestone 19. Persisted ordered tabs, committed URLs and active selection in SQLite. Lint, type checks, 19 tests and the desktop smoke check passed.
- Milestone 20. Restored selected and background tabs from SQLite, with only the active page loading on startup. Lint, type checks, 20 tests including a cross-process storage check, and the desktop smoke check passed.
- Milestone 21. Added site-data clearing and verified a persistent login cookie across two separate Electron launches. Lint, type checks, 20 tests and both desktop smoke scenarios passed.
- Milestone 22. Registered app-focused keyboard commands on both shell and website web contents. Lint, type checks, 21 tests and the desktop smoke check passed.
- Milestone 23. Added saved shortcut settings, normalization, conflict reporting and reset. Lint, type checks, 22 tests and the desktop smoke check passed.
- Milestone 24. Added SQLite history recording for successful top-level visits, excluding reload duplicates and failed loads. Lint, type checks, 23 tests and the desktop smoke check passed.
- Milestone 25. Added searchable, paginated history with reopen, per-visit removal and clear-all. Lint, type checks, 23 tests and the desktop smoke check passed.
- Milestone 26. Added normalized, unique SQLite bookmarks and edit/remove operations. Lint, type checks, 24 tests and the desktop smoke check passed.
- Milestone 27. Added the address-bar bookmark action and management panel for opening, editing and removing bookmarks. Lint, type checks, 24 tests and the desktop smoke check passed.
- Milestone 28. Configured native save dialogs for browser downloads. Lint, type checks, 24 tests and a desktop check that saved the expected fixture bytes to a selected local path passed.
- Milestone 29. Added the downloads panel, progress updates, cancel and Explorer reveal. Lint, type checks, 24 tests and a completed desktop download check passed.
- Milestone 30. Persisted download metadata and marked unfinished downloads interrupted on restart. Lint, type checks, 25 tests and the desktop download smoke check passed.
- Milestone 31. Added separate Windows-backed provider key records. Lint, type checks, 25 tests and a real secure-storage save, reopen, decrypt and remove smoke check passed.
- Milestone 32. Added masked OpenAI and Gemini key settings with independent save, replace and remove actions. Lint, type checks, 25 tests and a status-only key IPC smoke check passed.
- Milestone 33. Added provider-bound conversations and transactional message turns in SQLite. Lint, type checks, 26 tests and the desktop smoke check passed.
- Milestone 34. Added the docked assistant, provider selection and conversation browser. Lint, type checks, 26 tests and a real conversation IPC smoke check passed.
- Milestone 35. Added request-scoped assistant streams, conversation isolation and reply checkpoints. Lint, type checks, 27 tests including concurrent fixture streams, and the desktop smoke check passed.
- Milestone 36. Connected the assistant composer to OpenAI Responses streaming. Lint, type checks, 28 tests including fragmented SSE, and the desktop smoke check passed. Live OpenAI access remains unverified.
- Milestone 37. Added Gemini streams with provider-specific message roles and visible output handling. Lint, type checks, 29 tests and the desktop smoke check passed. Live Gemini access remains unverified.
- Milestone 38. Added assistant cancellation, in-place text retry and safe provider error reporting. Lint, type checks, 30 tests and the desktop smoke check passed.
- Milestone 39. Restored conversations, selected conversation, and partial replies after interruption, and added deletion. Lint, type checks, 31 tests and the desktop smoke check passed.
- Milestone 40. Added in-memory active-tab capture with preview, discard and document-race validation. Lint, type checks, 32 tests and a real viewport capture smoke check passed.
- Milestone 41. Added explicit screenshot submission to OpenAI and verified its image request format. Lint, type checks, 33 tests and the desktop smoke check passed.
- Milestone 42. Added confirmed Gemini screenshot requests and recovered transient Chromium capture errors. Lint, type checks, 34 tests and the desktop screenshot smoke check passed.
- Milestone 43. Added explicit microphone permission, recording indicator, stop, discard and device cleanup. Lint, type checks, 34 tests and a synthetic-device smoke check verified denial before permission and access after arming.
- Milestone 44. Converted finished microphone recordings to bounded 16 kHz mono PCM WAV in memory. Lint, type checks, 36 tests and the desktop smoke check passed.
- Milestone 45. Added OpenAI microphone transcription and editable composer output. Lint, type checks, 37 tests including multipart WAV verification, and the desktop smoke check passed.
- Milestone 46. Added Gemini microphone transcription using explicit WAV submission and the same editable composer flow. Lint, type checks, 38 tests and the desktop smoke check passed.
- Milestone 47. Verified the synthetic recording UI, in-memory screenshot discard, and zero provider requests for invalid or cancelled audio. Lint, type checks, 40 tests, and the desktop smoke check passed.
- Milestone 48. Enabled packaged Electron fuses and verified website isolation, consent, inert assistant text and rejection of an untrusted TLS certificate in the Windows executable. Lint, type checks, 40 tests and packaged smoke checks passed. npm reported zero known vulnerabilities after the build dependency update.
- Milestone 49. Built Papa Browser Setup.exe and verified its fresh Windows x64 install, Start menu shortcut and installed desktop smoke test. The runtime audit reported zero findings. The Squirrel build-only dependency tree reported six moderate findings without a compatible npm fix.
- Milestone 50. Verified a real 0.1.0 to 0.1.1 Squirrel upgrade and subsequent uninstall. The installed update restored synthetic tabs, a bookmark, a conversation, a cookie and a Windows-encrypted provider key. Lint, type checks, 40 tests and desktop smoke checks passed.
- Milestone 51. The installed 0.1.0 release loaded Google Search and the public ChatGPT page. Lint, type checks, 40 tests and the full installed smoke check passed. Authenticated ChatGPT and live provider checks require test account access or configured keys.
- Milestone 52. Completed the README, architecture diagrams, Windows installation instructions, feature checklist and delivery verification. Lint, type checks, 40 tests and the desktop smoke check passed.
- Added a dedicated AI settings page and customizable window movement, assistant submission, reply navigation, reply scrolling and confirmed conversation deletion shortcuts. Older custom bindings take priority over newly introduced defaults. Lint, type checks, 41 tests and the Windows desktop smoke check passed.
- Added the Windows-wide Ctrl+backslash visibility shortcut and Start menu recovery for hidden windows. Lint, type checks, 41 tests and the window hide/restore smoke check passed. Windows rejected hotkey registration while Cheating Daddy was running, so physical key delivery remains to be verified with the shortcut free.
- Made Ctrl+Shift+U copy the active website screenshot as a PNG from the browser, with an attachment preview when the assistant has a conversation ready. Lint, type checks, 41 tests and the standard Windows smoke check passed. The optional clipboard smoke check stopped before capture because the Windows clipboard contained existing data.
- Changed Ctrl+Shift+U to prompt for another desktop window and added persistent theme, window opacity and assistant response font size settings. Lint, type checks, 41 tests and the Windows smoke check passed, including the live opacity check.
- Added customizable Ctrl+Shift+Page Up and Ctrl+Shift+Page Down bindings. They adjust saved opacity by five percentage points. Lint, type checks, 41 tests and the Windows smoke check for both bindings passed.
- Added Windows Ctrl+M click-through with a title-bar indicator, hotkey recovery across focus changes, and mouse control restoration on hide, minimize, or relaunch. Lint, type checks, 41 tests, and the Windows lifecycle smoke check passed. Physical mouse interaction with another window still needs an interactive check.
- Kept the browser on top while Ctrl+M is active and restored its previous stacking state on exit. Lint, type checks, all 41 tests and the Windows smoke check for focus loss and stacking restoration passed.
- Added a persistent Windows taskbar toggle in Appearance. Existing settings default to showing the taskbar button. Lint, type checks, all 41 tests and the Windows smoke checks for setting changes and opacity shortcuts passed.
- Hardened Page Up and Page Down shortcut matching and show opacity feedback at both limits. Added customizable Alt+Page Up and Alt+Page Down for scrolling the active website. Lint, type checks, all 41 tests and the Windows smoke test using Chromium key events passed.
- Changed the opacity and website scrolling defaults to letter keys. Saved Page-key defaults migrate automatically and remain secondary bindings when available. Lint, type checks, all 42 tests, and source and packaged Windows shortcut smoke checks passed.
- Grouped the in-app shortcut list into window controls, browsing, and assistant and screenshots. The Windows smoke check verifies that every editable binding shown in the app matches its current configured value. Lint, type checks, and all 42 tests passed.
- Added opt-in Gemini replies from Google Meet tab audio, screenshot submission via Ctrl+Enter, and adjustable reply fonts via Ctrl+Alt+Up/Down. Lint, type checks, 44 tests and Windows smoke checks with synthetic tab audio and local Gemini fixtures passed. The assistant check covered stop, reactivation, rendered font changes, image submission and follow-up context.

- Added Windows output, microphone and mixed input to the consent-based listener. Ctrl+Enter supports selecting a window, optional Windows-wide registration, and coding-specific guidance. Lint, type checks, 44 tests and Windows assistant smoke checks passed, including synthetic tab and microphone input, shortcut registration and coding prompt delivery.

- Licensing API. Added an isolated Express service, PostgreSQL migration, single administrator sessions and device-bound verification. Local PostgreSQL tests covered concurrent activation, invalid, expired and revoked keys, reset, reactivation, rate limiting, CSRF and logout.

- Added the Express-served React dashboard for administrator sign-in, generation, one-time copy, search and license management. Type checks, lint, production build, static serving and PostgreSQL API tests passed.

## Windows release artifact

- Installer at `out/make/squirrel.windows/x64/Papa Browser Setup.exe`.
- SHA-256 `A75BEEBC4BF55F55B24209EDFBFA4D44E0DB6B534812799FCFA788178E5D42E3`.
- Rebuilt with the letter-key shortcuts. The packaged executable passed the Windows shortcut smoke check. The installer was built without installing over the existing Windows installation.

## Pending

- Verify Windows loopback and mixed input with real devices, plus an authorized live Gemini session. Automatic replies use speech segments, with live interim transcripts still pending.
- Verify the native window picker and clipboard paste interactively on Windows. The active-tab capture button remains covered by the desktop smoke check.
- Verify authenticated ChatGPT sign-in and live text, image and transcription requests using authorized accounts or provider API keys.

## Known issues

- The sandbox inherits Electron's Node-only launch mode. Windows desktop smoke checks run in a process with that environment variable removed and authorized desktop access.
- The Windows installer is unsigned.
- The runtime npm audit reported zero findings. Six moderate findings remain in the Squirrel build-only dependency tree without a compatible npm fix.
