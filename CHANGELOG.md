# Changelog

All notable changes to **ComfyNode Sentinel** are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [0.7.1] - 2026-12-04

### Added
- **Desktop App Installation Wizard (`src-tauri/tauri.conf.json`, `LICENSE`, `src-tauri/icons/nsis-*.bmp`)**:
  - Added MIT `LICENSE` and configured Tauri v2 `bundle.licenseFile`, `bundle.publisher`, `bundle.category`, `bundle.shortDescription`, and `bundle.windows.nsis` (`installMode: "both"`, `installerIcon`, `headerImage`, `sidebarImage`, `startMenuFolder`) + `bundle.windows.wix`.
  - Updated `matchPlatformReleaseAsset` in `lib/tauri-bridge.ts` to prefer `-setup.exe` (NSIS Installation Wizard) on Windows.

---

## [0.7.0] - 2026-12-04

### Added
- **Binary Header Model Classification (`lib/model-classifier.ts`, `app/api/models/scan/route.ts`)**:
  - Inspects `.safetensors` JSON headers (metadata + tensor keys/shapes) and `.gguf` headers (capped at 512 KB / 64 KB) to accurately classify `SDXL` (including Pony/Illustrious/NoobAI), `SD1.5`, `SD2.1`, `SD3`, `Flux.1`, `HunyuanVideo`, `Wan2.1`, `Qwen` (including `2509`/`2512`/`Qwen2.5`), `Upscaler`, `VAE`, and `TextEncoder`.
  - Expanded model scanning to `unet`, `diffusion_models`, `clip`, and `text_encoders` (plus symlinked subdirectories), and added `Wan2.1`, `Qwen`, and `SD2.1` presets to the Pre-flight VRAM Estimator.
- **Sequential Pip Queue Clear & Remove (`components/views/TerminalRunnerView.tsx`, `app/page.tsx`)**:
  - Added a **Clear** button to remove all non-running pip jobs and per-row remove buttons.
- **Browse, Updates, Pre-Flight, Inspector & Health Doctor Enhancements**:
  - Added `IntersectionObserver` autoload on scroll (60-card chunks), dynamic synced categories, Installed/Not Installed filter, and Stars/Name sorting to **Install & Browse** (`RegistryView`).
  - Added repository search & status filter (`All`, `Updates Available`, `Up to date`, `No .git`) to **Node Updates & Rollback**.
  - Wired synced 6,055+ ComfyUI-Manager nodes and expanded ComfyUI core built-in node detection in **Missing Nodes / Pre-Flight** (`ProfilesView`), plus **Copy Missing List** and object URL cleanup.
  - Added **Copy Folder** (`custom_nodes/<folder>`) in `InspectorView`, **Copy Report** (Markdown) in `HealthDoctorView`, and **Copy Traceback** in `TerminalRunnerView`.

### Fixed
- **ComfyUI Loading Output Color (`lib/comfy-process.ts`, `components/ConsoleDrawer.tsx`, `components/views/TerminalRunnerView.tsx`)**:
  - Classified normal ComfyUI startup/model-loading `stderr` output as `stdout` (`text-slate-100` white) while keeping actual errors and tracebacks red.
- **Symlink Duplicate False-Positives (`app/api/models/scan/route.ts`, `lib/model-manager.ts`)**:
  - Excluded symlinks from duplicate hash grouping.
- **Tauri External Links (`components/views/RegistryView.tsx`, `components/views/InspectorView.tsx`)**:
  - Switched GitHub links to `nativeOpenExternalUrl` so they open in the OS browser inside Tauri v2 desktop builds.

---

## [0.6.3] - 2026-11-20

### Fixed
- **Custom Node Update Detection (`app/api/nodes/action/route.ts`)**:
  - Passed `-c safe.directory=*` and `GIT_TERMINAL_PROMPT=0` to `git` in `check_updates` and `update` to prevent silent failures on Windows-owned repositories.
  - Added `git ls-remote origin` cross-checking (with `git merge-base --is-ancestor` guard) for shallow `--depth 1`, detached `HEAD`, and untracked custom node clones.
  - Added a `git pull origin <branch>` fallback when `git pull` has no upstream tracking branch configured.

