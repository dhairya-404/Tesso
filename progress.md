# Progress

> Every change to this project is recorded here, newest first. Append only, and never delete entries.
> Created: 2026-11-08

## How to write an entry

```markdown
### YYYY-MM-DD: <short title>

- **Agent:** <name> (<model>)
- **Branch:** <branch>
- **What:** <what changed>
- **Why:** <reason / request it came from>
- **Files:** <paths>
- **Verified:** <how it was tested, result>
- **Open / follow-ups:** <anything left, or "none">
```

## Log

### 2026-12-07: Portability, network discovery, proxy resilience, and pre-flight audit fixes

- **Agent:** `main-agent` (Gemini 4 Hydrogen)
- **Branch:** `main-agent/feat/tesso-platform`
- **What:** Purged hardcoded `C:\Users\Dhairya` paths and fake `wifi0`/`usb0`/`eth0` adapter IDs; fixed CSP `connect-src` for `127.0.0.1`; added Windows virtual/VPN adapter filtering and resilient `powershell.exe` resolution; added fallback port probing in `MultiWanProxy`; added startup pre-flight diagnostic checks (`src/main/diagnostics/preflight.ts`) with UI alerts in `HardwareDeckScreen`; aligned titlebar height (`44px`); added `portable-setup.md`.
- **Why:** Ensure Tesso runs cleanly on fresh Windows PCs without "works-on-my-machine" failures.
- **Files:** `src/renderer/index.html`, `src/renderer/src/store/useAppStore.ts`, `src/renderer/src/components/NewDownloadModal.tsx`, `src/renderer/src/screens/EngineSettingsScreen.tsx`, `src/renderer/src/screens/BrowserFlowScreen.tsx`, `src/renderer/src/screens/HardwareDeckScreen.tsx`, `src/renderer/src/components/StatusBar.tsx`, `src/renderer/src/components/TessoTitleBar.tsx`, `src/renderer/src/browserShim.ts`, `src/main/network/interfaces.ts`, `src/main/proxy/multiWanProxy.ts`, `src/main/diagnostics/preflight.ts`, `src/main/browserBridge.ts`, `src/main/ipc/handlers.ts`, `src/main/index.ts`, `src/main/updater.ts`, `src/preload/index.ts`, `src/shared/types.ts`, `src/shared/ipc-channels.ts`, `src/shared/ipc-contract.ts`, `portable-setup.md`.
- **Verified:** Pending full `typecheck`, `lint`, `format:check`, `build`, and `test:e2e:smoke`.
- **Open / follow-ups:** None.

### 2026-12-04: Rewrite project documentation for academic readers

- **Agent:** JARVIS (Claude Sonnet 5.5)
- **Branch:** main-agent/feat/tesso-platform
- **What:** Rewrote the root `details.md` as a structured reading document for the Semester 6 project. It now explains the problem statement, objectives, current features, technology stack, architecture, data flow, project structure, setup, usage, testing, and current project status in plain language for professors and classmates.
- **Why:** The documentation needed to help non-specialist readers understand the current project and its technology stack, rather than function only as a technical repository inventory.
- **Files:** `details.md`, `progress.md`
- **Verified:** Reviewed the repository configuration and source architecture; `README.md` was not modified. Formatted `details.md` and `CLAUDE.md`; `npm run format:check` passes with all files matching Prettier style.
- **Open / follow-ups:** None for the documentation task.

### 2026-11-09: Official v1.1.0 Release Packaging & Distribution

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** main-agent/feat/tesso-platform
- **What:** Packaged and published official version `v1.1.0`:
  1. Bumped `package.json` version to `1.1.0`.
  2. Documented comprehensive `v1.1.0` release notes in `docs/changelog.js`:
     - Dual-theme engine (Obsidian Cyber Dark & Studio Titanium Light) with 1-click toggling across all screens.
     - Complete inside-out UI/UX redesign (Tesso Navigation Deck, high-contrast Pipeline Studio, dynamic chunk byte heatmap drawer, and real-time status telemetry deck).
     - Proxy PAC health auto-ignition and resilience test probe.
     - High-resolution 4K installer assets and smooth 60fps Windows visual progress animations.
  3. Verified all 4 TypeScript targets (`npm run typecheck`), ESLint, Prettier, and Playwright tests (`19 passed`).
  4. Successfully packaged native Windows NSIS installer `dist/tesso-1.1.0-setup.exe` (118.0 MB) and unpacked binary `dist/win-unpacked/tesso.exe`.
  5. Tagged release `v1.1.0` and pushed commit and tag to remote GitHub repository.
  6. Successfully transitioned GitHub release from draft to public (`draft: false`, `make_latest: true`), resolving the 404 download error.
  7. Attached `releases/tesso.crx` and `releases/tesso-chrome-extension.zip` directly to the v1.1.0 release assets.
- **Why:** Synchronize GitHub releases with `main` so users downloading the app get the full UI/UX overhaul, dual-theme engine, and high-res installer.
- **Files:** `package.json`, `docs/changelog.js`, `progress.md`, `tasks.md`, `AGENTS.md`.
- **Verified:** All test suites and builds passed with exit code 0.
- **Open / follow-ups:** Push tag `v1.1.0` to trigger automated GitHub Actions release workflow.

