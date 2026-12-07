import { createServer as createHttpServer, request as httpRequest } from 'node:http'
import { connect, createServer as createNetServer, Socket, type AddressInfo } from 'node:net'
import { expect, test } from '@playwright/test'
import { MultiWanProxy } from '../src/main/proxy/multiWanProxy'
import type { NetworkInterfaceInfo } from '../src/shared/types'

const iface = (id: string, address: string, displayName: string): NetworkInterfaceInfo => ({
  id,
  device: id,
  displayName,
  kind: 'wifi',
  addresses: [{ family: 4, address }]
})

test.describe('MultiWanProxy @smoke', () => {
  test('serves dynamic PAC script referencing the bound proxy port and JSON status', async () => {
    const proxy = new MultiWanProxy(0, 0)
    expect(await proxy.start()).toBe(true)

    try {
      const status = proxy.getStatus()
      expect(status.enabled).toBe(true)
      expect(status.port).toBeGreaterThan(0)
      expect(status.pacPort).toBeGreaterThan(0)
      expect(status.pacUrl).toBe(`http://127.0.0.1:${status.pacPort}/proxy.pac`)

      const pacRes = await fetch(status.pacUrl)
      expect(pacRes.status).toBe(200)
      expect(pacRes.headers.get('content-type')).toContain('x-ns-proxy-autoconfig')
      const pacBody = await pacRes.text()
      expect(pacBody).toContain(`PROXY 127.0.0.1:${status.port}; DIRECT`)

      const statusRes = await fetch(`http://127.0.0.1:${status.port}/status`)
      expect(statusRes.status).toBe(200)
      const json = (await statusRes.json()) as { enabled: boolean; port: number }
      expect(json.enabled).toBe(true)
      expect(json.port).toBe(status.port)
    } finally {
      await proxy.stop()
    }
  })

  test('forwards HTTP traffic with hop-by-hop header stripping and tracks interface RTT + bytes', async () => {
    const seenHeaders: Record<string, string | string[] | undefined>[] = []
    const origin = createHttpServer((req, res) => {
      seenHeaders.push({ ...req.headers })
      res.writeHead(200, { 'Content-Type': 'text/plain', 'X-Origin': 'tesso-test' })
      res.end('bonded-http-payload')
    })

    await new Promise<void>((resolve) => origin.listen(0, '127.0.0.1', resolve))
    const originPort = (origin.address() as AddressInfo).port

    const proxy = new MultiWanProxy(0, 0, {
      listInterfacesFn: async () => [],
      connectFn: (_addr, host, port) => connect({ host, port })
    })
    await proxy.start()
    proxy.updateInterfaces([iface('wan-a', '10.0.0.10', 'Primary Fiber')])

    try {
      const { port: proxyPort } = proxy.getStatus()

      const response = await new Promise<{ statusCode: number; body: string }>(
        (resolve, reject) => {
          const req = httpRequest(
            {
              host: '127.0.0.1',
              port: proxyPort,
              method: 'GET',
              path: `http://127.0.0.1:${originPort}/hello?stream=1`,
              headers: {
                Host: `127.0.0.1:${originPort}`,
                'Proxy-Connection': 'keep-alive',
                'X-Custom-Header': 'kept'
              }
            },
            (res) => {
              let data = ''
              res.on('data', (chunk: Buffer) => {
                data += chunk.toString('utf8')
              })
              res.on('end', () => resolve({ statusCode: res.statusCode ?? 0, body: data }))
            }
          )
          req.on('error', reject)
          req.end()
        }
      )

      expect(response.statusCode).toBe(200)
      expect(response.body).toBe('bonded-http-payload')
      expect(seenHeaders).toHaveLength(1)
      expect(seenHeaders[0]['proxy-connection']).toBeUndefined()
      expect(seenHeaders[0]['x-custom-header']).toBe('kept')

      // Wait a tick for cleanup / release accounting to settle
      await new Promise((r) => setTimeout(r, 30))

      const finalStatus = proxy.getStatus()
      const wanA = finalStatus.interfaces['wan-a']
      expect(finalStatus.activeConnections).toBe(0)
      expect(wanA.activeConnections).toBe(0)
      expect(wanA.bytesSent).toBeGreaterThan(0)
      expect(wanA.bytesReceived).toBeGreaterThanOrEqual('bonded-http-payload'.length)
      expect(wanA.avgRttMs).toBeDefined()
      expect(wanA.healthy).toBe(true)
    } finally {
      await proxy.stop()
      await new Promise<void>((resolve) => origin.close(() => resolve()))
    }
  })

  test('establishes HTTPS CONNECT tunnel, relays full-duplex stream, and cleans counters on close', async () => {
    const echoServer = createNetServer((socket) => {
      socket.on('data', (chunk) => {
        socket.write(Buffer.from(`ECHO:${chunk.toString('utf8')}`))
      })
    })
    await new Promise<void>((resolve) => echoServer.listen(0, '127.0.0.1', resolve))
    const echoPort = (echoServer.address() as AddressInfo).port

    const proxy = new MultiWanProxy(0, 0, {
      listInterfacesFn: async () => [],
      connectFn: (_addr, host, port) => connect({ host, port })
    })
    await proxy.start()
    proxy.updateInterfaces([iface('wan-tunnel', '10.0.0.20', 'Ethernet Bond')])

    try {
      const { port: proxyPort } = proxy.getStatus()

      const echoed = await new Promise<string>((resolve, reject) => {
        const client = connect({ host: '127.0.0.1', port: proxyPort }, () => {
          client.write(
            `CONNECT 127.0.0.1:${echoPort} HTTP/1.1\r\nHost: 127.0.0.1:${echoPort}\r\n\r\n`
          )
        })

        let buffer = ''
        let established = false

        client.on('data', (chunk: Buffer) => {
          buffer += chunk.toString('utf8')
          if (!established) {
            const headerEnd = buffer.indexOf('\r\n\r\n')
            if (headerEnd === -1) return
            const handshake = buffer.slice(0, headerEnd)
            expect(handshake).toContain('200 Connection Established')
            established = true
            buffer = buffer.slice(headerEnd + 4)
            client.write('tesso-stream-ping')
            return
          }

          if (buffer.includes('ECHO:tesso-stream-ping')) {
            client.end()
            resolve(buffer)
          }
        })

        client.on('error', reject)
      })

      expect(echoed).toBe('ECHO:tesso-stream-ping')

      await new Promise((r) => setTimeout(r, 30))
      const afterStatus = proxy.getStatus()
      const wanTunnel = afterStatus.interfaces['wan-tunnel']
      expect(afterStatus.activeConnections).toBe(0)
      expect(wanTunnel.activeConnections).toBe(0)
      expect(wanTunnel.bytesSent).toBeGreaterThanOrEqual('tesso-stream-ping'.length)
      expect(wanTunnel.bytesReceived).toBeGreaterThanOrEqual('ECHO:tesso-stream-ping'.length)
    } finally {
      await proxy.stop()
      await new Promise<void>((resolve) => echoServer.close(() => resolve()))
    }
  })

  test('triggers circuit-breaker cooldown on repeated interface failures without leaking activeConnections', async () => {
    const origin = createHttpServer((_req, res) => {
      res.writeHead(200)
      res.end('ok-via-healthy')
    })
    await new Promise<void>((resolve) => origin.listen(0, '127.0.0.1', resolve))
    const originPort = (origin.address() as AddressInfo).port

    const attemptedAddrs: Array<string | undefined> = []

    const proxy = new MultiWanProxy(0, 0, {
      maxConsecutiveFailures: 2,
      cooldownMs: 30_000,
      listInterfacesFn: async () => [],
      connectFn: (localAddress, host, port): Socket => {
        attemptedAddrs.push(localAddress)
        if (localAddress === '10.0.0.99') {
          throw new Error('Simulated NIC disconnect (sync error)')
        }
        return connect({ host, port })
      }
    })

    await proxy.start()

    const sendGet = async (proxyPort: number): Promise<string> =>
      new Promise((resolve, reject) => {
        const req = httpRequest(
          {
            host: '127.0.0.1',
            port: proxyPort,
            method: 'GET',
            path: `http://127.0.0.1:${originPort}/`
          },
          (res) => {
            let body = ''
            res.on('data', (d: Buffer) => {
              body += d.toString()
            })
            res.on('end', () => resolve(body))
          }
        )
        req.on('error', reject)
        req.end()
      })

    try {
      const { port: proxyPort } = proxy.getStatus()

      // Register only the flaky adapter first and drive 2 consecutive failures -> trips circuit breaker
      proxy.updateInterfaces([iface('wan-bad', '10.0.0.99', 'Flaky USB Tether')])
      expect(await sendGet(proxyPort)).toBe('ok-via-healthy') // falls back to unpinned {}
      expect(await sendGet(proxyPort)).toBe('ok-via-healthy') // wan-bad hits 2 failures -> cooldown

      // Register a second healthy adapter; cooled-down wan-bad must be deprioritized below wan-good
      proxy.updateInterfaces([
        iface('wan-bad', '10.0.0.99', 'Flaky USB Tether'),
        iface('wan-good', '10.0.0.50', 'Stable Ethernet')
      ])

      const beforeHealthy = attemptedAddrs.length
      expect(await sendGet(proxyPort)).toBe('ok-via-healthy')
      expect(await sendGet(proxyPort)).toBe('ok-via-healthy')
      const recentAttempts = attemptedAddrs.slice(beforeHealthy)
      expect(recentAttempts).toEqual(['10.0.0.50', '10.0.0.50'])

      await new Promise((r) => setTimeout(r, 30))
      const status = proxy.getStatus()
      expect(status.activeConnections).toBe(0)
      expect(status.interfaces['wan-bad'].failures).toBeGreaterThanOrEqual(2)
      expect(status.interfaces['wan-bad'].healthy).toBe(false)
      expect(status.interfaces['wan-bad'].activeConnections).toBe(0)
      expect(status.interfaces['wan-good'].healthy).toBe(true)
      expect(status.interfaces['wan-good'].activeConnections).toBe(0)
    } finally {
      await proxy.stop()
      await new Promise<void>((resolve) => origin.close(() => resolve()))
    }
  })

  test('returns 502 Bad Gateway with zero leaked sockets when all candidates fail', async () => {
    const proxy = new MultiWanProxy(0, 0, {
      listInterfacesFn: async () => [],
      connectFn: () => {
        throw new Error('All uplinks unreachable')
      }
    })
    await proxy.start()
    proxy.updateInterfaces([iface('wan-down', '10.0.0.88', 'Offline Adapter')])

    try {
      const { port: proxyPort } = proxy.getStatus()

      const status = await new Promise<number>((resolve, reject) => {
        const req = httpRequest(
          {
            host: '127.0.0.1',
            port: proxyPort,
            method: 'GET',
            path: 'http://127.0.0.1:1/unreachable'
          },
          (res) => {
            res.resume()
            res.on('end', () => resolve(res.statusCode ?? 0))
          }
        )
        req.on('error', reject)
        req.end()
      })

      expect(status).toBe(502)
      const after = proxy.getStatus()
      expect(after.activeConnections).toBe(0)
      expect(after.interfaces['wan-down'].activeConnections).toBe(0)
    } finally {
      await proxy.stop()
    }
  })

  test('prioritizes lower-RTT adapters while spreading concurrent load across healthy links', async () => {
    const slowOrigin = createNetServer((socket) => {
      socket.on('data', () => {})
    })
    await new Promise<void>((resolve) => slowOrigin.listen(0, '127.0.0.1', resolve))
    const targetPort = (slowOrigin.address() as AddressInfo).port

    const proxy = new MultiWanProxy(0, 0, {
      listInterfacesFn: async () => [],
      connectFn: (localAddress, host, port): Socket => {
        if (localAddress === '10.0.0.11') {
          // Inject artificial 70ms handshake RTT on wan-slow
          const delayed = new Socket()
          setTimeout(() => {
            delayed.connect({ host, port })
          }, 70)
          return delayed
        }
        return connect({ host, port })
      }
    })

    await proxy.start()
    const holdSockets: Socket[] = []

    const openTunnel = (port: number): Promise<Socket> =>
      new Promise((resolve, reject) => {
        const s = connect({ host: '127.0.0.1', port }, () => {
          s.write(
            `CONNECT 127.0.0.1:${targetPort} HTTP/1.1\r\nHost: 127.0.0.1:${targetPort}\r\n\r\n`
          )
        })
        let buf = ''
        s.on('data', (d) => {
          buf += d.toString()
          if (buf.includes('200 Connection Established')) {
            holdSockets.push(s)
            resolve(s)
          }
        })
        s.on('error', reject)
      })

    try {
      const { port: proxyPort } = proxy.getStatus()

      // Warm up wan-slow first (~70ms RTT) then wan-fast (~1ms RTT)
      proxy.updateInterfaces([iface('wan-slow', '10.0.0.11', '4G LTE Tether')])
      const s1 = await openTunnel(proxyPort)
      s1.destroy()
      await new Promise((r) => setTimeout(r, 20))

      proxy.updateInterfaces([iface('wan-fast', '10.0.0.12', 'Gigabit Ethernet')])
      const s2 = await openTunnel(proxyPort)
      s2.destroy()
      await new Promise((r) => setTimeout(r, 20))

      // Re-register both healthy interfaces and inspect ordering under idle vs busy conditions
      proxy.updateInterfaces([
        iface('wan-slow', '10.0.0.11', '4G LTE Tether'),
        iface('wan-fast', '10.0.0.12', 'Gigabit Ethernet')
      ])

      const idleOrder = proxy.getInterfaceCandidates().map((c) => c.iface?.id ?? 'fallback')
      expect(idleOrder).toEqual(['wan-fast', 'wan-slow', 'fallback'])

      // Occupy wan-fast with an active tunnel -> score = 150 + avgRtt > wan-slow (~70ms + 0)
      await openTunnel(proxyPort)
      const loadedOrder = proxy.getInterfaceCandidates().map((c) => c.iface?.id ?? 'fallback')
      expect(loadedOrder[0]).toBe('wan-slow')
    } finally {
      for (const s of holdSockets) s.destroy()
      await proxy.stop()
      await new Promise<void>((resolve) => slowOrigin.close(() => resolve()))
    }
  })
})
