import { setTimeout as wait } from 'node:timers/promises'

export type DiscordPicture = {
  /** Where to take it from: Discord is given the file, so it stays there whatever happens here. */
  address: string
  alt: string
  /** Blurred until somebody clicks on it. */
  isHidden: boolean
}

export type DiscordMessage = { text: string; pictures: DiscordPicture[] }

/** What the webhook is called on its server. Throws on an address that answers to nobody. */
export async function webhookName(webhook: string): Promise<string> {
  const response = await fetch(webhook, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`Discord does not know this webhook: HTTP ${response.status}`)
  const { name } = (await response.json()) as { name?: string | null }
  return name ?? 'webhook'
}

/**
 * Posts a message with its pictures, over more than one when they are many. All of them are
 * fetched before the first one leaves: a picture that is not there must not cut a post in half.
 */
export async function sendToDiscord(webhook: string, message: DiscordMessage): Promise<void> {
  const files: Blob[] = []
  for (const picture of message.pictures) files.push(await fetchPicture(picture.address))

  for (let first = 0; first < files.length; first += PICTURES_IN_A_MESSAGE) {
    const last = first + PICTURES_IN_A_MESSAGE
    const text = first === 0 ? message.text : ''
    await send(webhook, text, message.pictures.slice(first, last), files.slice(first, last))
  }
}

async function fetchPicture(address: string): Promise<Blob> {
  const response = await fetch(address, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`${address} answered HTTP ${response.status}`)
  return response.blob()
}

async function send(webhook: string, text: string, pictures: DiscordPicture[], files: Blob[]) {
  const names = pictures.map(
    ({ isHidden }, index) => `${isHidden ? 'SPOILER_' : ''}${index + 1}.jpg`
  )
  const body = new FormData()
  body.append(
    'payload_json',
    JSON.stringify({
      content: text,
      // Players choose their own names, and one of them may be "@everyone".
      allowed_mentions: { parse: [] },
      attachments: pictures.map(({ alt }, id) => ({ id, filename: names[id], description: alt })),
    })
  )
  for (const [id, file] of files.entries()) body.append(`files[${id}]`, file, names[id])

  const response = await post(webhook, body)
  if (!response.ok) {
    const reason = await response.text()
    throw new Error(`Discord refused the message: HTTP ${response.status} ${reason.slice(0, 200)}`)
  }
}

/** Discord takes a few messages at a time, and says how long to wait before the next. */
async function post(webhook: string, body: FormData): Promise<Response> {
  const ask = () =>
    // `wait` makes it answer after the message is there, and say why when it is not.
    fetch(`${webhook}?wait=true`, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  const response = await ask()
  if (response.status !== TOO_MANY) return response

  const { retry_after: seconds } = (await response.json()) as { retry_after?: number }
  await wait(Math.min(seconds ?? 1, LONGEST_WAIT) * 1_000)
  return ask()
}

const PICTURES_IN_A_MESSAGE = 10
const TIMEOUT_MS = 60_000
const TOO_MANY = 429
/** In seconds. Longer than this, the job is better off trying again later. */
const LONGEST_WAIT = 30