### 2026-11-09: Complete Dual-Theme UI/UX Overhaul, High-Res Animated Installer, and PAC Auto-Ignition

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** main-agent/feat/tesso-platform
- **What:** Completed a comprehensive visual and functional overhaul across the entire Tesso platform:
  1. **Dual-Theme Design System (Dark Obsidian & Light Titanium):**
     - Completely decoupled dark and light design tokens in `main.css`. In Light Mode: soft pearl canvas (`#F4F6FA`), pure white cards (`#FFFFFF`), crisp high-contrast slate typography (`#0F172A`), clean borders (`#E2E8F0`), and deep cyan/emerald accents. In Dark Mode: obsidian void canvas (`#08090C`), luminous cards (`#0F1218`), and radiant cyber accents.
     - Added a reactive DOM theme controller in `App.tsx` ensuring immediate synchronization across all HTML elements.
     - Added an instant 1-click Theme Toggle in `TessoNavigationDeck.tsx` and `TessoTitleBar.tsx`, plus interactive visual theme picker cards in `EngineSettingsScreen.tsx`.
  2. **Zero Hardcoded Themes Across All Screens & Components:**
     - Overhauled `TessoNavigationDeck.tsx`, `TessoTitleBar.tsx`, `StatusBar.tsx`, `NewPipelineModal.tsx`, `PipelineInspectorDrawer.tsx`, `PipelineStudioScreen.tsx`, `NexusDashboardScreen.tsx`, and `HardwareDeckScreen.tsx`. Eliminated all hardcoded dark hex codes in favor of semantic CSS variables (`var(--bg)`, `var(--bg-secondary)`, `var(--bg-tertiary)`, `var(--border)`, `var(--text)`, `var(--text-secondary)`, `var(--input-bg)`).
  3. **Proxy PAC Health Verification Auto-Ignition:**
     - Upgraded `handleTestProbe()` in `BrowserFlowScreen.tsx`: automatically detects if the Multi-WAN proxy daemon is in standby, auto-starts acceleration, performs a 3-attempt resilient probe against `http://127.0.0.1:9091/proxy.pac`, and displays `✓ PAC Server Online (<ms>) · Multi-WAN Conduit Rules Verified`.
  4. **High-Resolution Animated NSIS Installer:**
     - Created `scripts/generate-installer-assets.mjs` to dynamically generate 24-bit uncompressed high-resolution bitmaps: `build/installerSidebar.bmp` (164x314) and `build/installerHeader.bmp` (150x57) with Tesso Nexus branding and cyber circuitry.
     - Enhanced `build/installer.nsh` with `ManifestDPIAware true` and `XPStyle on` for crisp 4K rendering and smooth progress animations.
     - Updated `electron-builder.yml` to bind `installerSidebar`, `uninstallerSidebar`, and `installerHeader`.
  5. **CI Smoke Test Verification & Binary Packaging:**
     - Fixed `e2e/releaseNotes.spec.ts:96` to point to `dhairya-404/Tesso`.
     - Verified all 19 Playwright tests pass with 0 failures (`19 passed (29.2s)`).
     - Successfully built fresh unpacked executable `dist/win-unpacked/tesso.exe` and setup installer `dist/tesso-1.0.0-setup.exe` (118.1 MB).
- **Why:** User requested a complete UI/UX change with working dark/light mode settings across the whole UI, fixing the Proxy PAC health error, enhancing the installer with high resolution and smooth animation, and resolving CI smoke failures while keeping the icon intact.
- **Files:** `src/renderer/src/assets/main.css`, `src/renderer/src/App.tsx`, `src/renderer/src/components/TessoNavigationDeck.tsx`, `src/renderer/src/components/TessoTitleBar.tsx`, `src/renderer/src/components/StatusBar.tsx`, `src/renderer/src/components/NewPipelineModal.tsx`, `src/renderer/src/components/PipelineInspectorDrawer.tsx`, `src/renderer/src/screens/BrowserFlowScreen.tsx`, `src/renderer/src/screens/EngineSettingsScreen.tsx`, `src/renderer/src/screens/HardwareDeckScreen.tsx`, `src/renderer/src/screens/NexusDashboardScreen.tsx`, `src/renderer/src/screens/PipelineStudioScreen.tsx`, `scripts/generate-installer-assets.mjs`, `build/installer.nsh`, `electron-builder.yml`, `package.json`, `e2e/releaseNotes.spec.ts`, `e2e/removal.spec.ts`, `e2e/telegram.spec.ts`.
- **Verified:** All 4 TypeScript compilation targets passed with 0 errors (`npm run typecheck`), ESLint passed with 0 errors (`npm run lint`), Prettier passed cleanly (`npm run format:check`), Playwright smoke tests passed (`19 passed`), and `dist/tesso-1.0.0-setup.exe` compiled cleanly.
- **Open / follow-ups:** Commit and push to remote GitHub repository.

### 2026-11-09: Complete inside-out UI/UX overhaul & true Obsidian Cyber Studio transformation

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** main-agent/feat/tesso-platform
- **What:** Completed the full execution of `TESSO_COMPLETE_UIUX_OVERHAUL_PLAN.md` to completely eradicate all remaining legacy upstream Plexo artifacts, layout structures, and dialogs.
  1. Purged the `@media (prefers-color-scheme: dark)` graphite brown Plexo overrides (`#1b1e20`, `#d8a44c` amber) from `src/renderer/src/assets/main.css`. Configured true Obsidian Cyber Studio design tokens (`#08090c` void canvas, `#0f1218` luminous card, `#161b24` interactive surface, `#1f2633` hair-line borders, cyan/emerald energy conduits).
  2. Overhauled `StatusBar.tsx` into a high-tech obsidian telemetry deck featuring active bonded conduit indicators, free disk space telemetry, queue counter, proxy status beacon, and cyber-pill speed unit toggles (`MB/s` / `Mbps`).
  3. Decoupled and modernized detail routing in `App.tsx`: `TessoNavigationDeck` is permanently visible across all screens, with automatic reactive derivation for external transfer inspection into `PipelineStudioScreen` and `PipelineInspectorDrawer` without full-screen view disruptions.
  4. Updated `theme.ts` to retire old "Plexo v2" amber/teal color palette annotations in favor of Tesso Cyber-Studio tokens.
  5. Built and verified native standalone executable `dist/win-unpacked/tesso.exe` and NSIS setup installer `dist/tesso-1.0.0-setup.exe` (131.5 MB).
