# Tesso — Portable Setup & Clean-PC Deployment Guide

> **Note:** This guide documents system prerequisites, packaging, and clean-machine verification for **Tesso** without modifying `README.md`.

---

## 1. System Prerequisites

### Target Machine (End-User / Clean Windows PC)

- **OS:** Windows 10 (1903+) or Windows 11 (x64) — or macOS 12+ / Linux (kernel 5.7+ for unprivileged `SO_BINDTODEVICE`).
- **Privileges:** **No Administrator privileges required.** Tesso operates in user-space using per-interface TCP source-IP/socket binding (`SO_BINDTODEVICE` via `koffi` on Linux; native source-address routing on Windows/macOS).
- **Virtual Network Drivers:** **None required.** Tesso does **not** depend on Wintun, TAP-Windows, or Npcap.
- **Native Runtime (`koffi`):** Bundled inside the Electron package (`app.asar.unpacked`). On Windows, `koffi` calls `kernel32.dll` (`FSCTL_SET_SPARSE`) for NTFS sparse-file optimization; if unavailable (e.g., exFAT/FAT32 or restricted environment), Tesso automatically falls back to standard file allocation.
- **Network Adapters:** At least 2 active, non-virtual internet-connected adapters (e.g., Wi-Fi + Ethernet, or Wi-Fi + USB Mobile Tethering) for multi-WAN bonding. Virtual/hypervisor/VPN adapters (`vEthernet (WSL)`, `Hyper-V`, `VMware`, `VirtualBox`, `Tailscale`, `WireGuard`, `TAP-Windows`, `Npcap`) are automatically excluded on Windows.
- **Localhost Ports (Loopback `127.0.0.1`):**
  - **Multi-WAN HTTP/HTTPS Proxy:** `9090` (automatically falls back to `9092`, `9094`, or an ephemeral port if occupied).
  - **PAC Auto-Config Server:** `9091` (automatically falls back to `9093`, `9095`, or an ephemeral port if occupied).
  - **Browser Extension Bridge:** `19288` (automatically falls back to `19289`, `19290`).

### Build / Development Machine

- **Node.js:** v22+ (LTS)
- **npm:** v10+
- **Git**

---

## 2. Clean Build & Packaging Steps

1. **Install dependencies & apply dependency patches (`patch-package`):**

   ```powershell
   npm ci
   ```

   _(If you are developing locally, `npm install` runs `postinstall` automatically: `patch-package && install-electron && electron-builder install-app-deps`.)_

2. **Run full verification (Typecheck + Lint + Formatting + Smoke E2E):**

   ```powershell
   npm run typecheck
   npm run lint
   npm run format:check
   npm run test:e2e:smoke
   ```

3. **Build Windows Installer (`dist/tesso-<version>-setup.exe`) & Unpacked Portable Folder (`dist/win-unpacked/`):**

   ```powershell
   npm run build:win
   ```

   Or for a portable unpacked directory only:

   ```powershell
   npm run build:unpack
   ```

4. **Build Browser Extensions (optional):**
   ```powershell
   npm run build:extension
   ```
   Outputs `extension/dist/tesso-chrome-extension.zip` and `extension/dist/tesso-firefox-extension.zip`.

---

## 3. Clean-PC Verification Checklist

Before distributing or demoing on a fresh Windows PC:

- [ ] **Install / Launch:** Run `tesso-<version>-setup.exe` (or `dist/win-unpacked/tesso.exe`) as a standard non-admin user.
- [ ] **Pre-Flight Diagnostics:** Open **Adapters** (`HardwareDeckScreen`) and verify there are no red/amber pre-flight error banners (network adapters detected, download directory writable, proxy active).
- [ ] **Destination Path:** Open **Settings** (`EngineSettingsScreen`) and confirm the **Default Destination Directory** resolves to the current user's `Downloads` folder (no hardcoded developer paths).
- [ ] **Adapter Filtering:** Confirm only real physical/tethered adapters (e.g., `Wi-Fi`, `Ethernet`, `Remote NDIS`) appear—no `vEthernet (WSL)`, `VMware`, or `Loopback` virtual adapters.
- [ ] **PAC Health Check:** Open **Browser Flow** (`BrowserFlowScreen`) and click **Verify Proxy PAC Health**. Confirm it returns `✓ PAC Server Online` (no CSP or port `9091` block).
- [ ] **Multi-WAN Download Test:** Click **New**, paste an HTTP range-capable URL (e.g., Ubuntu ISO), confirm live adapters are auto-selected, and verify concurrent chunks stream across multiple adapters.
- [ ] **Port Conflict Resilience:** Even if another local app occupies `9090` or `9091`, confirm Tesso binds a fallback port and updates the UI status badge dynamically.
