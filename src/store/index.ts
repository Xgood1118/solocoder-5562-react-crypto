import { create } from 'zustand';
import { useKeyCacheStore } from './keyCache';
import { verifyPassword, hashPassword } from '@/crypto/keyWrapper';
import { getSetting, saveSetting } from '@/db';

interface AppState {
  isLocked: boolean;
  isInitialized: boolean;
  hasMasterPassword: boolean;
  isFirstTime: boolean;
  lastActivity: number;
  lockTimeout: number;
  currentNamespace: string;
  encoding: 'hex' | 'base64';
  masterPassword: string | null;

  setLocked: (locked: boolean) => void;
  setInitialized: (init: boolean) => void;
  setHasMasterPassword: (has: boolean) => void;
  setIsFirstTime: (isFirst: boolean) => void;
  updateActivity: () => void;
  setLockTimeout: (timeout: number) => void;
  setCurrentNamespace: (ns: string) => void;
  setEncoding: (enc: 'hex' | 'base64') => void;
  setMasterPassword: (password: string | null) => void;
  checkAutoLock: () => boolean;
  lock: () => void;
  setupMasterPassword: (password: string) => Promise<void>;
  unlock: (password: string) => Promise<boolean>;
  checkMasterPasswordExists: () => Promise<void>;
}

export const useAppStore = create<AppState>()((set, get) => ({
  isLocked: true,
  isInitialized: false,
  hasMasterPassword: false,
  isFirstTime: true,
  lastActivity: Date.now(),
  lockTimeout: 30 * 60 * 1000,
  currentNamespace: '',
  encoding: 'hex',
  masterPassword: null,

  setLocked: (locked) => set({ isLocked: locked }),

  setInitialized: (init) => set({ isInitialized: init }),

  setHasMasterPassword: (has) => set({ hasMasterPassword: has }),

  setIsFirstTime: (isFirst) => set({ isFirstTime: isFirst }),

  updateActivity: () => set({ lastActivity: Date.now() }),

  setLockTimeout: (timeout) => set({ lockTimeout: timeout }),

  setCurrentNamespace: (ns) => set({ currentNamespace: ns }),

  setEncoding: (enc) => set({ encoding: enc }),

  setMasterPassword: (password) => set({ masterPassword: password }),

  checkAutoLock: () => {
    const { lastActivity, lockTimeout } = get();
    return Date.now() - lastActivity >= lockTimeout;
  },

  lock: () => {
    useKeyCacheStore.getState().clearAll();
    set({ isLocked: true, lastActivity: Date.now(), masterPassword: null });
  },

  setupMasterPassword: async (password: string) => {
    const hashed = await hashPassword(password);
    await saveSetting('masterPasswordHash', hashed);
    set({ hasMasterPassword: true, isFirstTime: false, masterPassword: password });
  },

  unlock: async (password: string): Promise<boolean> => {
    const storedHash = await getSetting<string>('masterPasswordHash');
    if (!storedHash) return false;
    
    const valid = await verifyPassword(password, storedHash);
    if (valid) {
      set({ isLocked: false, masterPassword: password });
    }
    return valid;
  },

  checkMasterPasswordExists: async () => {
    const storedHash = await getSetting<string>('masterPasswordHash');
    const hasPassword = !!storedHash;
    set({ hasMasterPassword: hasPassword, isFirstTime: !hasPassword });
  },
}));
