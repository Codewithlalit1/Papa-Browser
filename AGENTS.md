# Papa Browser development instructions

- Read `SPECIFICATION.md`, `ARCHITECTURE.md`, `IMPLEMENTATION_PLAN.md`, and `PROGRESS.md` before starting a milestone. Use the existing Git history when resuming.
- Keep TypeScript strict. Keep domain logic, Electron adapters, and React UI responsibilities in their own modules. Prefer a few concrete functions over unused abstractions. Comment non-obvious resource lifetimes and security boundaries.
- Keep privileged operations in main. Give only the trusted shell a narrowly scoped preload, validate IPC at the receiving end, and keep website views sandboxed. Retain Chromium certificate validation and web security.
- Store provider keys using Electron safe storage. Exclude keys, logs with sensitive content, local browser data, signing material, and generated installers from Git. Keep screenshots and audio in memory. Require a visible, explicit user action for capture and provider submission.
- For each milestone, implement its acceptance criteria, run relevant tests and the available lint and type checks, fix failures, and update `PROGRESS.md` before committing. Create one meaningful commit for the working increment. Push each verified commit in order to the configured origin when access permits. Record environmental blockers and verification gaps accurately.
- Use the reference as a behavioral reference and retain its GPL-3.0 attribution in `FEATURE_COMPARISON.md`. Use original project code, wording, and assets.
