import { getSodium } from './sodium';
import forge from 'node-forge';

export type HashAlgorithm =
  | 'SHA-1'
  | 'SHA-224'
  | 'SHA-256'
  | 'SHA-384'
  | 'SHA-512'
  | 'SHA3-224'
  | 'SHA3-256'
  | 'SHA3-384'
  | 'SHA3-512'
  | 'MD5'
  | 'BLAKE2b'
  | 'BLAKE2s'
  | 'RIPEMD-160';

function getWebCryptoAlgo(algo: HashAlgorithm): string {
  switch (algo) {
    case 'SHA-1':
    case 'SHA-224':
    case 'SHA-256':
    case 'SHA-384':
    case 'SHA-512':
    case 'SHA3-224':
    case 'SHA3-256':
    case 'SHA3-384':
    case 'SHA3-512':
      return algo;
    default:
      return '';
  }
}

function isWebCryptoAlgo(algo: HashAlgorithm): boolean {
  return !!getWebCryptoAlgo(algo);
}

async function webCryptoHash(algo: HashAlgorithm, data: Uint8Array): Promise<Uint8Array> {
  const hash = await crypto.subtle.digest(getWebCryptoAlgo(algo), data);
  return new Uint8Array(hash);
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return bytes;
}

function md5Hash(data: Uint8Array): Uint8Array {
  const md = forge.md.md5.create();
  md.update(forge.util.binary.raw.encode(data));
  return hexToBytes(md.digest().toHex());
}

function blake2bHash(data: Uint8Array): Uint8Array {
  const sodium = getSodium();
  return sodium.crypto_generichash(sodium.crypto_generichash_BYTES, data);
}

function blake2sHash(data: Uint8Array): Uint8Array {
  const sodium = getSodium();
  if (typeof (sodium as { crypto_generichash_blake2s_salt_personal?: unknown }).crypto_generichash_blake2s_salt_personal === 'function') {
    const out = new Uint8Array(32);
    (sodium as unknown as { crypto_generichash_blake2s_salt_personal: (out: Uint8Array, data: Uint8Array, salt: null, personal: null) => void }).crypto_generichash_blake2s_salt_personal(out, data, null, null);
    return out;
  }
  throw new Error('BLAKE2s is not supported by this version of libsodium');
}

type ForgeMD = {
  create: () => {
    update: (data: string) => void;
    digest: () => { toHex: () => string };
  };
};

function ripemd160Hash(data: Uint8Array): Uint8Array {
  const forgeExt = forge as { md?: { ripemd160?: ForgeMD } };
  if (forgeExt.md && forgeExt.md.ripemd160) {
    const md = forgeExt.md.ripemd160.create();
    md.update(forge.util.binary.raw.encode(data));
    return hexToBytes(md.digest().toHex());
  }
  throw new Error('RIPEMD-160 is not available in node-forge');
}

export async function hashData(algo: HashAlgorithm, data: Uint8Array): Promise<Uint8Array> {
  if (isWebCryptoAlgo(algo)) {
    return webCryptoHash(algo, data);
  }
  switch (algo) {
    case 'MD5':
      return md5Hash(data);
    case 'BLAKE2b':
      return blake2bHash(data);
    case 'BLAKE2s':
      return blake2sHash(data);
    case 'RIPEMD-160':
      return ripemd160Hash(data);
    default:
      throw new Error(`Unsupported hash algorithm: ${algo}`);
  }
}

function getHmacAlgo(algo: HashAlgorithm): string {
  switch (algo) {
    case 'SHA-1':
    case 'SHA-224':
    case 'SHA-256':
    case 'SHA-384':
    case 'SHA-512':
    case 'SHA3-224':
    case 'SHA3-256':
    case 'SHA3-384':
    case 'SHA3-512':
      return algo;
    default:
      return '';
  }
}

export async function hmacCompute(
  algo: HashAlgorithm,
  key: Uint8Array,
  data: Uint8Array,
): Promise<Uint8Array> {
  const hmacAlgo = getHmacAlgo(algo);
  if (hmacAlgo) {
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      key,
      { name: 'HMAC', hash: hmacAlgo },
      false,
      ['sign'],
    );
    const signature = await crypto.subtle.sign('HMAC', cryptoKey, data);
    return new Uint8Array(signature);
  }

  if (algo === 'MD5') {
    const hmac = forge.hmac.create();
    hmac.start('md5', forge.util.binary.raw.encode(key));
    hmac.update(forge.util.binary.raw.encode(data));
    return hexToBytes(hmac.digest().toHex());
  }

  if (algo === 'RIPEMD-160') {
    const forgeExt = forge as { md?: { ripemd160?: unknown } };
    if (forgeExt.md && forgeExt.md.ripemd160) {
      const hmacObj = forge.hmac.create() as { start: (algo: string, key: string) => void; update: (data: string) => void; digest: () => { toHex: () => string } };
      hmacObj.start('ripemd160', forge.util.binary.raw.encode(key));
      hmacObj.update(forge.util.binary.raw.encode(data));
      return hexToBytes(hmacObj.digest().toHex());
    }
    throw new Error('RIPEMD-160 HMAC is not available');
  }

  throw new Error(`HMAC not supported for algorithm: ${algo}`);
}
