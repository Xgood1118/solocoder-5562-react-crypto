export type AESMode = 'ECB' | 'CBC' | 'CFB' | 'OFB' | 'CTR' | 'GCM';
export type AESKeySize = 128 | 192 | 256;

export interface AESResult {
  ciphertext: Uint8Array;
  iv: Uint8Array;
  tag?: Uint8Array;
}

function getAlgoName(keySize: AESKeySize, mode: AESMode): string {
  if (mode === 'GCM') return 'AES-GCM';
  if (mode === 'CTR') return 'AES-CTR';
  if (mode === 'CBC') return 'AES-CBC';
  if (mode === 'CFB') return 'AES-CFB';
  if (mode === 'OFB') return 'AES-OFB';
  if (mode === 'ECB') return 'AES-CBC';
  throw new Error(`Unsupported AES mode: ${mode}`);
}

function getIVLength(mode: AESMode): number {
  if (mode === 'GCM') return 12;
  return 16;
}

function generateIV(length: number): Uint8Array {
  const iv = new Uint8Array(length);
  crypto.getRandomValues(iv);
  return iv;
}

async function importKey(key: Uint8Array, mode: AESMode, usage: 'encrypt' | 'decrypt'): Promise<CryptoKey> {
  const keySize = key.length * 8;
  if (![128, 192, 256].includes(keySize)) {
    throw new Error(`Invalid AES key size: ${keySize}. Must be 128, 192, or 256 bits.`);
  }
  const algoName = getAlgoName(keySize as AESKeySize, mode);
  const usages: KeyUsage[] = [usage];

  const algo: AesKeyAlgorithm = {
    name: algoName,
    length: keySize,
  };

  return crypto.subtle.importKey('raw', key, algo, false, usages);
}

export async function aesEncrypt(
  data: Uint8Array,
  key: Uint8Array,
  mode: AESMode,
  iv?: Uint8Array,
): Promise<AESResult> {
  const keySize = key.length * 8;
  if (![128, 192, 256].includes(keySize)) {
    throw new Error(`Invalid AES key size: ${keySize}. Must be 128, 192, or 256 bits.`);
  }

  const ivLength = getIVLength(mode);
  const actualIV = iv ?? generateIV(ivLength);
  if (actualIV.length !== ivLength) {
    throw new Error(`Invalid IV length: expected ${ivLength} bytes, got ${actualIV.length}`);
  }

  const cryptoKey = await importKey(key, mode, 'encrypt');

  if (mode === 'ECB') {
    const zeroIV = new Uint8Array(16);
    const algo: AesCbcParams = { name: 'AES-CBC', iv: zeroIV };
    const encrypted = await crypto.subtle.encrypt(algo, cryptoKey, data);
    return { ciphertext: new Uint8Array(encrypted), iv: actualIV };
  }

  if (mode === 'GCM') {
    const algo: AesGcmParams = { name: 'AES-GCM', iv: actualIV };
    const encrypted = await crypto.subtle.encrypt(algo, cryptoKey, data);
    const full = new Uint8Array(encrypted);
    const ciphertext = full.slice(0, full.length - 16);
    const tag = full.slice(full.length - 16);
    return { ciphertext, iv: actualIV, tag };
  }

  if (mode === 'CTR') {
    const algo: AesCtrParams = { name: 'AES-CTR', counter: actualIV, length: 64 };
    const encrypted = await crypto.subtle.encrypt(algo, cryptoKey, data);
    return { ciphertext: new Uint8Array(encrypted), iv: actualIV };
  }

  if (mode === 'CBC') {
    const algo: AesCbcParams = { name: 'AES-CBC', iv: actualIV };
    const encrypted = await crypto.subtle.encrypt(algo, cryptoKey, data);
    return { ciphertext: new Uint8Array(encrypted), iv: actualIV };
  }

  if (mode === 'CFB') {
    const algo = { name: 'AES-CFB', iv: actualIV } as AesCbcParams;
    const encrypted = await crypto.subtle.encrypt(algo, cryptoKey, data);
    return { ciphertext: new Uint8Array(encrypted), iv: actualIV };
  }

  if (mode === 'OFB') {
    const algo = { name: 'AES-OFB', iv: actualIV } as AesCbcParams;
    const encrypted = await crypto.subtle.encrypt(algo, cryptoKey, data);
    return { ciphertext: new Uint8Array(encrypted), iv: actualIV };
  }

  throw new Error(`Unsupported AES mode: ${mode}`);
}

export async function aesDecrypt(
  ciphertext: Uint8Array,
  key: Uint8Array,
  mode: AESMode,
  iv: Uint8Array,
  tag?: Uint8Array,
): Promise<Uint8Array> {
  const keySize = key.length * 8;
  if (![128, 192, 256].includes(keySize)) {
    throw new Error(`Invalid AES key size: ${keySize}. Must be 128, 192, or 256 bits.`);
  }

  const cryptoKey = await importKey(key, mode, 'decrypt');

  if (mode === 'ECB') {
    const zeroIV = new Uint8Array(16);
    const algo: AesCbcParams = { name: 'AES-CBC', iv: zeroIV };
    const decrypted = await crypto.subtle.decrypt(algo, cryptoKey, ciphertext);
    return new Uint8Array(decrypted);
  }

  if (mode === 'GCM') {
    if (!tag) throw new Error('GCM mode requires an authentication tag for decryption');
    const combined = new Uint8Array(ciphertext.length + tag.length);
    combined.set(ciphertext, 0);
    combined.set(tag, ciphertext.length);
    const algo: AesGcmParams = { name: 'AES-GCM', iv };
    const decrypted = await crypto.subtle.decrypt(algo, cryptoKey, combined);
    return new Uint8Array(decrypted);
  }

  if (mode === 'CTR') {
    const algo: AesCtrParams = { name: 'AES-CTR', counter: iv, length: 64 };
    const decrypted = await crypto.subtle.decrypt(algo, cryptoKey, ciphertext);
    return new Uint8Array(decrypted);
  }

  if (mode === 'CBC') {
    const algo: AesCbcParams = { name: 'AES-CBC', iv };
    const decrypted = await crypto.subtle.decrypt(algo, cryptoKey, ciphertext);
    return new Uint8Array(decrypted);
  }

  if (mode === 'CFB') {
    const algo = { name: 'AES-CFB', iv } as AesCbcParams;
    const decrypted = await crypto.subtle.decrypt(algo, cryptoKey, ciphertext);
    return new Uint8Array(decrypted);
  }

  if (mode === 'OFB') {
    const algo = { name: 'AES-OFB', iv } as AesCbcParams;
    const decrypted = await crypto.subtle.decrypt(algo, cryptoKey, ciphertext);
    return new Uint8Array(decrypted);
  }

  throw new Error(`Unsupported AES mode: ${mode}`);
}