---

## [0.6.2] - 2026-11-18

### Changed
- **Refactored Model Storage & VRAM Studio (`components/views/ModelsView.tsx`, `components/views/models/*`)**:
  - Split the monolithic `ModelsView` into 5 focused sub-components (`ModelDownloaderPanel`, `ExtraModelPathsPanel`, `DuplicateGroupsPanel`, `ModelInventoryTable`, `VramEstimatorPanel`) with model inventory search, empty-state handling, and per-group deduplication loading states.

### Fixed
- **Persistent Settings & ComfyUI Root (`src-tauri/src/lib.rs`, `app/api/state/route.ts`, `app/page.tsx`)**:
  - Preferred a stable localhost port (`127.0.0.1:47321`, falling back to `:0` if occupied) so WebView `localStorage` survives restarts, and added durable disk-backed persistence in `~/.comfynode-sentinel/state.json` via `/api/state`.
- **Complete Custom Node & Update Discovery (`app/api/nodes/scan/route.ts`, `app/api/nodes/action/route.ts`, `components/views/RegistryView.tsx`)**:
  - Followed symlinked/junctioned custom node folders during scans and update checks, added `origin/<branch>` / `origin/HEAD` / `origin/main` / `origin/master` fallbacks when `@{u}` is unset, increased `git fetch` timeout to 30s, and labeled non-git folders with `No .git`.

---

## [0.6.1] - 2026-11-17

### Fixed
- **Desktop App Updater & External Links (`src-tauri/src/lib.rs`, `lib/tauri-bridge.ts`, `components/AppUpdaterModal.tsx`, `components/views/SettingsView.tsx`)**:
  - Added the `open_external_url` Tauri v2 IPC command (`http://`/`https://` validated) and `nativeOpenExternalUrl` bridge so installer download and GitHub Release buttons open in the OS browser instead of being blocked by WebView2 `target="_blank"`.
  - Added error handling around `installAndRelaunch` and auto-check on opening `AppUpdaterModal`.

### Docs
- Updated `README.md` to document the **ComfyUI Updater** tab, real-time progress streaming, and `open_external_url` desktop integration.

---

## [0.6.0] - 2026-11-17

### Added
- **ComfyUI Core Updater (`ComfyUI Updater` tab above `Frontend`)**:
  - Inspect ComfyUI core version/tag, branch, short commit hash, detached `HEAD` state, dirty working tree status, and incoming upstream commits.
  - Pull upstream updates (`git pull --ff-only --progress`), switch/roll back to any ComfyUI GitHub release tag (`git checkout <ref> --progress`), and opt in to syncing core `requirements.txt` via the sequential FIFO Pip Queue & Torch Shield.
- **Model Downloader & Extra Model Paths**:
  - Direct streaming model downloads (`POST /api/models/download`) with progress tracking and `extra_model_paths.yaml` management (`POST /api/environment/extra-paths`).
- **Diagnostics Bundle Export**:
  - Export redaction-safe diagnostics bundles (`lib/diagnostics-bundle.ts`) from Terminal & Diagnostics.

### Fixed
- **Real-Time Progress Bars**:
  - Streamed NDJSON per-repository progress during `Check Updates` (`app/api/nodes/action/route.ts`, `RegistryView`), `git --progress` transfer percentages during ComfyUI Core updates, `@tauri-apps/plugin-updater` byte progress in `AppUpdaterModal`, and initial `0%` / indeterminate handling for model downloads.
- **Community Registry Installed Badges (`lib/registry-match.ts`)**:
  - Fixed **Installed** / **Installed (Disabled)** badge matching on `Install & Browse` cards to normalize SSH/HTTP/HTTPS/trailing-slash Git URLs and fall back to folder name matching.

---

