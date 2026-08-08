import { defineConfig } from '@adonisjs/transmit'

export default defineConfig({
  // A stream that says nothing looks dead to everything between the browser and
  // here: traefik in production closes it, and the client is never told, so the
  // toasts it feeds sat on "running" for good. The ping is the traffic that
  // keeps the connection open and, when it stops arriving, what makes the
  // client redial.
  pingInterval: '30s',

  // No transport, so subscriptions live in this process's memory only. That
  // ties it to proc.json running a single instance: under pm2 cluster the SSE
  // stream and the POST that subscribes it to a channel land on different
  // processes, the subscribe silently fails, and every job event is broadcast
  // to nobody. Adding a transport here means also restricting the pg_notify
  // listener in start/scheduler.ts to one process, or each event is delivered
  // once per instance.
  transport: null,
})