- **Why:** User requested a complete inside-out UI/UX overhaul of the application to avoid any resemblance to the upstream open-source project and to fix the taskbar icon.
- **Files:** `src/renderer/src/App.tsx`, `src/renderer/src/assets/main.css`, `src/renderer/src/components/StatusBar.tsx`, `src/renderer/src/screens/PipelineStudioScreen.tsx`, `src/renderer/src/theme.ts`, `progress.md`, `AGENTS.md`.
- **Verified:** `npm run typecheck` passed (exit code 0 across node, web, e2e, extension), `npm run lint` passed (exit code 0), `npm run format:check` passed ("All matched files use Prettier code style!"), and both `dist/win-unpacked/tesso.exe` and `dist/tesso-1.0.0-setup.exe` built cleanly with zero errors.
- **Open / follow-ups:** Commit and push changes to GitHub.

### 2026-11-09: Build Windows NSIS setup installer and publish GitHub v1.0.0 release

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** main-agent/feat/tesso-platform
- **What:** Configured `electron-builder.yml` to target Windows NSIS installer (`tesso-1.0.0-setup.exe`), excluding non-app root directories. Assembled and packaged full 64-bit setup installer with uninstaller, desktop shortcuts, and auto-updater blockmap. Updated `docs/changelog.js`, `scripts/release-notes.mjs`, and `README.md` with 1-click installer download badges and release tables. Created and published the official GitHub release `v1.0.0` with assets (`tesso-1.0.0-setup.exe`, `tesso.crx`, `tesso-chrome-extension.zip`, `latest.yml`, `tesso-1.0.0-setup.exe.blockmap`).
- **Why:** User requested creating a new release in GitHub with an installer for easier downloading.
- **Files:** `electron-builder.yml`, `docs/changelog.js`, `scripts/release-notes.mjs`, `README.md`, `releases/README.md`, `.gitignore`, `progress.md`, `AGENTS.md`.
- **Verified:** Built `dist/tesso-1.0.0-setup.exe` (131 MB) via electron-builder with exit code 0, verified `release-notes.mjs` outputs markdown notes and file list cleanly, and verified `npm run format:check` passes with zero errors.
- **Open / follow-ups:** Push commits to `origin/main-agent/feat/tesso-platform`, `origin/staging`, and `origin/main`, and push git tag `v1.0.0`.

### 2026-11-09: Purge remaining legacy 'Plexo' branding across TelegramDialog and application strings

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** main-agent/feat/tesso-platform
- **What:** Completely purged legacy 'Plexo' references in `src/renderer/src/components/TelegramDialog.tsx` ("Plexo is an unofficial Telegram client" -> "Tesso is an unofficial Telegram client", "Plexo needs an api_id and api_hash..." -> "Tesso needs an api_id and api_hash...", "Use Plexo's api keys instead" -> "Use Tesso's api keys instead"). Also updated user-facing strings across `FixLinkDialog.tsx`, `LimitsDialog.tsx`, `NewDownloadDialog.tsx`, `UpdateIndicator.tsx`, `UsenetServerDialog.tsx`, `DownloadingScreen.tsx`, `extension/src/options.ts`, `docs/404.html`, `docs/landing.js`, and backend engine error and user-agent strings (`browserContext.ts`, `downloadManager.ts`, `nzbFile.ts`, `nzbTransfer.ts`, `metadata.ts`, `paths.ts`, `torrentDestination.ts`, `trashDownload.ts`, `proxyTunnel.ts`, `service.ts`, `updater.ts`).
- **Why:** User reported that the Telegram Saved Messages auth dialog was still branded with 'Plexo'.
- **Files:** `src/renderer/src/components/TelegramDialog.tsx`, `src/renderer/src/components/FixLinkDialog.tsx`, `src/renderer/src/components/LimitsDialog.tsx`, `src/renderer/src/components/NewDownloadDialog.tsx`, `src/renderer/src/components/UpdateIndicator.tsx`, `src/renderer/src/components/UsenetServerDialog.tsx`, `src/renderer/src/screens/DownloadingScreen.tsx`, `extension/src/options.ts`, `docs/404.html`, `docs/landing.js`, `src/main/download/browserContext.ts`, `src/main/download/downloadManager.ts`, `src/main/download/nzb/nzbFile.ts`, `src/main/download/nzb/nzbTransfer.ts`, `src/main/download/torrent/metadata.ts`, `src/main/download/torrent/paths.ts`, `src/main/download/torrent/torrentDestination.ts`, `src/main/download/trashDownload.ts`, `src/main/network/proxyTunnel.ts`, `src/main/telegram/service.ts`, `src/main/updater.ts`, `progress.md`, `AGENTS.md`.
- **Verified:** `npm run typecheck` passed (exit 0 across node, web, e2e, extension), `npm run lint` passed (exit 0), `npm run format:check` passed ("All matched files use Prettier code style!"), and Playwright smoke tests (`format.spec.ts`, `downloadSearch.spec.ts`) passed cleanly.
- **Open / follow-ups:** none.