## [0.5.1] - 2026-11-16

### Fixed
- **Release & Updater Version Check (`lib/tauri-bridge.ts`, `components/AppUpdaterModal.tsx`)**:
  - Replaced string inequality (`latest !== currentVersion`) with semver comparison so newer local/pre-release builds are not falsely prompted to downgrade to an older GitHub Release.
  - Added a **View Release on GitHub** fallback button in `AppUpdaterModal` when no OS-matched installer asset is attached.

---

## [0.5.0] - 2026-11-16

### Added
- **ComfyUI Frontend Version Manager (`Frontend` tab)**:
  - Inspect the installed `comfyui-frontend-package` version, browse released PyPI versions, and 1-click install, update, or roll back to any release.
- **Crash & Traceback Doctor (`lib/crash-doctor.ts`)**:
  - Automatically parses ComfyUI startup/runtime logs (`IMPORT FAILED`, `ModuleNotFoundError`, `custom_nodes/<folder>` tracebacks, CUDA OOM) with 1-click pip module installation and node disabling.
- **Per-Instance Launch Flags & ComfyUI Core Updater**:
  - Configure CLI launch flags (`--lowvram`, `--highvram`, `--fast`, `--preview-method auto`, `--listen 0.0.0.0`, custom args) per ComfyUI instance, plus check and update ComfyUI core (`git pull --ff-only`) from Settings.
- **Workflow Missing-Model Resolver**:
  - Extract referenced checkpoints, LoRAs, ControlNets, VAEs, UNETs, and CLIPs from `.png` / `.json` workflows and cross-reference them against local `models/`.
- **Workspace Rules & Skills**:
  - Added `AGENTS.md` and `.agents/skills/` engineering and release runbooks.

### Fixed
- **Updates Tab Persistence**: Updating a single custom node no longer clears update badges for all other checked nodes during the post-update rescan.
- **Install & Browse Cards**: Added an **Installed** pill badge and highlight border to installed node cards.

---

## [0.4.0] - 2026-11-13

### Added
- **Multi-Instance ComfyUI Manager**:
  - Register, name, switch, and remove multiple ComfyUI installations (per-instance root, Python binary, and server port) via a Header quick-switcher and a Settings instance manager, with automatic migration from existing settings.
  - Launch/status/Open UI controls now follow the per-instance port.
- **System Tray & Minimize-to-Tray (Tauri v2)**:
  - Tray icon with Show / Hide to Tray / Quit, left-click toggle, and a **Minimize to System Tray on Close** preference.
- **In-App Update Check**:
  - Added `tauri-plugin-updater` and `tauri-plugin-process` with a **Check Updates** control in Settings and a GitHub Releases API fallback.
- **macOS CI Builds**:
  - Added `aarch64-apple-darwin` and `x86_64-apple-darwin` targets to the GitHub release workflow.

### Fixed
- **GitLab CI**: Disabled updater artifact signing by default (`createUpdaterArtifacts: false`) so Linux packaging no longer fails without `TAURI_SIGNING_PRIVATE_KEY`.

---

## [0.3.0] - 2026-11-13

### Added
- **Native Folder & Binary Picker (`tauri-plugin-dialog`)**:
  - Added **Browse…** buttons in `OnboardingCard` and `SettingsView` to select the ComfyUI root directory and Python executable via native OS dialogs in desktop mode.
- **Managed ComfyUI Process Lifecycle (`/api/comfy/process`)**:
  - Added detached background ComfyUI process management with PID tracking, port `8188` TCP readiness detection, **Stop** / **Restart** / **Open UI** controls in `Header`, and live stdout/stderr log tailing.
- **Python `pip` Snapshot & Drift Diff (`/api/env/pip-snapshot`)**:
  - Added **Pip Snapshot & Drift** sub-tab in `HealthDoctorView` to capture baseline `pip list --format=json` snapshots and highlight added, removed, and changed packages (with critical ML package badges).
