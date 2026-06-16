import { getSodium } from './sodium';

export function chacha20Encrypt(data: Uint8Array, key: Uint8Array, nonce: Uint8Array): Uint8Array {
  const sodium = getSodium();
  if (key.length !== 32) throw new Error(`ChaCha20 key must be 32 bytes, got ${key.length}`);
  if (nonce.length !== 12) throw new Error(`ChaCha20 nonce must be 12 bytes (IETF variant), got ${nonce.length}`);
  return sodium.crypto_stream_chacha20_ietf_xor(data, nonce, key);
}

export function chacha20Decrypt(data: Uint8Array, key: Uint8Array, nonce: Uint8Array): Uint8Array {
  return chacha20Encrypt(data, key, nonce);
}
