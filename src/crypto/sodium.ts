import sodium from 'libsodium-wrappers-sumo';

let initialized = false;

export async function initSodium(): Promise<void> {
  if (!initialized) {
    await sodium.ready;
    initialized = true;
  }
}

export function getSodium(): typeof sodium {
  if (!initialized) throw new Error('libsodium not initialized. Call initSodium() first.');
  return sodium;
}
