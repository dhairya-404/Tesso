import {
  createServer as createHttpServer,
  request as httpRequest,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type ServerResponse
} from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import { connectFrom } from '../network/deviceBinding'
import type { InterfaceProxyStats, NetworkInterfaceInfo, ProxyStatus } from '../../shared/types'

export type { InterfaceProxyStats, ProxyStatus }

export interface MultiWanProxyOptions {
  connectFn?: typeof connectFrom
  listInterfacesFn?: () => Promise<NetworkInterfaceInfo[]>
  connectTimeoutMs?: number
  cooldownMs?: number
  maxConsecutiveFailures?: number
  statsThrottleMs?: number
}

interface InterfaceHealthState {
  avgRttMs?: number
  consecutiveFailures: number
  cooldownUntil: number
}

interface DialCandidate {
  iface?: NetworkInterfaceInfo
  address?: string
}

interface DialResult {
  socket: Socket
  stat: InterfaceProxyStats | null
  release: () => void
}

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-connection',
  'proxy-authenticate',
  'proxy-authorization'
])

function sanitizeProxyHeaders(
  headers: IncomingHttpHeaders,
  fallbackHost: string
): IncomingHttpHeaders {
  const cleaned: IncomingHttpHeaders = {}
  for (const [key, value] of Object.entries(headers)) {
    if (value === undefined) continue
    if (HOP_BY_HOP_HEADERS.has(key.toLowerCase())) continue
    cleaned[key] = value
  }
  if (!cleaned.host && fallbackHost) {
    cleaned.host = fallbackHost
  }
  return cleaned
}

function estimateHeaderBytes(
  firstLine: string,
  headers: IncomingHttpHeaders | readonly string[]
): number {
  let bytes = Buffer.byteLength(firstLine) + 4 // \r\n\r\n
  if (Array.isArray(headers)) {
    for (let i = 0; i < headers.length; i += 2) {
      bytes += Buffer.byteLength(`${headers[i]}: ${headers[i + 1] ?? ''}\r\n`)
    }
    return bytes
  }
  for (const [key, value] of Object.entries(headers)) {
    if (value === undefined) continue
    const valStr = Array.isArray(value) ? value.join(', ') : value
    bytes += Buffer.byteLength(`${key}: ${valStr}\r\n`)
  }
  return bytes
}

export class MultiWanProxy {
  private proxyServer: ReturnType<typeof createHttpServer> | null = null
  private pacServer: ReturnType<typeof createHttpServer> | null = null
  private readonly configuredProxyPort: number
  private readonly configuredPacPort: number
  private boundProxyPort: number
  private boundPacPort: number
  private enabled: boolean = false
  private activeConnections: number = 0
  private nextInterfaceIdx: number = 0
  private cachedInterfaces: NetworkInterfaceInfo[] = []
  private readonly stats: Map<string, InterfaceProxyStats> = new Map()
  private readonly health: Map<string, InterfaceHealthState> = new Map()
  private onStatsUpdate?: (status: ProxyStatus) => void
  private statsTimer: ReturnType<typeof setTimeout> | null = null

  private readonly connectFn: typeof connectFrom
  private readonly listInterfacesFn?: () => Promise<NetworkInterfaceInfo[]>
  private readonly connectTimeoutMs: number
  private readonly cooldownMs: number
  private readonly maxConsecutiveFailures: number
  private readonly statsThrottleMs: number

  constructor(proxyPort = 9090, pacPort = 9091, options: MultiWanProxyOptions = {}) {
    this.configuredProxyPort = proxyPort
    this.configuredPacPort = pacPort
    this.boundProxyPort = proxyPort
    this.boundPacPort = pacPort
    this.connectFn = options.connectFn ?? connectFrom
    this.listInterfacesFn = options.listInterfacesFn
    this.connectTimeoutMs = options.connectTimeoutMs ?? 5000
    this.cooldownMs = options.cooldownMs ?? 15_000
    this.maxConsecutiveFailures = options.maxConsecutiveFailures ?? 2
    this.statsThrottleMs = options.statsThrottleMs ?? 250
  }

  public setStatsListener(listener: (status: ProxyStatus) => void): void {
    this.onStatsUpdate = listener
  }

