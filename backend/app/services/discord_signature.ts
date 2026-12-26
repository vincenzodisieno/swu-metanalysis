import { createPublicKey, verify } from 'node:crypto'

/** What a raw Ed25519 key needs in front of it to be read as a public key file. */
const ED25519_HEADER = Buffer.from('302a300506032b6570032100', 'hex')

/**
 * Whether Discord itself sent this request.
 *
 * The address is public, so the signature is the only thing that tells Discord from
 * anybody else, and Discord sends wrong ones on purpose to see them refused.
 */
export function isSignedByDiscord(
  publicKey: string,
  request: { signature: string; timestamp: string; body: string }
): boolean {
  try {
    const key = createPublicKey({
      key: Buffer.concat([ED25519_HEADER, Buffer.from(publicKey, 'hex')]),
      format: 'der',
      type: 'spki',
    })
    const signed = Buffer.from(request.timestamp + request.body)
    return verify(null, signed, key, Buffer.from(request.signature, 'hex'))
  } catch {
    // A key or a signature of the wrong length: not something Discord sent.
    return false
  }
}
