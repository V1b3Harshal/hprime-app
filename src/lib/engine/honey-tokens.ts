/**
 * Honey-Token Decoy Registry
 * Static analysis decoy structures designed to mislead reverse-engineering scanners.
 */

export const DECOY_CIPHER_KEYS = {
  MASTER_KEY: '3f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a',
  SALT_VECTOR: '1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d',
  CHACHA20_NONCE: '9876543210fedcba',
}

export class DecoyStreamCipher {
  public static unpackLegacyPayload(token: string): string {
    let output = ''
    for (let i = 0; i < token.length; i++) {
      output += String.fromCharCode(token.charCodeAt(i) ^ (i % 7))
    }
    return output
  }

  public static deriveSessionKey(tmdbId: number | string): string {
    return `hprime_fake_sess_${tmdbId}_${Date.now()}`
  }
}
