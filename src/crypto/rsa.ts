import { pemToArrayBuffer, arrayBufferToPem } from './encoding';

export type RSAKeySize = 1024 | 2048 | 4096;

export interface RSAKeyPair {
  publicKey: CryptoKey;
  privateKey: CryptoKey;
}

export async function generateRSAKeyPair(modulusLength: RSAKeySize = 2048): Promise<RSAKeyPair> {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt'],
  );
  return { publicKey: keyPair.publicKey, privateKey: keyPair.privateKey };
}

export async function rsaEncrypt(publicKey: CryptoKey, data: Uint8Array): Promise<Uint8Array> {
  const encrypted = await crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    publicKey,
    data,
  );
  return new Uint8Array(encrypted);
}

export async function rsaDecrypt(privateKey: CryptoKey, ciphertext: Uint8Array): Promise<Uint8Array> {
  const decrypted = await crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    privateKey,
    ciphertext,
  );
  return new Uint8Array(decrypted);
}

export async function exportPublicKeyPEM(publicKey: CryptoKey): Promise<string> {
  const exported = await crypto.subtle.exportKey('spki', publicKey);
  return arrayBufferToPem(exported, 'PUBLIC KEY');
}

export async function exportPrivateKeyPEM(privateKey: CryptoKey): Promise<string> {
  const exported = await crypto.subtle.exportKey('pkcs8', privateKey);
  return arrayBufferToPem(exported, 'PRIVATE KEY');
}

export async function exportEncryptedPrivateKeyPEM(
  privateKey: CryptoKey,
  password: string,
): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const wrappingKey = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey'],
  );
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const wrapped = await crypto.subtle.wrapKey('pkcs8', privateKey, wrappingKey, {
    name: 'AES-GCM',
    iv,
  });

  const combined = new Uint8Array(16 + 12 + wrapped.byteLength);
  combined.set(salt, 0);
  combined.set(iv, 16);
  combined.set(new Uint8Array(wrapped), 28);

  return arrayBufferToPem(combined.buffer, 'ENCRYPTED PRIVATE KEY');
}

export async function importPublicKeyPEM(pem: string): Promise<CryptoKey> {
  const buffer = pemToArrayBuffer(pem);
  return crypto.subtle.importKey(
    'spki',
    buffer,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    true,
    ['encrypt'],
  );
}

export async function importPrivateKeyPEM(pem: string): Promise<CryptoKey> {
  const buffer = pemToArrayBuffer(pem);
  return crypto.subtle.importKey(
    'pkcs8',
    buffer,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    true,
    ['decrypt'],
  );
}