- **Live ComfyUI-Manager Registry Sync (`/api/registry/sync`)**:
  - Added **Sync Registry** in `RegistryView` to fetch and cache upstream `custom-node-list.json` and `extension-node-map.json` with offline fallback.
- **Bundled Node.js Sidecar (`externalBin`) & Linux CI Packaging**:
  - Updated `scripts/prepare-desktop.mjs`, `src-tauri/tauri.conf.json`, and `src-tauri/src/lib.rs` to bundle the Node.js runtime sidecar directly inside desktop installers, making `.deb`, `.rpm`, `.AppImage`, and Windows installers self-contained.
  - Added GitHub Actions (`.github/workflows/release.yml`) and GitLab CI/CD (`.gitlab-ci.yml`) pipelines for Linux and Windows release artifacts.
  - Added `~` / `~/...` home directory expansion (`expandHomeDir`) and `~/ComfyUI` quick-path preset for Linux/macOS onboarding.
- **API Route Integration Tests**:
  - Added `tests/api-routes.test.ts` and `tests/pip-snapshot.test.ts` verifying environment validation, node scanning/actions, model duplicate hashing, and `pip` drift diffing.

---

## [0.2.0] - 2026-11-13

### Added
- **Desktop App Shell & Official Branding**:
  - Redesigned UI into a desktop app shell with a `48px` top utility bar (`Header`), `220px` grouped navigation rail (`Sidebar`), first-run onboarding card, collapsible Inspector storage charts, non-blocking toast notifications, and a quick-peek Console drawer.
  - Added the official **Sentinel Node Shield** app icon across web (`app/icon.svg`, `public/logo.svg`, `components/SentinelLogo.tsx`) and Tauri desktop (`src-tauri/icons/`).
  - Added version badges (`v0.2.0`) in the header and sidebar sourced from `package.json`.
- **Standalone Tauri v2 Desktop Packaging**:
  - Added `npm run tauri:dev` and `npm run tauri:build` scripts, `scripts/prepare-desktop.mjs`, and `src-tauri/loading/index.html` to bundle Next.js standalone output into `.msi` and `-setup.exe` Windows installers.
- **Dedicated Updates & Rollback View**:
  - Added a dedicated Updates & Rollback sub-tab with per-node status, single-node/batch `git pull`, `Last Updated` column, and a live progress bar during repository checks and updates.

### Changed & Improved
- **Real Backend APIs & Performance**:
  - Replaced mock data with real `/api/environment`, `/api/nodes/scan`, `/api/nodes/action`, `/api/models/scan`, `/api/models/deduplicate`, and `/api/exec` routes.
  - Parallelized git update checks, capped terminal log storage, memoized the Health Doctor linter, and removed the duplicate Updates sub-tab inside Install & Browse.
- **Status Bar Cleanup**:
  - Removed the active `Profile:` indicator from the bottom status bar (`components/StatusBar.tsx`).

### Security
- Resolved all 11 `npm audit` vulnerabilities (10 moderate, 1 high) via `postcss` update and `package.json` `overrides` (`minimatch`, `postcss`, `postcss-selector-parser`) with 0 remaining vulnerabilities.

---

## [1.2.0] - 2026-11-12

### Added
- **Interactive Category Composition Mini Pie Chart (`InspectorView`)**:
  - Added custom SVG vector donut chart visualizing installed custom nodes by `category`.
  - Added **Count** vs **Size (MB)** metric toggle to inspect ecosystem balance by either repository count or disk space footprint.
  - Added dynamic donut-core hover telemetry displaying exact percentage share, category name, and node count / MB size.
  - Added bidirectional click-to-filter synchronization between pie slices, category legend cards, and the main node inventory table.
- **Header Storage Usage Summary Component (`InspectorView`)**:
  - Added dedicated header badge summing `sizeMb` across all installed repositories with automatic `MB` / `GB` unit scaling.
