# Tesso

## Multi-Network Bonding and Download Acceleration Engine

**Project documentation for Semester 6**  
**Author:** Dhairya  
**Application version:** 1.1.0  
**Repository:** [github.com/dhairya-404/Tesso](https://github.com/dhairya-404/Tesso)

---

## 1. Introduction

Tesso is a desktop application that helps a computer use more than one internet connection at the same time. For example, a user may have Wi-Fi, an Ethernet cable, and a mobile phone connected through USB tethering. In a normal operating system, most internet traffic is sent through one preferred network connection. The other connections may remain unused.

Tesso is designed to distribute suitable network work across the available connections. It can use separate connections for different download streams, HTTP byte ranges, browser proxy connections, torrent peers, Usenet connections, and Telegram media transfers. The application also monitors the available network adapters and reacts when an adapter becomes slow or unavailable.

The project is implemented as a cross-platform Electron desktop application. Its backend is written in TypeScript and runs in Electron's main process, while its user interface is built with React and runs in the renderer process. The application communicates with the operating system through Node.js APIs, native socket functions, and platform-specific network discovery commands.

This document explains the current project in a form intended for a professor, classmates, and other readers who want to understand the project's purpose, technology, design, and operation without needing to read the entire source code first.

---

## 2. Problem Statement

A computer can have several active network connections, but the operating system generally selects one default route for ordinary traffic. This creates several practical problems:

1. **Unused bandwidth:** A second connection may be available but not used for a large download.
2. **Slow downloads:** A large file may be limited by the speed of one Wi-Fi or Ethernet connection.
3. **Poor failure recovery:** If the active connection becomes unstable, a download may pause or fail.
4. **Complex multi-WAN software:** Traditional bonding solutions often use a remote server to receive traffic from several connections and combine it again. That approach can introduce a subscription cost and additional infrastructure.
5. **Limited visibility:** Normal network tools do not show how individual download pieces are distributed across adapters.

Tesso addresses these problems by managing multiple application-level connections locally. It does not try to replace the operating system's entire network stack. Instead, it opens and manages separate connections, binds them to selected local interfaces when supported, and combines the completed work on the user's computer.

---

## 3. Project Objectives

The main objectives of the project are:

- Discover active physical network interfaces on Windows, macOS, and Linux.
- Allow downloads to use multiple network interfaces concurrently.
- Divide large HTTP downloads into smaller byte ranges.
- Schedule work according to interface availability and observed performance.
- Recover from slow or failed connections through retry, failover, hedging, and work stealing.
- Provide a local HTTP forward proxy and PAC file for browser traffic.
- Support several transfer types from one desktop interface.
- Show network health, transfer progress, and throughput in a clear UI.
- Provide a secure bridge between the Electron backend and the React interface.
- Package the application for Windows, macOS, and Linux.

---

## 4. Main Features of the Current Project

### 4.1 Multi-network download management

Tesso identifies usable network adapters and represents them in the application. A download can then use multiple streams, with each stream associated with a selected interface where the operating system and permissions allow it.

Supported interface categories include Wi-Fi, Ethernet, USB/mobile tethering, and other physical adapters identified by the platform-specific discovery code. Virtual, loopback, link-local, Docker, bridge, and similar interfaces are filtered where appropriate.

### 4.2 Parallel HTTP downloads

Large HTTP files can be divided into byte ranges. A byte range is a numbered part of a file, such as bytes 0–2,000,000. Different ranges can be downloaded in parallel instead of waiting for one connection to finish the entire file.

The downloader checks important response information, including status codes, range boundaries, total size, ETag, and Last-Modified values. These checks help prevent data from different versions of a remote file from being combined accidentally.

### 4.3 Adaptive scheduler

The scheduler decides which work should be assigned next. It supports:

- **Primary work:** assigning waiting blocks that are not currently being downloaded.
- **Work stealing:** allowing an available stream to take remaining work when another stream is busy or slow.
- **Hedging:** starting a second attempt for a slow block on another network.
- **Splitting:** dividing the unread portion of a large in-progress block when useful.
- **Network avoidance:** giving preference to another interface when an interface has not delivered data successfully.

This makes the application adaptive rather than using a fixed one-time assignment of files to adapters.

### 4.4 Failure handling and resumability

The download engine includes retry and failover behavior, stall detection, redirect handling, response validation, disk backpressure handling, and controlled writing to disk. Disk backpressure means the downloader slows its reading when the destination storage cannot accept data quickly enough.

The application writes completed pieces into a file-backed chunk store or sparse-file arrangement. This avoids keeping the entire download in memory and supports progress tracking while pieces arrive out of order.

### 4.5 Browser acceleration through a local proxy

Tesso contains a local HTTP forward proxy and a PAC server:

- **HTTP proxy:** `127.0.0.1:9090`
- **PAC file:** `http://127.0.0.1:9091/proxy.pac`

A PAC file is a small browser configuration script that tells the browser whether to connect directly or use a proxy. Tesso's PAC rules send local and private-network destinations directly and send public web traffic through the local proxy.

The proxy supports ordinary HTTP requests and HTTPS `CONNECT` tunnels. It chooses from active network-interface candidates, records connection results, tracks interface statistics, and temporarily avoids interfaces that repeatedly fail.

### 4.6 Transfer protocol integrations

The source code contains integrations for:

- HTTP and HTTPS downloads.
- BitTorrent files and magnet links through WebTorrent.
- NZB/Usenet downloads, including NNTP and yEnc processing.
- Telegram Saved Messages and Telegram media downloads.

These integrations are connected to the Electron main process through typed IPC operations and are presented through the React application screens.

### 4.7 Desktop studio interface

The React interface is organized into several screens:

- **Nexus Dashboard:** overall transfer and network summary.
- **Hardware Deck:** detected adapters, interface status, addresses, and health information.
- **Pipeline Studio:** new transfers, active downloads, progress, and transfer controls.
- **Browser Flow:** proxy and PAC status, browser setup information, and health testing.
- **Settings:** destination folders, transfer preferences, Telegram configuration, and theme selection.

The UI includes two themes: Obsidian Cyber Dark and Studio Titanium Light. It uses reusable components, status indicators, transfer cards, progress views, dialogs, and a persistent navigation and status area.

### 4.8 Browser extension

The `extension/` directory contains a Manifest V3 browser extension named **Download with Tesso**. It is intended for Chromium-based browsers such as Chrome, Edge, and Brave. Its permissions support downloads, context menus, tabs, cookies, storage, alarms, and proxy-related operations.

### 4.9 Automatic updates and installers

Electron Builder packages the application for multiple operating systems. The current configuration includes a Windows NSIS installer, macOS DMG and ZIP packages, and Linux AppImage, Debian, RPM, and tar.gz packages. Electron Updater is included for update handling, with GitHub configured as the publishing provider.

---

## 5. Technology Stack

### 5.1 Languages

| Technology               | Where it is used                                                                                      | Purpose                                                                                             |
| ------------------------ | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| **TypeScript 5.9**       | Main process, preload, renderer, shared types, tests, and extension                                   | Adds static types so interfaces, IPC messages, and function data are checked before runtime.        |
| **JavaScript**           | Build scripts, installer asset generation, browser extension support, and configuration-adjacent code | Runs scripts and browser-side extension logic where JavaScript is appropriate.                      |
| **CSS**                  | `src/renderer/src/assets/main.css` and UI styling                                                     | Defines the visual design, layout, themes, colors, responsive behavior, and reusable design tokens. |
| **HTML**                 | Electron renderer entry files and browser extension pages                                             | Provides the document structure for the desktop UI and extension popup/options pages.               |
| **C APIs through Koffi** | Native network and socket operations                                                                  | Gives TypeScript access to selected operating-system socket functions for interface binding.        |
| **PowerShell**           | Windows adapter discovery                                                                             | Reads Windows network adapter information through `Get-NetAdapter`.                                 |
| **Shell commands**       | macOS/Linux adapter discovery and CI/build workflows                                                  | Calls platform tools such as `networksetup`, `udevadm`, and filesystem utilities.                   |

### 5.2 Application frameworks

| Framework or tool       | Version/configuration                          | Role in Tesso                                                                                                                         |
| ----------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Electron**            | 44.x                                           | Packages the application as a desktop program and provides the main process, renderer process, windows, tray, notifications, and IPC. |
| **React**               | 19.x                                           | Builds the component-based user interface.                                                                                            |
| **Vite**                | 7.x                                            | Provides fast development and production bundling.                                                                                    |
| **electron-vite**       | 5.x                                            | Connects Vite's build system to Electron's main, preload, and renderer processes.                                                     |
| **Tailwind CSS**        | 4.x                                            | Provides utility-based styling support alongside the project's custom CSS tokens.                                                     |
| **Electron Builder**    | 26.x                                           | Creates Windows, macOS, and Linux application packages and installers.                                                                |
| **Playwright**          | 1.63.x                                         | Runs end-to-end tests against important user and transfer workflows.                                                                  |
| **ESLint**              | 9.x                                            | Finds common code-quality and JavaScript/TypeScript mistakes.                                                                         |
| **Prettier**            | 3.x                                            | Applies consistent formatting to source and documentation files.                                                                      |
| **TypeScript compiler** | 5.9.x                                          | Type-checks the separate Node, web, E2E, and extension projects.                                                                      |
| **GitHub Actions**      | Workflow configuration in `.github/workflows/` | Runs automated checks and platform-specific build/test jobs.                                                                          |

### 5.3 Important runtime libraries

| Library                      | Use in the project                                                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **Koffi**                    | Foreign Function Interface (FFI) library used to call native C socket functions for network-interface binding.            |
| **WebTorrent**               | Provides BitTorrent client functionality in the Electron main process.                                                    |
| **parse-torrent**            | Reads and interprets torrent metadata and magnet information.                                                             |
| **bittorrent-peerid**        | Helps identify or process BitTorrent peer identifiers.                                                                    |
| **fs-chunk-store**           | Stores download chunks on the filesystem instead of keeping all data in memory.                                           |
| **telegram**                 | Provides Telegram MTProto client functionality for authentication and media transfers.                                    |
| **big-integer**              | Handles integer values that may be larger than JavaScript's safe number range, useful for protocol and file calculations. |
| **electron-updater**         | Handles application update checks and installation flow.                                                                  |
| **Zustand**                  | Stores shared renderer state such as downloads, network data, settings, and UI state.                                     |
| **Lucide React**             | Supplies the interface icons used throughout the studio UI.                                                               |
| **Base UI**                  | Supplies accessible, unstyled UI primitives for dialogs, popovers, and related controls.                                  |
| **class-variance-authority** | Helps define reusable component style variants.                                                                           |
| **cn**                       | Combines CSS class names.                                                                                                 |
| **date-fns**                 | Provides date and time formatting utilities.                                                                              |
| **qrcode**                   | Generates QR codes where required by the application UI or integration flows.                                             |
| **react-day-picker**         | Provides date-picker UI functionality.                                                                                    |
| **patch-package**            | Applies maintained patches to third-party packages after installation.                                                    |
| **fast-check**               | Supports property-based testing, where many generated inputs are used to test invariants.                                 |

### 5.4 Database and storage

The repository does not contain a database server or a database ORM. Tesso uses local storage mechanisms instead:

- Local JSON settings and history files.
- The operating system's application data directory.
- Destination files selected by the user.
- File-backed chunk stores and sparse-file download staging.
- Electron/browser extension storage where the extension requires it.

This means the project is primarily a local desktop application rather than a client-server system.

---

## 6. Project Structure

```text
Tesso/
├── .github/workflows/          Automated CI checks and release workflows
├── build/                      Application icons and installer artwork
├── docs/                       Product documentation and release/changelog assets
├── e2e/                        Playwright end-to-end tests
├── extension/                  Chrome/Edge/Brave companion extension
├── patches/                    patch-package fixes for dependencies
├── resources/                  Runtime icons and packaged static resources
├── scripts/                    Build, installer, and verification scripts
├── src/
│   ├── main/                   Electron backend and application services
│   │   ├── download/           HTTP, torrent, NZB, chunk, and scheduling logic
│   │   ├── network/            Adapter discovery, interface health, and binding
│   │   ├── proxy/              Forward proxy, HTTPS tunnels, and PAC server
│   │   ├── telegram/           Telegram authentication and media services
│   │   ├── ipc/                Main-process IPC handlers
│   │   ├── index.ts            Electron lifecycle, window, tray, and startup code
│   │   └── settings.ts         Local settings and theme persistence
│   ├── preload/                Secure bridge between main and renderer processes
│   ├── renderer/               React desktop interface
│   │   └── src/
│   │       ├── assets/         CSS and visual design resources
│   │       ├── components/     Reusable UI components and dialogs
│   │       ├── hooks/          Reusable React behavior and event hooks
│   │       ├── screens/        Dashboard, adapters, browser, transfers, settings
│   │       ├── store/          Zustand state stores
│   │       └── App.tsx         Root component and screen routing
│   └── shared/                 Shared types, constants, and IPC contracts
├── package.json                Project metadata, dependencies, and npm scripts
├── electron-builder.yml       Installer and cross-platform packaging settings
├── electron.vite.config.ts    Electron/Vite build configuration
├── playwright.config.ts       Playwright test configuration
├── tsconfig.json               Base TypeScript configuration
├── tsconfig.node.json          Main-process type-check configuration
├── tsconfig.web.json           Renderer type-check configuration
└── tsconfig.e2e.json           End-to-end test type-check configuration
```

### Important source areas

- `src/main/index.ts` starts the Electron application, creates the window, manages the tray, handles external links, and controls shutdown behavior.
- `src/main/ipc/handlers.ts` registers the typed operations used by the renderer, including downloads, network information, settings, Telegram actions, and proxy control.
- `src/main/network/interfaces.ts` discovers and classifies network interfaces on each supported operating system.
- `src/main/download/scheduler.ts` chooses download work and handles primary, hedge, split, and waiting work.
- `src/main/download/chunkDownloader.ts` performs validated range downloads and writes accepted data to disk.
- `src/main/proxy/multiWanProxy.ts` implements the local proxy, PAC server, interface selection, failover, and proxy statistics.
- `src/preload/index.ts` exposes a restricted, typed `tesso` API to the renderer through Electron's `contextBridge`.
- `src/renderer/src/App.tsx` connects the React screens, navigation, theme state, event hooks, and dialogs.
- `src/shared/` keeps the contracts shared by the main process, preload layer, renderer, and tests.

---

## 7. Architecture and Data Flow

Tesso uses the standard three-part Electron architecture.

### 7.1 Main process

The main process is the trusted backend of the desktop application. It has access to Node.js and operating-system APIs. It manages windows, the system tray, files, network connections, downloads, proxy servers, and native operations.

### 7.2 Preload process

The preload script runs between the main process and the renderer. It exposes only approved functions through Electron's `contextBridge`. The renderer does not receive unrestricted access to Node.js or raw Electron IPC.

### 7.3 Renderer process

The renderer contains the React interface. It displays application state and sends user actions, such as starting a download or changing a setting, to the main process through the typed bridge.

### 7.4 Startup flow

1. Electron starts the main process.
2. Tesso sets the application name and checks for another running instance.
3. The application loads or migrates local settings.
4. IPC handlers are registered.
5. The network monitor and download manager are prepared.
6. The local proxy and PAC services are started when appropriate.
7. A `BrowserWindow` is created with context isolation and the preload bridge.
8. The React renderer loads and requests initial application state.
9. The renderer displays the dashboard, adapter information, transfer state, and proxy status.

### 7.5 Network discovery flow

1. `NetworkMonitor` periodically refreshes the interface list.
2. The platform-specific implementation reads the operating system's adapter information.
3. Node.js network information is combined with adapter names, type, IPv4 address, subnet, and MAC address.
4. Invalid, internal, link-local, loopback, and known virtual interfaces are filtered.
5. A change is emitted only when the usable interface list changes.
6. The download manager and proxy receive the updated list.
7. The renderer receives a network event and refreshes the Hardware Deck and status indicators.

### 7.6 HTTP download flow

1. The user enters a URL or opens a supported external download link.
2. Tesso probes the remote resource to learn its size, range support, and version information.
3. The resource is divided into blocks when parallel range downloading is possible.
4. The scheduler assigns blocks to available streams and network interfaces.
5. Each stream creates a connection and downloads its assigned range.
6. The downloader validates the response status and `Content-Range` header.
7. Received bytes pass through backpressure and write-coalescing logic.
8. Accepted bytes are written to the destination or chunk store.
9. Progress and per-network statistics are sent to the renderer.
10. Slow work may be hedged, split, retried, or moved to another interface.
11. When all blocks are complete, Tesso finalizes the destination file and records the transfer history.

### 7.7 Proxy flow

1. The application starts the local proxy on port 9090 and the PAC server on port 9091.
2. A browser requests `proxy.pac` from the PAC server.
3. The PAC rules return `DIRECT` for local/private destinations and the local proxy for public destinations.
4. The proxy receives an HTTP request or HTTPS `CONNECT` request.
5. It chooses an interface candidate according to current load, measured latency, cooldown state, and availability.
6. It opens the upstream connection, attempting failover when necessary.
7. HTTP data or tunnel bytes are forwarded between the browser and the destination.
8. Interface and byte counters are updated and reported to the renderer.

### 7.8 Renderer event flow

The main process sends events for downloads, history, networks, updates, magnet checks, proxy status, Telegram authentication, and external links. React hooks subscribe to these events and update Zustand stores or local component state. The UI then re-renders the relevant dashboard, transfer card, status bar, or dialog.

---

## 8. Security and Reliability Design

The project includes several controls that are important for a desktop application that handles files and network connections:

- Renderer code uses a restricted preload bridge instead of unrestricted Node.js access.
- Context isolation is enabled for the Electron window.
- External links are limited to HTTP and HTTPS when opened through the system shell.
- HTTP response ranges and remote-file versions are checked before data is accepted.
- The proxy removes hop-by-hop headers that should not be forwarded unchanged.
- Failed proxy interfaces are placed into cooldown before being tried again.
- Download writes respect disk backpressure and close abandoned writers.
- A single-instance lock prevents multiple application instances from competing for the same state.
- End-to-end tests cover UI flows, network behavior, proxy behavior, downloads, torrent checks, recovery, and packaging-related behavior.

These measures do not remove every possible network or operating-system limitation, but they reduce common correctness and stability problems in the current design.

---

## 9. Prerequisites and Installation

### Required software

The repository configuration expects:

- **Node.js 22.x or newer**
- **npm 10.x or newer**
- **Git**
- A supported desktop operating system: Windows, macOS, or Linux

### Clone and install

```bash
git clone https://github.com/dhairya-404/Tesso.git
cd Tesso
npm install
```

The `postinstall` script applies repository patches, installs the Electron binary, and installs native application dependencies through Electron Builder.

### Optional environment variables

Tesso does not require environment variables for the normal development flow. The build configuration recognizes the following optional variables:

| Variable            | Purpose                                                          |
| ------------------- | ---------------------------------------------------------------- |
| `TELEGRAM_API_ID`   | Telegram API ID embedded into a release build when configured.   |
| `TELEGRAM_API_HASH` | Telegram API hash embedded into a release build when configured. |
| `CSC_LINK`          | Signing certificate used for macOS application signing.          |
| `CSC_KEY_PASSWORD`  | Password for the macOS signing certificate.                      |
| `APPLE_API_KEY`     | App Store Connect API key used for notarization.                 |
| `APPLE_API_KEY_ID`  | Identifier for the App Store Connect API key.                    |
| `APPLE_API_ISSUER`  | Issuer identifier for the App Store Connect API key.             |

The values themselves should not be committed to the repository. An unsigned macOS build can run, but the packaging comments explain that signed builds are needed for normal macOS update installation.

---

## 10. Running and Verifying the Project

### Start development mode

```bash
npm run dev
```

This starts Electron with the Vite development workflow and hot reloading.

### Build the application

```bash
npm run build
```

This runs all configured TypeScript checks and creates production assets in `out/`.

### Run type checks

```bash
npm run typecheck
```

This checks the Node/main process, web/renderer process, E2E tests, and browser extension as separate TypeScript projects.

### Run quality checks

```bash
npm run lint
npm run format:check
```

### Run tests

```bash
npm run test:e2e
npm run test:e2e:smoke
```

The first command runs the full Playwright suite. The second runs the tests marked as smoke tests for a faster critical-path check.

### Build platform packages

```bash
npm run build:win
npm run build:mac
npm run build:linux
npm run build:extension
```

The Windows command also generates installer artwork before running the application build and Electron Builder.

---

## 11. Using the Application

1. **Open Tesso.** The application starts on the Nexus Dashboard.
2. **Check adapters.** Open Hardware Deck to see the network connections detected by the operating system.
3. **Choose a transfer.** In Pipeline Studio, add an HTTP/HTTPS URL, torrent file, magnet link, NZB file, or supported Telegram media.
4. **Select a destination.** Choose where the downloaded file should be saved.
5. **Monitor progress.** Observe transfer progress, active streams, chunk activity, speed, and network health.
6. **Use browser acceleration.** In Browser Flow, inspect proxy status and use the PAC address:
   `http://127.0.0.1:9091/proxy.pac`
7. **Configure browser support.** The companion extension can be built from `extension/` and used with a supported Chromium-based browser.
8. **Change preferences.** Settings provides destination, transfer, proxy, Telegram, and theme-related options.
9. **Pause or resume.** Transfer controls allow active jobs to be managed without manually rebuilding the file.

### Useful local endpoints

| Endpoint                          | Meaning                                |
| --------------------------------- | -------------------------------------- |
| `http://127.0.0.1:9090/`          | Local forward proxy status endpoint.   |
| `http://127.0.0.1:9090/status`    | Local proxy status information.        |
| `http://127.0.0.1:9091/proxy.pac` | Browser Proxy Auto-Configuration file. |

`127.0.0.1` means the local computer itself. These endpoints are intended for the local machine and are not public internet endpoints.

---

## 12. Testing and Project Quality

Testing is divided into several levels:

- **Type checking:** Finds incorrect types and mismatched contracts before runtime.
- **Linting:** Finds common code-quality problems.
- **Formatting checks:** Keeps source and documentation consistently formatted.
- **Unit/property-oriented checks:** Validate algorithm behavior, including generated test inputs where `fast-check` is used.
- **End-to-end tests:** Exercise the application through realistic workflows, including UI navigation, transfers, proxy operations, torrent behavior, recovery, and packaging-related checks.
- **Continuous integration:** GitHub Actions runs Linux checks and Windows torrent-related checks in automated environments.

This layered approach is useful for a networking application because a successful compilation alone cannot prove that downloads, failover, proxy routing, and interface changes work correctly.

---

## 13. Current Project Summary

The current Tesso project is a working Electron-based multi-network transfer platform at version 1.1.0. Its most important technical contribution is the combination of:

1. Cross-platform interface discovery.
2. Native per-connection network binding support.
3. Adaptive HTTP range scheduling.
4. File-backed chunk assembly.
5. Local proxy and PAC browser integration.
6. Support for multiple transfer protocols.
7. A typed Electron IPC architecture.
8. A visual desktop interface for observing the system.
9. Automated testing and cross-platform packaging.

The project is therefore more than a simple download manager. It is a local systems application that combines desktop software development, networking, operating-system interaction, file management, asynchronous programming, user-interface engineering, and automated testing in one semester project.

Its design also leaves room for future work, such as improving interface scoring, expanding protocol support, adding more detailed performance analytics, improving permissions and platform-specific binding behavior, and extending browser integration.

---

## 14. Conclusion

Tesso demonstrates how multiple areas of software engineering can be combined into one practical application. It uses TypeScript for maintainable code, Electron for a cross-platform desktop shell, React for the interface, native socket access for network selection, adaptive scheduling for parallel transfers, and Playwright-based testing for validation.

The application is intended to make better use of the network connections already available on a user's computer. Instead of depending on a separate cloud server to combine all traffic, Tesso coordinates suitable connections locally and presents the result through an understandable desktop interface.
