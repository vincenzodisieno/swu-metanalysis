import transmit from '@adonisjs/transmit/services/main'
import { middleware } from '#start/kernel'
import jobEvents from '#services/job_events_service'
import jobReaper from '#services/job_reaper_service'
import jobAlerts from '#services/job_alert_service'

transmit.registerRoutes((route) => {
  route.use(middleware.auth())
})

await jobEvents.startListener()
jobReaper.start()
jobAlerts.start()