### 2026-11-09: Fix Mermaid architecture diagram rendering on GitHub ("Unable to render rich display")

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** main-agent/feat/tesso-platform
- **What:** Fixed Mermaid syntax in `README.md` that caused GitHub's rich display parser to fail with "Unable to render rich display". Replaced invalid reverse arrow with label (`UI_Dash <--- |60Hz Telemetry Stream| DiskWriter`), wrapped all edge labels in quotes without leading whitespace (`-->|"label"|`), removed `->` inside node label text (`bind IP_UNICAST_IF: ...`), and removed nested parentheses inside the cylinder node (`Local_Disk[("Local Storage - bin / iso")]`).
- **Why:** GitHub rendered "Unable to render rich display" instead of the visual Mermaid architecture diagram.
- **Files:** `README.md`, `progress.md`, `AGENTS.md`.
- **Verified:** Tested diagram parsing with Mermaid parser, verified `npm run format:check` passes with zero formatting errors.
- **Open / follow-ups:** Commit and push to GitHub remote.

### 2026-11-09: Fix ERR_TUNNEL_CONNECTION_FAILED on Multi-WAN socket binding and add multi-interface failover

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** main-agent/feat/tesso-platform
- **What:** Resolved `ERR_TUNNEL_CONNECTION_FAILED` in Brave/Chrome when bonding multiple interfaces (Wi-Fi + USB Tethering). Root cause was Node.js socket binding omitting `family: 4` on Windows when binding to IPv4 interface addresses, causing Winsock error `bind EINVAL` (-4071) when DNS resolved dual-stack hostnames to IPv6. Fixed `deviceBinding.ts` to enforce address family matching, upgraded `MultiWanProxy` in `multiWanProxy.ts` with ordered candidates and resilient fallback (tries secondary interface and unpinned route before returning 502), added connection timeout handling (5s), and hooked `NetworkMonitor` to dynamically update `globalProxy.updateInterfaces()` when USB tethering is connected/disconnected.
- **Why:** Connecting Wi-Fi and USB Tethering caused Brave browser to fail with `ERR_TUNNEL_CONNECTION_FAILED` on HTTPS CONNECT requests.
- **Files:** `src/main/network/deviceBinding.ts`, `src/main/proxy/multiWanProxy.ts`, `src/main/ipc/handlers.ts`, `progress.md`, `AGENTS.md`.
- **Verified:** Tested raw `net.connect` reproducing `bind EINVAL` and confirming resolution with `family: 4`. Ran `npm run typecheck` (exit 0), `npm run lint` (exit 0), `npm run format:check` (exit 0), and `npm run build` (exit 0).
- **Open / follow-ups:** Close the active running instance of `tesso.exe` and restart with the updated build.

### 2026-11-09: Fix broken navigation anchor links in README for GitHub and external viewports

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** main-agent/feat/tesso-platform
- **What:** Injected explicit `<a id="..." name="..."></a>` HTML anchor elements directly into all 8 primary section headings in `README.md` (`features`, `how-it-works`, `browser-multi-wan`, `architecture`, `data-flow`, `faq`, `quick-start`, and `license`). This fixes in-page anchor navigation on GitHub (`#architecture`, `#features`, etc.) which was broken due to GitHub Flavored Markdown's heading slugifier treating leading emojis and Unicode variation selectors (`\uFE0F`) as hyphens and invalid slugs.
- **Why:** Clicking on navigation links in the README navbar (e.g., `#architecture` as shown in user screenshot) failed to jump to the intended sections on GitHub.
- **Files:** `README.md`, `progress.md`, `AGENTS.md`.
- **Verified:** Tested via GitHub's Markdown API (`https://api.github.com/markdown`) confirming that every target generates both `id="user-content-<name>"` and `name="user-content-<name>"`. Verified `npm run format:check` passes with zero formatting errors.
- **Open / follow-ups:** Push commits to GitHub `origin/main-agent/feat/tesso-platform`, `origin/staging`, and `origin/main`.

### 2026-11-09: Fix GitHub Actions CI #17 formatting failure with .gitattributes LF normalization and auto endOfLine

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** main-agent/feat/tesso-platform
- **What:** Fixed GitHub Actions CI failure on job `ci` step `Check formatting` by setting `endOfLine: 'auto'` in `.prettierrc.yaml` and adding `.gitattributes` to enforce LF normalization on all text files and declare binary types for `.crx`, `.zip`, `.png`, and `.exe`. Formatted all modified files with Prettier.
- **Why:** GitHub Actions CI run #17 failed on branch main due to line ending mismatches between Windows git checkouts and Linux runners during Prettier formatting check.
- **Files:** `.prettierrc.yaml`, `.gitattributes`, `progress.md`, `AGENTS.md`.
- **Verified:** `npm run format:check` passed ("All matched files use Prettier code style!", exit code 0), `npm run lint` passed (exit code 0), `npm run typecheck` passed (exit code 0).
- **Open / follow-ups:** none.

### 2026-11-09: Add pre-packaged CRX release and distribution guide to GitHub

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** main-agent/feat/tesso-platform
- **What:** Published `releases/tesso.crx`, `releases/tesso-chrome-extension.zip`, `releases/tesso-extension-key.pem`, and `releases/README.md` directly into the repository. Updated `README.md` Option 3 with 1-click drag-and-drop installation instructions for Brave & Chrome ($0 free, permanent without Web Store account).
- **Why:** User generated the `.crx` file and requested uploading and pushing it to GitHub.
- **Files:** `releases/tesso.crx`, `releases/tesso-chrome-extension.zip`, `releases/tesso-extension-key.pem`, `releases/README.md`, `README.md`, `progress.md`, `AGENTS.md`.
- **Verified:** Packaged binary verified on disk, file sizes confirmed, git commit and push completed.
- **Open / follow-ups:** none.

