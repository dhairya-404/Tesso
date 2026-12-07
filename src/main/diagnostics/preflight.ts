import { access, constants } from 'node:fs/promises'
import type { PreflightCheck, PreflightReport } from '../../shared/types'
import { getBridgePort } from '../browserBridge'
import { getDefaultDownloadsDir } from '../download/paths'
import { deviceBindingSupported } from '../network/deviceBinding'
import { listActiveInterfaces } from '../network/interfaces'
import { globalProxy } from '../proxy/multiWanProxy'
import { loadSettings } from '../settings'

/**
 * Runs non-destructive startup self-checks for network adapters, native FFI bindings,
 * download directory permissions, and local proxy/bridge ports.
 */
export async function runPreflightChecks(): Promise<PreflightReport> {
  const checks: PreflightCheck[] = []

  // 1. Active non-virtual network adapters
  try {
    const ifaces = await listActiveInterfaces()
    if (ifaces.length === 0) {
      checks.push({
        id: 'interfaces',
        label: 'Network Adapters',
        status: 'error',
        detail: 'No active non-virtual network adapters detected. Connect Wi-Fi, Ethernet, or USB.'
      })
    } else if (ifaces.length === 1) {
      checks.push({
        id: 'interfaces',
        label: 'Network Adapters',
        status: 'warn',
        detail: `1 adapter active (${ifaces[0].displayName}). Connect a second adapter to bond bandwidth.`
      })
    } else {
      checks.push({
        id: 'interfaces',
        label: 'Network Adapters',
        status: 'ok',
        detail: `${ifaces.length} physical adapters ready for bonding.`
      })
    }
  } catch (err) {
    checks.push({
      id: 'interfaces',
      label: 'Network Adapters',
      status: 'error',
      detail: err instanceof Error ? err.message : 'Failed to enumerate network interfaces.'
    })
  }

  // 2. Native FFI & OS socket binding support
  try {
    const bindingOk = await deviceBindingSupported()
    let koffiOk = true
    if (process.platform === 'win32') {
      try {
        await import('koffi')
      } catch {
        koffiOk = false
      }
    }
    if (!bindingOk) {
      checks.push({
        id: 'nativeBinding',
        label: 'Socket Binding',
        status: 'warn',
        detail: 'Per-interface SO_BINDTODEVICE unavailable; falling back to OS default route.'
      })
    } else if (!koffiOk) {
      checks.push({
        id: 'nativeBinding',
        label: 'Native Addon (koffi)',
        status: 'warn',
        detail: 'NTFS sparse-file FFI unavailable; downloads will use standard allocation.'
      })
    } else {
      checks.push({
        id: 'nativeBinding',
        label: 'Socket Binding & FFI',
        status: 'ok',
        detail: 'Per-interface socket routing and native FFI ready.'
      })
    }
  } catch (err) {
    checks.push({
      id: 'nativeBinding',
      label: 'Socket Binding',
      status: 'warn',
      detail: err instanceof Error ? err.message : 'Socket binding check failed.'
    })
  }

  // 3. Download directory writability
  try {
    const settings = await loadSettings()
    const targetDir = settings.destinationDir || getDefaultDownloadsDir()
    await access(targetDir, constants.W_OK)
    checks.push({
      id: 'storage',
      label: 'Download Storage',
      status: 'ok',
      detail: `Writable: ${targetDir}`
    })
  } catch {
    checks.push({
      id: 'storage',
      label: 'Download Storage',
      status: 'error',
      detail: 'Configured download folder is missing or not writable. Update it in Settings.'
    })
  }

  // 4. Local Multi-WAN Proxy & PAC server
  const proxy = globalProxy.getStatus()
  if (proxy.enabled) {
    checks.push({
      id: 'proxy',
      label: 'Multi-WAN Proxy',
      status: 'ok',
      detail: `Listening on 127.0.0.1:${proxy.port} (PAC :${proxy.pacPort})`
    })
  } else {
    checks.push({
      id: 'proxy',
      label: 'Multi-WAN Proxy',
      status: 'warn',
      detail: 'Local proxy daemon is stopped or could not bind a local port.'
    })
  }

  // 5. Browser Extension Bridge
  const bridgePort = getBridgePort()
  checks.push({
    id: 'bridge',
    label: 'Extension Bridge',
    status: bridgePort ? 'ok' : 'warn',
    detail: bridgePort
      ? `Listening on 127.0.0.1:${bridgePort}`
      : 'All bridge ports (19288-19290) are occupied by another app.'
  })

  return {
    ok: !checks.some((c) => c.status === 'error'),
    platform: process.platform,
    checkedAt: Date.now(),
    checks
  }
}