- **Project Rules, Agent Skill & Documentation Suite**:
  - Added `/RULES.md` (`/generate-rules`) defining architectural invariants, React 19 purity standards, and ComfyUI domain safety rules.
  - Added `/SKILL.md` (`/generate-skill`) providing structured agent instructions for extending ComfyNode Sentinel.
  - Added `/DOCUMENTATION.md`, `/CHANGELOG.md`, and `/TODO.md` alongside in-app tabs in `DocsView` with copy and download support.

---

## [1.1.0] - 2026-11-12

### Added
- **Inspector KPI Strip & Disk Space Bar Chart (`InspectorView`)**:
  - Added 4-column executive KPI strip tracking Total Storage Footprint, Installed Repositories, Health Compliance, and Pending Updates.
  - Added ranked horizontal Disk Space Usage per Repository mini bar chart with **Top 5** vs **All** toggle.
- **In-App Documentation & Progress Console (`DocsView`)**:
  - Added interactive phase progress cards linking directly to each operational console.
  - Added Tauri v2 Rust IPC command reference and `comfy-lock.json` schema documentation.

### Fixed
- **React 19 Compiler & ESLint Purity Compliance**:
  - Refactored state hydration in `app/page.tsx` to use lazy `useState` initializers and `useSyncExternalStore`.
  - Moved queue ID generation (`createQueueId`) to module scope to satisfy `react-hooks/purity`.
  - Derived `shieldActivePendingItem` directly from `pipQueue` in `TerminalRunnerView.tsx` to eliminate cascading `useEffect` state updates.

---

## [1.0.0] - 2026-11-11

### Added
- **Phase 0 — Scaffolding & Environment Setup Wizard (`SettingsView`)**:
  - ComfyUI root path validator (`main.py` and `custom_nodes/` verification).
  - Multi-tier Python binary detector (`python_embeded/python.exe`, `venv`, system `PATH`) with manual override.
- **Phase 1 — Local Inspector (`InspectorView`)**:
  - Installed custom node table with Git origin, branch, commit hash copy, and status badges.
  - Instant atomic state toggling (`<Folder>` $\leftrightarrow$ `<Folder>.disabled`) and recoverable Trash Bin quarantine.
- **Phase 2 — Command Runner & "Torch Shield" (`TerminalRunnerView`)**:
  - Real-time PTY log output terminal with process abort controls.
  - Single-worker sequential FIFO `pip` installation queue.
  - Interactive **Torch Shield** intercepting `torch`, `torchvision`, `torchaudio`, and `xformers` overwrites in `requirements.txt`.
- **Phase 3 — Multi-Channel Ingestion (`RegistryView`)**:
  - Curated ComfyUI community registry browser with live search and category filtering.
  - Direct Git URL clone modal and batch `nodes.txt` URL importer with deduplication.
- **Phase 4 — Portability & Lockfile Engine (`LockfileView`)**:
  - `comfy-lock.json` and `urls.txt` exporters.
  - 3-way reconciliation diff engine comparing imported lockfiles against local nodes.
- **Phase 5 — Virtual Aliases & "Health Doctor" (`HealthDoctorView`)**:
  - Virtual display name overrides (`aliases.json`) and batch Folder Normalizer (`ComfyUI-[Name]`).
  - Static Python AST/regex linter and 1-click auto-patcher for hardcoded imports and Windows backslash paths.
- **Phase 6 — Workspace Profiles & Pre-Flight Workflow Inspector (`ProfilesView`)**:
  - Instant workspace profile switcher (*Flux Dev*, *Video & AnimateDiff*, *SDXL Production*, *Minimal Core*).
  - In-browser binary PNG chunk parser (`tEXt`/`iTXt`) and `.json` workflow dependency resolver.
- **Phase 7 — Packaging & Multi-Platform Issue Exporters (`ExportModal`, `RoadmapView`)**:
  - Interactive Phase 0–7 engineering checklist with custom task creation.
  - Automated exporters for **GitHub CLI (`.sh`)**, **Linear (`.csv`)**, and **Notion / GitHub Markdown (`.md`)**.
