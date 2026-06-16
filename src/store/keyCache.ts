import { create } from 'zustand';

interface KeyCacheState {
  keys: Map<string, CryptoKey>;
  setKey: (id: string, key: CryptoKey) => void;
  getKey: (id: string) => CryptoKey | undefined;
  clearAll: () => void;
}

export const useKeyCacheStore = create<KeyCacheState>()((set, get) => ({
  keys: new Map(),

  setKey: (id, key) => {
    const next = new Map(get().keys);
    next.set(id, key);
    set({ keys: next });
  },

  getKey: (id) => get().keys.get(id),

  clearAll: () => set({ keys: new Map() }),
}));