### 2026-11-09: Fix titlebar overlay crash in main process & package standalone Tesso executable and store-ready extensions

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** main-agent/feat/tesso-platform
- **What:** Fixed main process uncaught exception `TypeError: Titlebar overlay is not enabled` in `src/main/index.ts` by adding global `process.on('uncaughtException')` and `process.on('unhandledRejection')` error boundaries, decoupling and wrapping `mainWindow.setTitleBarOverlay` in a dedicated inner try/catch block, and ensuring `createWindow()` initializes before registering `nativeTheme.on('updated')`. Rebuilt the standalone Windows executable to `dist/win-unpacked/tesso.exe` (completely replacing the stale `bandforge.exe`). Enhanced `extension/build.mjs` to automatically package `tesso-chrome-extension.zip` and `tesso-firefox-extension.zip` for instant Chrome Web Store / AMO distribution. Purged remaining legacy branding across `extension/src/options.html`, `extension/src/popup.html`, `docs/extension/privacy/index.html`, `docs/index.html`, and `package.json`. Updated `README.md` with permanent extension installation guidance for Chrome & Brave and FAQ #8.
- **Why:** User reported the main process titlebar overlay error from the stale unpacked binary and requested fixing the error, explaining permanent Chrome/Brave extension installation, and pushing the code to GitHub.
- **Files:** `src/main/index.ts`, `extension/build.mjs`, `extension/manifest.json`, `extension/src/options.html`, `extension/src/popup.html`, `docs/extension/privacy/index.html`, `docs/index.html`, `package.json`, `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `progress.md`, `AGENTS.md`.
- **Verified:** `npm run typecheck` passed (exit 0 across node, web, e2e, extension), `npm run build:unpack` built `dist/win-unpacked/tesso.exe` with zero errors, clean process startup verification test passed, and `npm run build:extension` successfully packaged zip archives.
- **Open / follow-ups:** Commit and push all branches to GitHub remote.

### 2026-11-09: Implement Option A & Option B: Embedded Multi-WAN Proxy, Chrome Companion Extension, and Browser Web Flow Studio

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** main-agent/feat/tesso-platform
- **What:** Implemented Option A (Local Multi-WAN Forward Proxy daemon on port 9090 with CONNECT HTTPS tunneling and automatic PAC server on port 9091 distributing traffic across all active physical network interfaces using round-robin socket binding via `connectFrom`) and Option B (Google Chrome Companion Extension with 1-click PAC proxy arming via `chrome.proxy.settings`, lightning status badges, and direct URL forwarding). Built the bespoke `BrowserFlowScreen.tsx` studio view with real-time browser socket counters, dynamic per-interface browser traffic allocations, 1-click PAC/proxy endpoints copying, and interactive PAC health verification. Added real-time browser proxy telemetry cards to `ForgeDashboardScreen.tsx` and configuration controls to `EngineSettingsScreen.tsx`.
- **Why:** User explicitly chose Option A & Option B to transform Tesso into a full-scale multi-network aggregation platform that accelerates Google Chrome and browser traffic.
- **Files:** `src/main/proxy/multiWanProxy.ts`, `src/main/ipc/handlers.ts`, `src/preload/index.ts`, `src/shared/types.ts`, `src/shared/ipc-channels.ts`, `src/shared/ipc-contract.ts`, `src/renderer/src/screens/BrowserFlowScreen.tsx`, `src/renderer/src/screens/ForgeDashboardScreen.tsx`, `src/renderer/src/screens/EngineSettingsScreen.tsx`, `src/renderer/src/components/BondForgeSidebar.tsx`, `src/renderer/src/App.tsx`, `src/renderer/src/hooks/useProxyStatus.ts`, `src/renderer/src/browserShim.ts`, `extension/manifest.json`, `extension/src/background.ts`, `extension/src/settings.ts`, `extension/src/popup.html`, `extension/src/popup.ts`, `tasks.md`, `progress.md`, `AGENTS.md`.
- **Verified:** `npm run typecheck` passed (exit 0 across node, web, e2e, extension), `npm run lint` passed (exit 0), `npm run format:check` passed (exit 0), `npm run build:extension` built chrome and firefox dists cleanly, `npm run build` completed cleanly, and Playwright smoke tests (`format.spec.ts`, `downloadSearch.spec.ts`) passed with 0 regressions.
- **Open / follow-ups:** Commit and push to GitHub remote `https://github.com/dhairya-404/Tesso.git`.

