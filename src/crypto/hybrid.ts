import { aesEncrypt, aesDecrypt } from './aes';
import { rsaEncrypt, rsaDecrypt } from './rsa';

export interface HybridEncryptResult {
  encryptedData: Uint8Array;
  encryptedKey: Uint8Array;
  iv: Uint8Array;
  tag: Uint8Array;
  salt: Uint8Array;
}

export async function hybridEncrypt(
  data: Uint8Array,
  publicKey: CryptoKey,
): Promise<HybridEncryptResult> {
  const aesKey = new Uint8Array(32);
  crypto.getRandomValues(aesKey);

  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);

  const { ciphertext, iv, tag } = await aesEncrypt(data, aesKey, 'GCM');

  const encryptedKey = await rsaEncrypt(publicKey, aesKey);

  return {
    encryptedData: ciphertext,
    encryptedKey,
    iv,
    tag: tag!,
    salt,
  };
}

export async function hybridDecrypt(
  result: HybridEncryptResult,
  privateKey: CryptoKey,
): Promise<Uint8Array> {
  const aesKey = await rsaDecrypt(privateKey, result.encryptedKey);

  const decrypted = await aesDecrypt(
    result.encryptedData,
    aesKey,
    'GCM',
    result.iv,
    result.tag,
  );

  return decrypted;
}
