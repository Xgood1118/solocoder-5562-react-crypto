import { useState, useCallback } from 'react';
import {
  getNamespaces as dbGetNamespaces,
  createNamespace as dbCreateNamespace,
  deleteNamespace as dbDeleteNamespace,
  getKeysByNamespace,
  saveKey as dbSaveKey,
  deleteKey as dbDeleteKey,
  getKeyById as dbGetKeyById,
  type Namespace,
  type KeyRecord,
} from '@/db';
import { useAppStore } from '@/store';
import { wrapKey, unwrapKey, serializeWrappedKey, deserializeWrappedKey } from '@/crypto/keyWrapper';
import { base64ToBytes, bytesToBase64 } from '@/crypto/encoding';

export function useKeyStore() {
  const [namespaces, setNamespaces] = useState<Namespace[]>([]);
  const [keys, setKeys] = useState<KeyRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const currentNamespace = useAppStore((s) => s.currentNamespace);
  const masterPassword = useAppStore((s) => s.masterPassword);
  const setCurrentNamespace = useAppStore((s) => s.setCurrentNamespace);

  const getNamespaces = useCallback(async () => {
    setLoading(true);
    try {
      const result = await dbGetNamespaces();
      setNamespaces(result);
      return result;
    } finally {
      setLoading(false);
    }
  }, []);

  const createNamespace = useCallback(async (name: string) => {
    const ns = await dbCreateNamespace(name);
    setNamespaces((prev) => [...prev, ns]);
    return ns;
  }, []);

  const deleteNamespace = useCallback(async (id: string) => {
    await dbDeleteNamespace(id);
    setNamespaces((prev) => prev.filter((ns) => ns.id !== id));
    if (currentNamespace === id) {
      setCurrentNamespace('');
    }
  }, [currentNamespace, setCurrentNamespace]);

  const getKeys = useCallback(async (namespaceId: string) => {
    setLoading(true);
    try {
      const result = await getKeysByNamespace(namespaceId);
      setKeys(result);
      return result;
    } finally {
      setLoading(false);
    }
  }, []);

  const getKeyById = useCallback(async (id: string): Promise<KeyRecord | undefined> => {
    return dbGetKeyById(id);
  }, []);

  const saveEncryptedKey = useCallback(
    async (
      record: Omit<KeyRecord, 'id' | 'createdAt' | 'updatedAt' | 'wrappedKeyData'> & {
        keyData: Uint8Array;
      },
    ): Promise<KeyRecord> => {
      if (!masterPassword) {
        throw new Error('Vault is locked. Unlock first to save keys.');
      }

      const wrapped = await wrapKey(record.keyData, masterPassword);
      const serialized = serializeWrappedKey(wrapped);
      const wrappedData = new TextEncoder().encode(serialized);

      const saved = await dbSaveKey({
        namespaceId: record.namespaceId,
        alias: record.alias,
        type: record.type,
        algorithm: record.algorithm,
        wrappedKeyData: wrappedData.buffer,
      });
      setKeys((prev) => [...prev, saved]);
      return saved;
    },
    [masterPassword],
  );

  const getDecryptedKey = useCallback(
    async (keyId: string): Promise<Uint8Array> => {
      if (!masterPassword) {
        throw new Error('Vault is locked. Unlock first to access keys.');
      }

      const record = await dbGetKeyById(keyId);
      if (!record) {
        throw new Error('Key not found');
      }

      const serialized = new TextDecoder().decode(record.wrappedKeyData);
      const wrapped = deserializeWrappedKey(serialized);
      return unwrapKey(wrapped, masterPassword);
    },
    [masterPassword],
  );

  const saveRawKey = useCallback(
    async (record: Omit<KeyRecord, 'id' | 'createdAt' | 'updatedAt'>) => {
      const saved = await dbSaveKey(record);
      setKeys((prev) => [...prev, saved]);
      return saved;
    },
    [],
  );

  const deleteKeyFn = useCallback(async (id: string) => {
    await dbDeleteKey(id);
    setKeys((prev) => prev.filter((k) => k.id !== id));
  }, []);

  const exportKeyAsBase64 = useCallback(
    async (keyId: string): Promise<string> => {
      const keyData = await getDecryptedKey(keyId);
      return bytesToBase64(keyData);
    },
    [getDecryptedKey],
  );

  const importKeyFromBase64 = useCallback(
    async (
      base64Key: string,
      meta: Omit<KeyRecord, 'id' | 'createdAt' | 'updatedAt' | 'wrappedKeyData'>,
    ): Promise<KeyRecord> => {
      const keyData = base64ToBytes(base64Key);
      return saveEncryptedKey({
        ...meta,
        keyData,
      });
    },
    [saveEncryptedKey],
  );

  return {
    namespaces,
    keys,
    loading,
    currentNamespace,
    masterPassword,
    getNamespaces,
    createNamespace,
    deleteNamespace,
    getKeys,
    getKeyById,
    saveKey: saveRawKey,
    saveEncryptedKey,
    getDecryptedKey,
    deleteKey: deleteKeyFn,
    setCurrentNamespace,
    exportKeyAsBase64,
    importKeyFromBase64,
  };
}
