import { UsageEventSchema } from '#database/schema'
import {
  type SLOW_REQUEST,
  type Audience,
  type Device,
  type UsageEventName,
} from '#constants/usage'

export default class UsageEvent extends UsageEventSchema {
  declare name: UsageEventName | typeof SLOW_REQUEST
  declare audience: Audience
  declare device: Device
}