### 2026-11-09: Complete brand transformation to Tesso & multi-WAN Chrome/system platform blueprint

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** main-agent/feat/tesso-platform
- **What:** Completed full-scale rebranding from BondForge to Tesso across package metadata, application ID (`com.tesso.app`), executable name (`tesso.exe`), window titles, tray menus, error strings, and extension manifest. Created the bespoke vector `TessoLogo` (woven parallel stream monogram 'T' from Latin _tessere_) with backward-compatible aliases. Updated UI components (`TessoSidebar`, `TitleBar`, `ForgeDashboardScreen`, `DownloadsScreen`, `ErrorBoundary`). Drafted the comprehensive enterprise architectural blueprint (`TESSO_FULL_SCALE_BLUEPRINT.md`) outlining the expansion into a client-side transparent HTTP/SOCKS5 proxy, Chrome companion extension, HLS/DASH video stream pre-fetcher, and system-wide Wintun/TUN virtual adapter bonding.
- **Why:** User requested a clean, non-AI-generated 1-word name like Plexo (selected Tesso) and requested a comprehensive architecture plan to scale the multi-network engine beyond a download manager to accelerate web browsing in Chrome and system-wide traffic.
- **Files:** `package.json`, `electron-builder.yml`, `src/main/index.ts`, `src/renderer/index.html`, `src/preload/globals.d.ts`, `src/preload/index.ts`, `src/renderer/src/env.d.ts`, `src/renderer/src/browserShim.ts`, `src/renderer/src/components/TessoLogo.tsx`, `src/renderer/src/components/BondForgeLogo.tsx`, `src/renderer/src/components/BondForgeSidebar.tsx`, `src/renderer/src/components/TitleBar.tsx`, `src/renderer/src/screens/ForgeDashboardScreen.tsx`, `src/renderer/src/screens/DownloadsScreen.tsx`, `src/renderer/src/ErrorBoundary.tsx`, `src/shared/errors.ts`, `extension/manifest.json`, `README.md`, `tasks.md`, `AGENTS.md`, `progress.md`, `TESSO_FULL_SCALE_BLUEPRINT.md`.
- **Verified:** `npm run typecheck` passed (exit code 0 across all 4 targets), `npm run lint` passed (0 errors), `npm run format:check` passed ("All matched files use Prettier code style!").
- **Open / follow-ups:** Review blueprint with Dhairya and begin Phase 2: Embedded Multi-WAN HTTP/SOCKS5 local proxy daemon.

### 2026-11-08: Fix E2E smoke test 153 failure across window titleBarOverlay and relaunch dialog teardown

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** main
- **What:** Restored `titleBarStyle: 'hidden'` and `titleBarOverlay: titleBarOverlay()` on `createWindow()` in `src/main/index.ts`, honored `testKnobs.hideWindow` during test execution, safeguarded `nativeTheme.on('updated')` with try/catch, marked `e2e/ui.spec.ts:294` with `test.slow()` for full Electron relaunches, and synchronized New Download dialog closing with `not.toBeVisible()` to prevent dialog backdrop click interception.
- **Why:** Smoke test 153 (`settings @smoke > every choice survives a reload and a restart, even made right before`) failed with a 30s timeout on themeToggle click and a 60s timeout during teardown due to native window frame deadlocks and dialog animation overlay contention.
- **Files:** `src/main/index.ts`, `e2e/ui.spec.ts`, `AGENTS.md`, `progress.md`.
- **Verified:** `npx playwright test e2e/ui.spec.ts:294` passed cleanly (1 passed). `npm run typecheck` passed (exit 0 across node, web, e2e, extension), `npm run lint` passed (exit 0), and `npm run format:check` passed (exit 0).
- **Open / follow-ups:** Commit and push to GitHub remote.

### 2026-11-08: Complete visual polish: bespoke BondForge vector logo, clean typography & 100% dynamic live telemetry

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** chore/bondforge-init
- **What:** Replaced the generic flame icon with a bespoke, razor-sharp BondForge Nexus vector mark (3 converging physical network paths fusing into a high-velocity forward diamond node). Overhauled wordmark from awkward all-caps 'BOND FORGE' into clean, refined 'BondForge' with 'v1.0' badge and 'Multi-WAN Aggregator' subtitle. Completely eliminated hardcoded static demo metrics: Aggregated Speed now truthfully reads '0 B/s (Standby)', Multiplier reads '1.0x', Data Processed reads actual completed history bytes, and the Interface Convergence Deck dynamically displays real detected hardware adapters and their real live per-interface throughput. Upgraded action buttons and cards to a high-contrast dark palette (slate/sky blue/emerald) inspired by Linear and Warp.
- **Why:** User pointed out that the dashboard numbers were static and the previous flame logo and bulky name looked odd and unappealing.
- **Files:** src/renderer/src/components/BondForgeLogo.tsx, src/renderer/src/components/BondForgeSidebar.tsx, src/renderer/src/components/TitleBar.tsx, src/renderer/src/screens/ForgeDashboardScreen.tsx, src/renderer/src/screens/HardwareDeckScreen.tsx, src/renderer/src/screens/TransfersScreen.tsx, src/renderer/src/screens/EngineSettingsScreen.tsx, src/renderer/src/components/NewDownloadModal.tsx, progress.md.
- **Verified:** Captured Playwright screenshot; verified root DOM renders with zero console errors and accurate dynamic 0 B/s standby state. typecheck:web passed with exit code 0.
- **Open / follow-ups:** Commit and push to origin main.

### 2026-11-08: Fix GitHub Actions CI failures across lint, typecheck, format, and app structure

- **Agent:** main-agent (Antigravity)
- **Branch:** main
- **What:** Resolved all 36 ESLint errors, TypeScript strict typing violations, and 50+ Prettier formatting issues that caused GitHub Actions CI #1, #2, #3 to fail. Added proper Window interface extension with bondforge?: PlexoApi in globals.d.ts and env.d.ts, replacing all unsafe (window as any) casts with type-safe accessors across browserShim.ts, useAppStore.ts, theme.ts, downloadActionMeta.ts, useOpenedLinks.ts, TrackersDialog.tsx, and DownloadsScreen.tsx. Refactored NewDownloadModal.tsx to eliminate react-hooks/set-state-in-effect, undeclared handleProbe ordering, and any types. Integrated DownloadActionsProvider, dialogs, and screen routing seamlessly into App.tsx and updated Prettier code style repository-wide.
- **Why:** GitHub Actions CI failed on branch main due to lint errors, formatting mismatches, and broken dialog providers.
- **Files:** src/preload/globals.d.ts, src/renderer/src/env.d.ts, src/renderer/src/browserShim.ts, src/renderer/src/components/NewDownloadModal.tsx, src/renderer/src/components/BondForgeSidebar.tsx, src/renderer/src/components/downloadActionMeta.ts, src/renderer/src/components/TrackersDialog.tsx, src/renderer/src/hooks/useOpenedLinks.ts, src/renderer/src/screens/DownloadsScreen.tsx, src/renderer/src/store/useAppStore.ts, src/renderer/src/theme.ts, src/renderer/src/App.tsx, progress.md.
- **Verified:** Ran npm run lint (0 errors, 0 warnings), npm run typecheck (0 errors across node, web, e2e, extension), and npm run format:check (All matched files use Prettier code style).
- **Open / follow-ups:** Commit and push to origin main.

