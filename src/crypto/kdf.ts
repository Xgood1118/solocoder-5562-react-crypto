import { getSodium } from './sodium';

export type KDFType = 'pbkdf2' | 'scrypt' | 'argon2id';

export interface KDFParams {
  iterations?: number;
  memoryCost?: number;
  parallelism?: number;
}

async function pbkdf2Derive(
  password: Uint8Array,
  salt: Uint8Array,
  keyLength: number,
  iterations: number,
): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey('raw', password, 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    keyLength * 8,
  );
  return new Uint8Array(bits);
}

async function scryptDerive(
  password: Uint8Array,
  salt: Uint8Array,
  keyLength: number,
): Promise<Uint8Array> {
  const sodium = getSodium();
  return sodium.crypto_pwhash_scryptsalsa208sha256(
    keyLength,
    password,
    salt,
    sodium.crypto_pwhash_scryptsalsa208sha256_OPSLIMIT_INTERACTIVE,
    sodium.crypto_pwhash_scryptsalsa208sha256_MEMLIMIT_INTERACTIVE,
  );
}

async function argon2idDerive(
  password: Uint8Array,
  salt: Uint8Array,
  keyLength: number,
  memoryCost?: number,
): Promise<Uint8Array> {
  const sodium = getSodium();
  return sodium.crypto_pwhash(
    keyLength,
    password,
    salt,
    sodium.crypto_pwhash_OPSLIMIT_INTERACTIVE,
    memoryCost ?? sodium.crypto_pwhash_MEMLIMIT_INTERACTIVE,
    sodium.crypto_pwhash_ALG_ARGON2ID13,
  );
}

export async function deriveKey(
  password: Uint8Array,
  salt: Uint8Array,
  kdf: KDFType,
  keyLength: number,
  params?: KDFParams,
): Promise<Uint8Array> {
  if (keyLength <= 0) throw new Error('keyLength must be a positive integer');

  switch (kdf) {
    case 'pbkdf2':
      return pbkdf2Derive(password, salt, keyLength, params?.iterations ?? 600000);
    case 'scrypt':
      return scryptDerive(password, salt, keyLength);
    case 'argon2id':
      return argon2idDerive(password, salt, keyLength, params?.memoryCost);
    default:
      throw new Error(`Unsupported KDF: ${kdf}`);
  }
}
