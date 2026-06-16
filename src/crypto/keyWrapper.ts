import { textToBytes, bytesToBase64, base64ToBytes } from './encoding';
import { deriveKey } from './kdf';

export interface WrappedKey {
  encryptedData: Uint8Array;
  salt: Uint8Array;
  iv: Uint8Array;
  iterations: number;
}

const PBKDF2_ITERATIONS = 600000;
const KEY_LENGTH = 32;
const IV_LENGTH = 12;
const SALT_LENGTH = 16;

async function getMasterKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const passwordBytes = textToBytes(password);
  const derivedBytes = await deriveKey(passwordBytes, salt, 'pbkdf2', KEY_LENGTH, { iterations });
  
  return crypto.subtle.importKey(
    'raw',
    derivedBytes,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function wrapKey(keyData: Uint8Array, password: string): Promise<WrappedKey> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  
  const masterKey = await getMasterKey(password, salt, PBKDF2_ITERATIONS);
  
  const encryptedData = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      masterKey,
      keyData,
    ),
  );
  
  return {
    encryptedData,
    salt,
    iv,
    iterations: PBKDF2_ITERATIONS,
  };
}

export async function unwrapKey(wrapped: WrappedKey, password: string): Promise<Uint8Array> {
  const masterKey = await getMasterKey(password, wrapped.salt, wrapped.iterations);
  
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: wrapped.iv },
    masterKey,
    wrapped.encryptedData,
  );
  
  return new Uint8Array(decrypted);
}

export function serializeWrappedKey(wrapped: WrappedKey): string {
  const data = {
    encryptedData: bytesToBase64(wrapped.encryptedData),
    salt: bytesToBase64(wrapped.salt),
    iv: bytesToBase64(wrapped.iv),
    iterations: wrapped.iterations,
  };
  return JSON.stringify(data);
}

export function deserializeWrappedKey(serialized: string): WrappedKey {
  const data = JSON.parse(serialized);
  return {
    encryptedData: base64ToBytes(data.encryptedData),
    salt: base64ToBytes(data.salt),
    iv: base64ToBytes(data.iv),
    iterations: data.iterations,
  };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const passwordBytes = textToBytes(password);
  const hash = await deriveKey(passwordBytes, salt, 'pbkdf2', KEY_LENGTH, { iterations: PBKDF2_ITERATIONS });
  
  const data = {
    hash: bytesToBase64(hash),
    salt: bytesToBase64(salt),
    iterations: PBKDF2_ITERATIONS,
  };
  return JSON.stringify(data);
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  try {
    const data = JSON.parse(storedHash);
    const salt = base64ToBytes(data.salt);
    const passwordBytes = textToBytes(password);
    
    const hash = await deriveKey(passwordBytes, salt, 'pbkdf2', KEY_LENGTH, { iterations: data.iterations });
    const hashBase64 = bytesToBase64(hash);
    
    return hashBase64 === data.hash;
  } catch {
    return false;
  }
}
