import { setTimeout as wait } from 'node:timers/promises'

/**
 * Instagram's own publishing API, for a professional account that signed in with Instagram:
 * no Facebook page, and no review by Meta as long as the account belongs to whoever runs
 * the application. Instagram fetches the pictures itself, so their addresses are public.
 *
 * https://developers.facebook.com/docs/instagram-platform/content-publishing/
 */
export type InstagramAccount = { id: string; token: string }

/** `alt` is what Instagram reads to who cannot see the picture; a story has none. */
export type InstagramPicture = { address: string; alt: string }

export async function whoIs(token: string): Promise<{ id: string; username: string }> {
  const profile = await read<{ user_id: string; username: string }>(`${VERSION}/me`, token, {
    fields: 'user_id,username',
  })
  return { id: String(profile.user_id), username: profile.username }
}

/** A token lives sixty days and can be renewed from its second day on. */
export async function renewToken(token: string): Promise<{ token: string; seconds: number }> {
  // The one call documented without a version in its path.
  const renewed = await read<{ access_token: string; expires_in: number }>(
    'refresh_access_token',
    token,
    { grant_type: 'ig_refresh_token' }
  )
  return { token: renewed.access_token, seconds: renewed.expires_in }
}

/** Hands the pictures over; what comes back is published with `publishContainer`. */
export async function prepareCarousel(
  account: InstagramAccount,
  pictures: InstagramPicture[],
  caption: string
): Promise<string> {
  if (pictures.length === 1) {
    const [{ address, alt }] = pictures
    return createContainer(account, { image_url: address, alt_text: alt, caption })
  }

  const children: string[] = []
  for (const { address, alt } of pictures) {
    const item = { image_url: address, alt_text: alt, is_carousel_item: true }
    children.push(await createContainer(account, item))
  }
  for (const child of children) await untilReady(account, child)
  return createContainer(account, { media_type: 'CAROUSEL', children: children.join(','), caption })
}

/** One picture, gone after a day. Instagram takes neither a caption nor a link on it. */
export const prepareStory = (
  account: InstagramAccount,
  { address }: InstagramPicture
): Promise<string> => createContainer(account, { image_url: address, media_type: 'STORIES' })

/** Returns the address of the post, or null where Instagram does not say it. */
export async function publishContainer(
  account: InstagramAccount,
  container: string
): Promise<string | null> {
  await untilReady(account, container)
  const { id } = await send(`${account.id}/media_publish`, account.token, {
    creation_id: container,
  })
  // The post is out: not knowing its address is no reason to say it failed.
  const media = await read<{ permalink?: string }>(`${VERSION}/${id}`, account.token, {
    fields: 'permalink',
  }).catch(() => null)
  return media?.permalink ?? null
}

export type ContainerState = 'IN_PROGRESS' | 'FINISHED' | 'PUBLISHED' | 'EXPIRED' | 'ERROR'

export async function containerState(
  account: InstagramAccount,
  container: string
): Promise<ContainerState> {
  const answer = await read<{ status_code: ContainerState }>(
    `${VERSION}/${container}`,
    account.token,
    { fields: 'status_code' }
  )
  return answer.status_code
}

async function createContainer(
  account: InstagramAccount,
  fields: Record<string, string | boolean>
): Promise<string> {
  const { id } = await send(`${account.id}/media`, account.token, fields)
  return id
}

async function untilReady(account: InstagramAccount, container: string): Promise<void> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const state = await containerState(account, container)
    if (state === 'FINISHED') return
    if (state !== 'IN_PROGRESS') throw new Error(`Instagram turned a picture down: ${state}`)
    await wait(BETWEEN_ATTEMPTS_MS)
  }
  throw new Error('Instagram did not finish reading the pictures in time')
}

function read<T>(path: string, token: string, fields: Record<string, string>): Promise<T> {
  const query = new URLSearchParams({ ...fields, access_token: token })
  return answerOf<T>(`${API}/${path}?${query}`, {})
}

function send(
  path: string,
  token: string,
  fields: Record<string, string | boolean>
): Promise<{ id: string }> {
  return answerOf(`${API}/${VERSION}/${path}`, {
    method: 'POST',
    headers: { 'authorization': `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(fields),
  })
}

/** What Instagram says went wrong is written for people, and is all an error carries. */
async function answerOf<T>(address: string, options: RequestInit): Promise<T> {
  const response = await fetch(address, { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) })
  const body = (await response.json().catch(() => null)) as
    (T & { error?: { message?: string } }) | null
  if (!response.ok || !body) {
    throw new Error(body?.error?.message ?? `Instagram answered ${response.status}`)
  }
  return body
}

const API = 'https://graph.instagram.com'
const VERSION = 'v27.0'
const TIMEOUT_MS = 60_000
const ATTEMPTS = 30
const BETWEEN_ATTEMPTS_MS = 4_000