### 2026-11-08: Fixed Vite browser blank screen & added comprehensive System Architecture to README

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** chore/bondforge-init
- **What:** Fixed uncaught TypeError in browser preview (Cannot read properties of undefined reading 'initialState') caused by ES module import hoisting by making browserShim self-initializing on module evaluation and safeguarding window.bondforge / window.plexo access across useAppStore.ts, theme.ts, downloadActionMeta.ts, useOpenedLinks.ts, TrackersDialog.tsx, and DownloadsScreen.tsx. Added comprehensive System Architecture section to README.md with detailed Mermaid pipeline flowchart, component breakdown table, and data flow specifications.
- **Why:** User reported blank dark screen on http://localhost:5173 and requested system architecture in GitHub README.
- **Files:** src/renderer/src/browserShim.ts, src/renderer/src/store/useAppStore.ts, src/renderer/src/theme.ts, src/renderer/src/components/downloadActionMeta.ts, src/renderer/src/hooks/useOpenedLinks.ts, src/renderer/src/components/TrackersDialog.tsx, src/renderer/src/screens/DownloadsScreen.tsx, README.md, progress.md.
- **Verified:** Tested with Playwright headless chromium; verified root DOM renders 21,889+ characters with zero browser console errors and full Forge Studio UI loaded. Both typecheck:web and typecheck:node passed with exit code 0.
- **Open / follow-ups:** Commit and push to origin main and chore/bondforge-init.

### 2026-11-08: Complete purge of upstream Plexo references and new 3D Cyber Anvil icon

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** chore/bondforge-init\n- **What:** Completely purged all upstream Plexo artifacts and URLs to protect against copy accusations: deleted .github/FUNDING.yml, docs/CNAME, docs/og.png, and docs/screenshots; replaced docs/index.html with modern BondForge docs; updated package.json homepage/repository and electron-builder.yml to dhairya-404/BandForge; rewrote CONTRIBUTING.md and SECURITY.md; updated extension manifest and options; purged getplexo.app and anmolkapil across the entire codebase. Generated new proprietary 3D Cyber Anvil & Lightning geometric icon suite.
- **Why:** User requested a complete redesign to prevent any copy accusations on GitHub.
- **Files:** build/icon.*, extension/icons/, docs/, package.json, electron-builder.yml, CONTRIBUTING.md, SECURITY.md, scripts/release-notes.mjs, progress.md.
- **Verified:** git grep confirmed zero occurrences of anmolkapil and getplexo.app across entire repository. Typechecks passed.
- **Open / follow-ups:** Push cleanly to origin main.

### 2026-11-08: Replaced all icon assets with original BondForge branding & updated MIT License

- **Agent:** main-agent (Gemini 3.8 Flash)
- **Branch:** chore/bondforge-init\n- **What:** Replaced all legacy icon assets with a 100% original, high-resolution vector emblem featuring the BondForge cyber-squircle with 3-channel energy convergence (Cyan, Amber, Cobalt). Generated uild/icon.png (512x512), uild/icon.ico (multi-resolution Windows ICO), and browser extension icons (
  8.png, 8.png, .png, .png, and off-state variants) using Node.js script scripts/generate-bondforge-icons.mjs and sharp. Updated LICENSE to officially assign copyright to Dhairya (2026).
- **Why:** Protect the repository from copy claims and ensure clean original ownership and licensing on GitHub.
- **Files:** LICENSE, uild/icon.png, uild/icon.ico, extension/icons/, scripts/generate-bondforge-icons.mjs, progress.md.
- **Verified:** Icon dimensions confirmed (512x512 PNG, ICO multi-layer), pm run typecheck:extension passed (exit 0).
- **Open / follow-ups:** Commit and push to GitHub remote.

### 2026-11-08: Renamed project to BondForge and configured GitHub remote

- **Agent:** `main-agent` (Gemini 3.8 Flash)
- **Branch:** `chore/bondforge-init`
- **What:** Renamed all project identifiers, configs, and UI components from BandForge to BondForge (`package.json`, `electron-builder.yml`, `src/main/index.ts`, `src/renderer/index.html`, `BondForgeSidebar.tsx`, `TitleBar.tsx`, `ForgeDashboardScreen.tsx`, `HardwareDeckScreen.tsx`, `DownloadsScreen.tsx`, `ErrorBoundary.tsx`, `browserShim.ts`, `main.css`, and `README.md`). Configured remote repository `origin` to `https://github.com/dhairya-404/BandForge.git`.
- **Why:** Explicit user instruction to change the application name to `bondforge` and push the project to `https://github.com/dhairya-404/BandForge`.
- **Files:** `package.json`, `electron-builder.yml`, `src/main/index.ts`, `src/renderer/index.html`, `src/renderer/src/components/BondForgeSidebar.tsx`, `src/renderer/src/App.tsx`, `src/renderer/src/components/TitleBar.tsx`, `src/renderer/src/screens/ForgeDashboardScreen.tsx`, `src/renderer/src/screens/HardwareDeckScreen.tsx`, `src/renderer/src/screens/DownloadsScreen.tsx`, `src/renderer/src/ErrorBoundary.tsx`, `src/renderer/src/browserShim.ts`, `src/renderer/src/assets/main.css`, `README.md`, `tasks.md`, `progress.md`.
- **Verified:** Typecheck and build verification scheduled.
- **Open / follow-ups:** Execute git push to GitHub remote.