  public async start(): Promise<boolean> {
    if (this.enabled) return true

    await this.refreshInterfaces()

    try {
      await this.startProxyServer()
      await this.startPacServer()
      this.enabled = true
      this.emitStats(true)
      console.info(
        `[Tesso] Multi-WAN Browser Proxy active on 127.0.0.1:${this.boundProxyPort} (PAC: 127.0.0.1:${this.boundPacPort}/proxy.pac)`
      )
      return true
    } catch (err) {
      console.error('[Tesso] Failed to start Multi-WAN Proxy:', err)
      await this.stop()
      return false
    }
  }

  public async stop(): Promise<void> {
    this.enabled = false
    if (this.statsTimer) {
      clearTimeout(this.statsTimer)
      this.statsTimer = null
    }

    const closeServer = (server: ReturnType<typeof createHttpServer> | null): Promise<void> =>
      new Promise((resolve) => {
        if (!server) {
          resolve()
          return
        }
        server.close(() => resolve())
        server.closeAllConnections?.()
      })

    const proxy = this.proxyServer
    const pac = this.pacServer
    this.proxyServer = null
    this.pacServer = null

    await Promise.all([closeServer(proxy), closeServer(pac)])
    this.activeConnections = 0
    this.boundProxyPort = this.configuredProxyPort
    this.boundPacPort = this.configuredPacPort
    this.emitStats(true)
    console.info('[Tesso] Multi-WAN Browser Proxy stopped.')
  }

  public getStatus(): ProxyStatus {
    const now = Date.now()
    const ifaceMap: Record<string, InterfaceProxyStats> = {}
    let totalBytes = 0

    for (const [id, stat] of this.stats.entries()) {
      const h = this.health.get(id)
      const isOnline = this.cachedInterfaces.some((iface) => iface.id === id)
      ifaceMap[id] = {
        ...stat,
        avgRttMs: h?.avgRttMs,
        failures: h?.consecutiveFailures ?? 0,
        healthy: isOnline && (h ? h.cooldownUntil <= now : true)
      }
      totalBytes += stat.bytesReceived + stat.bytesSent
    }

    return {
      enabled: this.enabled,
      port: this.boundProxyPort,
      pacPort: this.boundPacPort,
      pacUrl: `http://127.0.0.1:${this.boundPacPort}/proxy.pac`,
      activeConnections: this.activeConnections,
      totalBytes,
      interfaces: ifaceMap
    }
  }

  public async refreshInterfaces(): Promise<void> {
    try {
      const listFn =
        this.listInterfacesFn ?? (await import('../network/interfaces')).listActiveInterfaces
      const active = await listFn()
      this.updateInterfaces(active)
    } catch (err) {
      console.warn('[Tesso] Error refreshing proxy interfaces:', err)
    }
  }

  public updateInterfaces(active: NetworkInterfaceInfo[]): void {
    this.cachedInterfaces = active.filter((i) =>
      i.addresses.some((a) => a.family === 4 || a.family === 6)
    )
    for (const iface of this.cachedInterfaces) {
      const primaryIp =
        iface.addresses.find((a) => a.family === 4)?.address ||
        iface.addresses.find((a) => a.family === 6)?.address ||
        ''
      const existing = this.stats.get(iface.id)
      if (!existing) {
        this.stats.set(iface.id, {
          id: iface.id,
          name: iface.displayName || iface.device,
          address: primaryIp,
          activeConnections: 0,
          bytesReceived: 0,
          bytesSent: 0,
          failures: 0,
          healthy: true
        })
      } else {
        existing.name = iface.displayName || iface.device
        existing.address = primaryIp
      }
      if (!this.health.has(iface.id)) {
        this.health.set(iface.id, { consecutiveFailures: 0, cooldownUntil: 0 })
      }
    }
  }

  /**
   * Orders physical IPv4 interfaces using active connection load + EWMA handshake latency,
   * rotating starting order for ties and deferring interfaces currently in failure cooldown.
   */
  public getInterfaceCandidates(now = Date.now()): DialCandidate[] {
    const count = this.cachedInterfaces.length
    if (count === 0) {
      return [{}]
    }

    const startIdx = this.nextInterfaceIdx % count
    this.nextInterfaceIdx++

    const healthy: Array<{ candidate: DialCandidate; score: number; order: number }> = []
    const cooling: Array<{ candidate: DialCandidate; score: number; order: number }> = []

    for (let i = 0; i < count; i++) {
      const iface = this.cachedInterfaces[(startIdx + i) % count]
      const address = iface.addresses.find((a) => a.family === 4)?.address
      const stat = this.stats.get(iface.id)
      const health = this.health.get(iface.id)
      const isCooling = health !== undefined && health.cooldownUntil > now
      const score = (stat?.activeConnections ?? 0) * 150 + (health?.avgRttMs ?? 50)
      const entry = { candidate: { iface, address }, score, order: i }

      if (isCooling) {
        cooling.push(entry)
      } else {
        healthy.push(entry)
      }
    }

    healthy.sort((a, b) => a.score - b.score || a.order - b.order)
    cooling.sort((a, b) => a.score - b.score || a.order - b.order)

    return [
      ...healthy.map((e) => e.candidate),
      ...cooling.map((e) => e.candidate),
      {} // Unpinned OS default route safety net
    ]
  }

