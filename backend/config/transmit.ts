import { defineConfig } from '@adonisjs/transmit'

export default defineConfig({
  pingInterval: false,
  // No transport, so subscriptions live in this process's memory only. That
  // ties it to proc.json running a single instance: under pm2 cluster the SSE
  // stream and the POST that subscribes it to a channel land on different
  // processes, the subscribe silently fails, and every job event is broadcast
  // to nobody. Adding a transport here means also restricting the pg_notify
  // listener in start/scheduler.ts to one process, or each event is delivered
  // once per instance.
  transport: null,
})
