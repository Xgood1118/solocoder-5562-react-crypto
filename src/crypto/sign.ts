import { getSodium } from './sodium';

export type SignatureAlgorithm = 'RSA-PSS' | 'RSASSA-PKCS1-v1_5' | 'Ed25519' | 'ECDSA-P256' | 'ECDSA-P384';

export interface SignKeyPair {
  publicKey: CryptoKey | Uint8Array;
  privateKey: CryptoKey | Uint8Array;
  algorithm: SignatureAlgorithm;
}

function getWebCryptoSignAlgo(algo: SignatureAlgorithm): string {
  switch (algo) {
    case 'RSA-PSS':
      return 'RSA-PSS';
    case 'RSASSA-PKCS1-v1_5':
      return 'RSASSA-PKCS1-v1_5';
    case 'ECDSA-P256':
    case 'ECDSA-P384':
      return 'ECDSA';
    default:
      return '';
  }
}

export async function generateSignKeyPair(algo: SignatureAlgorithm): Promise<SignKeyPair> {
  const webCryptoAlgo = getWebCryptoSignAlgo(algo);

  if (algo === 'Ed25519') {
    const sodium = getSodium();
    const keyPair = sodium.crypto_sign_keypair();
    return {
      publicKey: keyPair.publicKey,
      privateKey: keyPair.privateKey,
      algorithm: algo,
    };
  }

  if (algo === 'RSA-PSS' || algo === 'RSASSA-PKCS1-v1_5') {
    const keyPair = await crypto.subtle.generateKey(
      {
        name: webCryptoAlgo,
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify'],
    );
    return {
      publicKey: keyPair.publicKey,
      privateKey: keyPair.privateKey,
      algorithm: algo,
    };
  }

  if (algo === 'ECDSA-P256' || algo === 'ECDSA-P384') {
    const namedCurve = algo === 'ECDSA-P256' ? 'P-256' : 'P-384';
    const keyPair = await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve },
      true,
      ['sign', 'verify'],
    );
    return {
      publicKey: keyPair.publicKey,
      privateKey: keyPair.privateKey,
      algorithm: algo,
    };
  }

  throw new Error(`Unsupported signature algorithm: ${algo}`);
}

export async function signData(
  data: Uint8Array,
  privateKey: CryptoKey | Uint8Array,
  algorithm: SignatureAlgorithm,
): Promise<Uint8Array> {
  if (algorithm === 'Ed25519') {
    const sodium = getSodium();
    const signature = sodium.crypto_sign_detached(data, privateKey as Uint8Array);
    return signature;
  }

  const key = privateKey as CryptoKey;

  if (algorithm === 'RSA-PSS') {
    const signature = await crypto.subtle.sign(
      { name: 'RSA-PSS', saltLength: 32 },
      key,
      data,
    );
    return new Uint8Array(signature);
  }

  if (algorithm === 'RSASSA-PKCS1-v1_5') {
    const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, data);
    return new Uint8Array(signature);
  }

  if (algorithm === 'ECDSA-P256' || algorithm === 'ECDSA-P384') {
    const hashAlgo = algorithm === 'ECDSA-P256' ? 'SHA-256' : 'SHA-384';
    const signature = await crypto.subtle.sign(
      { name: 'ECDSA', hash: hashAlgo },
      key,
      data,
    );
    return new Uint8Array(signature);
  }

  throw new Error(`Unsupported signature algorithm: ${algorithm}`);
}

export async function verifySignature(
  data: Uint8Array,
  signature: Uint8Array,
  publicKey: CryptoKey | Uint8Array,
  algorithm: SignatureAlgorithm,
): Promise<boolean> {
  if (algorithm === 'Ed25519') {
    const sodium = getSodium();
    return sodium.crypto_sign_verify_detached(signature, data, publicKey as Uint8Array);
  }

  const key = publicKey as CryptoKey;

  if (algorithm === 'RSA-PSS') {
    return crypto.subtle.verify(
      { name: 'RSA-PSS', saltLength: 32 },
      key,
      signature,
      data,
    );
  }

  if (algorithm === 'RSASSA-PKCS1-v1_5') {
    return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, data);
  }

  if (algorithm === 'ECDSA-P256' || algorithm === 'ECDSA-P384') {
    const hashAlgo = algorithm === 'ECDSA-P256' ? 'SHA-256' : 'SHA-384';
    return crypto.subtle.verify(
      { name: 'ECDSA', hash: hashAlgo },
      key,
      signature,
      data,
    );
  }

  throw new Error(`Unsupported signature algorithm: ${algorithm}`);
}