  private getOrCreateHealth(ifaceId: string): InterfaceHealthState {
    let entry = this.health.get(ifaceId)
    if (!entry) {
      entry = { consecutiveFailures: 0, cooldownUntil: 0 }
      this.health.set(ifaceId, entry)
    }
    return entry
  }

  private recordConnectSuccess(ifaceId: string | undefined, rttMs: number): void {
    if (!ifaceId) return
    const h = this.getOrCreateHealth(ifaceId)
    const boundedRtt = Math.max(0, Math.round(rttMs))
    h.avgRttMs =
      h.avgRttMs === undefined ? boundedRtt : Math.round(h.avgRttMs * 0.7 + boundedRtt * 0.3)
    h.consecutiveFailures = 0
    h.cooldownUntil = 0
  }

  private recordConnectFailure(ifaceId: string | undefined, now = Date.now()): void {
    if (!ifaceId) return
    const h = this.getOrCreateHealth(ifaceId)
    h.consecutiveFailures++
    if (h.consecutiveFailures >= this.maxConsecutiveFailures) {
      h.cooldownUntil = now + this.cooldownMs
    }
  }

  private acquireAttempt(stat: InterfaceProxyStats | null): () => void {
    this.activeConnections++
    if (stat) stat.activeConnections++
    this.emitStats(false)

    let released = false
    return () => {
      if (released) return
      released = true
      this.activeConnections = Math.max(0, this.activeConnections - 1)
      if (stat) {
        stat.activeConnections = Math.max(0, stat.activeConnections - 1)
      }
      this.emitStats(false)
    }
  }

  private recordBytes(
    stat: InterfaceProxyStats | null,
    sentDelta: number,
    receivedDelta: number
  ): void {
    if (!stat) return
    if (sentDelta > 0) stat.bytesSent += sentDelta
    if (receivedDelta > 0) stat.bytesReceived += receivedDelta
    this.emitStats(false)
  }

  private dialWithFailover(
    host: string,
    port: number,
    isAborted: () => boolean
  ): Promise<DialResult | null> {
    const candidates = this.getInterfaceCandidates()

    return new Promise((resolve) => {
      let candidateIndex = 0
      let settled = false

      const finish = (result: DialResult | null): void => {
        if (settled) return
        settled = true
        resolve(result)
      }

      const tryNext = (): void => {
        if (settled || isAborted()) {
          finish(null)
          return
        }

        if (candidateIndex >= candidates.length) {
          finish(null)
          return
        }

        const candidate = candidates[candidateIndex++]
        const ifaceId = candidate.iface?.id
        const stat = ifaceId ? (this.stats.get(ifaceId) ?? null) : null
        const release = this.acquireAttempt(stat)
        const dialStartedAt = Date.now()

        let socket: Socket
        try {
          socket = this.connectFn(candidate.address, host, port, candidate.iface?.device)
        } catch (err) {
          console.warn(
            `[Tesso Proxy] Failed to create socket to ${host}:${port} on iface ${ifaceId || 'default'}:`,
            err
          )
          this.recordConnectFailure(ifaceId)
          release()
          tryNext()
          return
        }

        let attemptDone = false
        const failAttempt = (reason: string): void => {
          if (attemptDone) return
          attemptDone = true
          socket.removeAllListeners('timeout')
          socket.removeAllListeners('error')
          socket.removeAllListeners('connect')
          socket.destroy()
          this.recordConnectFailure(ifaceId)
          release()
          console.warn(
            `[Tesso Proxy] ${reason} connecting to ${host}:${port} on iface ${ifaceId || 'default'}, falling back`
          )
          tryNext()
        }

        socket.setTimeout(this.connectTimeoutMs)

        socket.once('timeout', () => failAttempt('Connection timeout'))
        socket.once('error', (err) => failAttempt(`Error (${err.message})`))

        socket.once('connect', () => {
          if (attemptDone) return
          attemptDone = true
          socket.setTimeout(0)

          if (isAborted()) {
            socket.destroy()
            release()
            finish(null)
            return
          }

          this.recordConnectSuccess(ifaceId, Date.now() - dialStartedAt)
          finish({ socket, stat, release })
        })
      }

      tryNext()
    })
  }

