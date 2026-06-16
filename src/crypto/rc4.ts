export function rc4Encrypt(data: Uint8Array, key: Uint8Array): Uint8Array {
  if (key.length === 0) throw new Error('RC4 key must not be empty');
  const S = new Uint8Array(256);
  for (let i = 0; i < 256; i++) S[i] = i;
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + S[i] + key[i % key.length]) & 0xff;
    const tmp = S[i];
    S[i] = S[j];
    S[j] = tmp;
  }
  const output = new Uint8Array(data.length);
  let i2 = 0;
  let j2 = 0;
  for (let k = 0; k < data.length; k++) {
    i2 = (i2 + 1) & 0xff;
    j2 = (j2 + S[i2]) & 0xff;
    const tmp = S[i2];
    S[i2] = S[j2];
    S[j2] = tmp;
    output[k] = data[k] ^ S[(S[i2] + S[j2]) & 0xff];
  }
  return output;
}

export function rc4Decrypt(data: Uint8Array, key: Uint8Array): Uint8Array {
  return rc4Encrypt(data, key);
}