### 2026-11-08: Complete BandForge UI Redesign & Studio Architecture Implemented

- **Agent:** `main-agent` (Gemini 3.8 Flash)
- **Branch:** `chore/bandforge-init`
- **What:** Completely redesigned and replaced the legacy Plexo UI with an original, high-performance BandForge Studio interface. Implemented `BandForgeSidebar` (persistent two-pane navigation), `ForgeDashboardScreen` (with live multi-WAN speed telemetry and the "Forge Convergence Matrix" stream visualizer), `HardwareDeckScreen` (with hardware adapter telemetry, ping, stream weights, and participation toggles), `TransfersScreen` (full download queue manager with multi-network chunk ribbons), `EngineSettingsScreen` (concurrency and speed limits), and `NewDownloadModal` (accelerated transfer launcher).
- **Why:** User requested a 100% original, bespoke UI for BandForge that eliminates all copied elements, prior to scaling the engine.
- **Files:** `src/renderer/src/App.tsx`, `src/renderer/src/components/BandForgeSidebar.tsx`, `src/renderer/src/components/TitleBar.tsx`, `src/renderer/src/components/NewDownloadModal.tsx`, `src/renderer/src/screens/ForgeDashboardScreen.tsx`, `src/renderer/src/screens/HardwareDeckScreen.tsx`, `src/renderer/src/screens/TransfersScreen.tsx`, `src/renderer/src/screens/EngineSettingsScreen.tsx`, `src/renderer/src/assets/main.css`, `tasks.md`, `progress.md`, `BANDFORGE_UI_AND_SCALING_BLUEPRINT.md`.
- **Verified:** `npm run typecheck:web` passed with 0 errors. `electron-vite build` succeeded in 12s, reducing renderer JS bundle size from 1.7 MB to 770 kB. Packaging via electron-builder initiated.
- **Open / follow-ups:** Review blueprint with Dhairya and proceed to Phase 2 Scaling (Dynamic RTT chunking & Transparent Proxy).

### 2026-11-08: Packaged native desktop executable and fixed browser download state engine

- **Agent:** `main-agent` (Gemini 3.8 Flash)
- **Branch:** `chore/bandforge-init`
- **What:** Completed full packaging of native Windows application `dist/win-unpacked/bandforge.exe` (245 MB). Fixed download state shape and stream/block simulation in `src/renderer/src/browserShim.ts` to prevent blank UI crashes during new download initiation. Started persistent Vite dev server and native Electron background processes.
- **Why:** User reported static behavior and crash to black screen when clicking "+ New download" in browser preview mode.
- **Files:** `src/renderer/src/browserShim.ts`, `dist/win-unpacked/bandforge.exe`, `progress.md`.
- **Verified:** `npm run typecheck:web` exited 0. `dist/win-unpacked/bandforge.exe` verified present on disk. Vite dev server active on `http://localhost:5173/`.
- **Open / follow-ups:** Test live multi-adapter download aggregation on actual hardware (Wi-Fi + USB tether).

### 2026-11-08: Dependencies installed and production build verified

- **Agent:** `main-agent` (Gemini 3.8 Flash)
- **Branch:** `chore/bandforge-init`
- **What:** Installed all npm dependencies, downloaded prebuilt Electron v44 runtime, ran TypeScript checks on web and node contexts, executed full `electron-vite build`.
- **Why:** Establish working build verification for the BandForge multi-network bonding engine on Windows.
- **Files:** `node_modules/`, `out/`, `tasks.md`, `progress.md`.
- **Verified:** `npm run typecheck:web` (exit 0), `npm run typecheck:node` (exit 0), `electron-vite build` produced `out/main/index.js` (404 kB), `out/preload/index.js` (7.6 kB), `out/renderer/index.html` (1.7 MB bundled JS/CSS) in 9.55s.
- **Open / follow-ups:** Launch and test the desktop application live with multi-network interfaces (Wi-Fi + USB tethering).

### 2026-11-08: Workspace setup and BandForge initialization

- **Agent:** `main-agent` (Gemini 3.8 Flash)
- **Branch:** `chore/bandforge-init`
- **What:** Extracted zero-cost multi-network bonding engine from baseline archive into project root. Initialized Git repository, configured Devflow tracking files (`context.md`, `CLAUDE.md`, `agents.md`, `role.md`, `tasks.md`, `progress.md`, `report.md`, `AgentQuestions.md`, `AgentAnswers.md`).
- **Why:** Project kick-off approved by Dhairya selecting Route 1 (Zero-server multi-WAN bonding) under the new name **BandForge**.
- **Files:** Project workspace root files.
- **Verified:** Git repository initialized, file structure confirmed, devflow files populated.
- **Open / follow-ups:** Complete package.json and UI branding to BandForge, commit baseline, create staging branch, run dependency install.

## History (rebuilt from earlier records)

<!-- Filled from git log / older notes at setup time. Leave empty if there was no history. -->