  private startPacServer(): Promise<void> {
    return new Promise((resolve, reject) => {
      const server = createHttpServer((req: IncomingMessage, res: ServerResponse) => {
        const url = req.url || '/'
        if (url === '/proxy.pac' || url === '/') {
          const pacScript = `function FindProxyForURL(url, host) {
  // Direct for local addresses and intranet
  if (isPlainHostName(host) ||
      shExpMatch(host, "*.local") ||
      isInNet(dnsResolve(host), "10.0.0.0", "255.0.0.0") ||
      isInNet(dnsResolve(host), "172.16.0.0", "255.240.0.0") ||
      isInNet(dnsResolve(host), "192.168.0.0", "255.255.0.0") ||
      isInNet(dnsResolve(host), "127.0.0.0", "255.0.0.0")) {
    return "DIRECT";
  }
  // Route all public internet traffic across Tesso's Multi-WAN proxy
  return "PROXY 127.0.0.1:${this.boundProxyPort}; DIRECT";
}
`

          res.writeHead(200, {
            'Content-Type': 'application/x-ns-proxy-autoconfig',
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'no-cache'
          })
          res.end(pacScript)
          return
        }

        res.writeHead(404, { 'Content-Type': 'text/plain' })
        res.end('Not Found')
      })

      const candidatePorts =
        this.configuredPacPort === 9091 ? [9091, 9093, 9095, 0] : [this.configuredPacPort]

      const tryListen = (idx: number): void => {
        const port = candidatePorts[idx]
        const onListenError = (err: Error): void => {
          if (idx + 1 < candidatePorts.length) {
            tryListen(idx + 1)
          } else {
            reject(err)
          }
        }
        server.once('error', onListenError)
        server.listen(port, '127.0.0.1', () => {
          server.removeListener('error', onListenError)
          const addr = server.address() as AddressInfo | null
          if (addr) this.boundPacPort = addr.port
          resolve()
        })
      }

      this.pacServer = server
      tryListen(0)
    })
  }

  private startProxyServer(): Promise<void> {
    return new Promise((resolve, reject) => {
      const server = createHttpServer((req: IncomingMessage, res: ServerResponse) => {
        void this.handleHttpRequest(req, res)
      })

      server.on('connect', (req: IncomingMessage, clientSocket: Socket, head: Buffer) => {
        void this.handleConnectTunnel(req, clientSocket, head)
      })

      const candidatePorts =
        this.configuredProxyPort === 9090 ? [9090, 9092, 9094, 0] : [this.configuredProxyPort]

      const tryListen = (idx: number): void => {
        const port = candidatePorts[idx]
        const onListenError = (err: Error): void => {
          if (idx + 1 < candidatePorts.length) {
            tryListen(idx + 1)
          } else {
            reject(err)
          }
        }
        server.once('error', onListenError)
        server.listen(port, '127.0.0.1', () => {
          server.removeListener('error', onListenError)
          const addr = server.address() as AddressInfo | null
          if (addr) this.boundProxyPort = addr.port
          resolve()
        })
      }

      this.proxyServer = server
      tryListen(0)
    })
  }

