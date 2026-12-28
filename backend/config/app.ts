import { BlockList, isIPv6 } from 'node:net'
import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { defineConfig } from '@adonisjs/core/http'

export const appUrl = env.get('APP_URL')

/**
 * The addresses the reverse proxy can answer from: the swarm's own networks.
 *
 * Only loopback was trusted, so behind traefik every reader had the proxy's address and
 * shared one quota on the login: twenty attempts by anybody locked out everybody.
 */
const privateNetworks = new BlockList()
privateNetworks.addSubnet('10.0.0.0', 8)
privateNetworks.addSubnet('172.16.0.0', 12)
privateNetworks.addSubnet('192.168.0.0', 16)
privateNetworks.addSubnet('127.0.0.0', 8)
privateNetworks.addAddress('::1', 'ipv6')

export const http = defineConfig({
  // No address at all when whoever asked has already hung up, as some crawlers do.
  trustProxy: (address: string | undefined) =>
    address !== undefined && privateNetworks.check(address, isIPv6(address) ? 'ipv6' : 'ipv4'),
  generateRequestId: true,
  allowMethodSpoofing: false,
  useAsyncLocalStorage: false,
  redirect: {
    forwardQueryString: true,
  },
  cookie: {
    domain: '',
    path: '/',
    maxAge: '2h',
    httpOnly: true,
    secure: app.inProduction,
    sameSite: 'lax',
  },
})