  private async handleConnectTunnel(
    req: IncomingMessage,
    clientSocket: Socket,
    head: Buffer
  ): Promise<void> {
    const target = req.url
    if (!target) {
      clientSocket.destroy()
      return
    }

    const lastColon = target.lastIndexOf(':')
    const host = (lastColon > 0 ? target.slice(0, lastColon) : target).replace(/^\[|\]$/g, '')
    const port = parseInt((lastColon > 0 ? target.slice(lastColon + 1) : '') || '443', 10)

    let isClientClosed = false
    let upstreamSocket: Socket | null = null
    let releaseUpstream: (() => void) | null = null

    const teardown = (): void => {
      isClientClosed = true
      upstreamSocket?.destroy()
      releaseUpstream?.()
    }

    clientSocket.once('close', teardown)
    clientSocket.on('error', () => {
      isClientClosed = true
      upstreamSocket?.destroy()
    })

    const dialed = await this.dialWithFailover(host, port, () => isClientClosed)
    if (!dialed) {
      if (!isClientClosed) {
        try {
          clientSocket.write('HTTP/1.1 502 Bad Gateway\r\n\r\n')
        } catch {
          // Client might already be closed
        }
        clientSocket.destroy()
      }
      return
    }

    const { socket, stat, release } = dialed
    upstreamSocket = socket
    releaseUpstream = release

    socket.once('close', release)
    socket.on('error', () => {
      clientSocket.destroy()
    })

    try {
      clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      if (head && head.length > 0) {
        this.recordBytes(stat, head.length, 0)
        socket.write(head)
      }

      clientSocket.on('data', (chunk) => {
        this.recordBytes(stat, chunk.length, 0)
      })

      socket.on('data', (chunk) => {
        this.recordBytes(stat, 0, chunk.length)
      })

      clientSocket.pipe(socket)
      socket.pipe(clientSocket)
    } catch {
      socket.destroy()
      clientSocket.destroy()
      release()
    }
  }

  private async handleHttpRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (req.url === '/' || req.url === '/status') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(this.getStatus(), null, 2))
      return
    }

    let parsed: URL
    try {
      parsed = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`)
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain' })
      res.end('Bad Request')
      return
    }

    const host = parsed.hostname
    const port = parseInt(parsed.port || '80', 10)
    const pathWithQuery = `${parsed.pathname}${parsed.search}` || '/'

    let clientAborted = false
    req.pause()
    res.once('close', () => {
      clientAborted = true
    })

    const dialed = await this.dialWithFailover(host, port, () => clientAborted || res.writableEnded)
    if (!dialed) {
      if (!clientAborted && !res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'text/plain' })
        res.end('Bad Gateway')
      }
      return
    }

    const { socket, stat, release } = dialed
    const cleanHeaders = sanitizeProxyHeaders(req.headers, parsed.host)
    const reqHeaderBytes = estimateHeaderBytes(
      `${req.method || 'GET'} ${pathWithQuery} HTTP/1.1\r\n`,
      cleanHeaders
    )
    this.recordBytes(stat, reqHeaderBytes, 0)

    const proxyReq = httpRequest(
      {
        hostname: host,
        port,
        path: pathWithQuery,
        method: req.method || 'GET',
        headers: cleanHeaders,
        agent: false,
        createConnection: () => socket
      },
      (proxyRes) => {
        const resHeaderBytes = estimateHeaderBytes(
          `HTTP/${proxyRes.httpVersion} ${proxyRes.statusCode ?? 200} ${proxyRes.statusMessage ?? ''}\r\n`,
          proxyRes.rawHeaders
        )
        this.recordBytes(stat, 0, resHeaderBytes)

        if (!res.headersSent) {
          res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers)
        }

        proxyRes.on('data', (chunk: Buffer) => {
          this.recordBytes(stat, 0, chunk.length)
        })

        proxyRes.once('end', () => {
          socket.destroy()
          release()
        })

        proxyRes.on('error', () => {
          socket.destroy()
          release()
          if (!res.writableEnded) res.end()
        })

        proxyRes.pipe(res)
      }
    )

    proxyReq.on('error', () => {
      socket.destroy()
      release()
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'text/plain' })
        res.end('Bad Gateway')
      } else if (!res.writableEnded) {
        res.end()
      }
    })

    res.once('close', () => {
      proxyReq.destroy()
      socket.destroy()
      release()
    })

    req.on('data', (chunk: Buffer) => {
      this.recordBytes(stat, chunk.length, 0)
    })

    req.resume()
    req.pipe(proxyReq)
  }

  private emitStats(immediate: boolean): void {
    if (!this.onStatsUpdate) return

    if (immediate) {
      if (this.statsTimer) {
        clearTimeout(this.statsTimer)
        this.statsTimer = null
      }
      this.onStatsUpdate(this.getStatus())
      return
    }

    if (this.statsTimer) return
    this.statsTimer = setTimeout(() => {
      this.statsTimer = null
      this.onStatsUpdate?.(this.getStatus())
    }, this.statsThrottleMs)
  }
}

export const globalProxy = new MultiWanProxy()
