import { openDB, type IDBPDatabase, type DBSchema } from 'idb';

export type OperationType =
  | 'encrypt'
  | 'decrypt'
  | 'sign'
  | 'verify'
  | 'hash'
  | 'keygen'
  | 'import'
  | 'export'
  | 'certgen'
  | 'lock'
  | 'unlock';

export interface Namespace {
  id: string;
  name: string;
  createdAt: number;
}

export interface KeyRecord {
  id: string;
  namespaceId: string;
  alias: string;
  type: string;
  algorithm: string;
  wrappedKeyData: ArrayBuffer;
  createdAt: number;
  updatedAt: number;
}

export interface AuditEntry {
  id: string;
  timestamp: number;
  operation: OperationType;
  algorithm: string;
  inputSummary: string;
  resultStatus: 'success' | 'failure';
  errorMessage?: string;
}

export interface Setting {
  id: string;
  value: unknown;
}

interface CryptoVaultDB extends DBSchema {
  namespaces: {
    key: string;
    value: Namespace;
    indexes: { name: string };
  };
  keys: {
    key: string;
    value: KeyRecord;
    indexes: { namespaceId: string; alias: string; type: string };
  };
  audit: {
    key: string;
    value: AuditEntry;
    indexes: { timestamp: number; operation: string };
  };
  settings: {
    key: string;
    value: Setting;
  };
}

const DB_NAME = 'cryptovault-db';
const DB_VERSION = 1;

let dbInstance: IDBPDatabase<CryptoVaultDB> | null = null;

export async function initDB(): Promise<IDBPDatabase<CryptoVaultDB>> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB<CryptoVaultDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      const nsStore = db.createObjectStore('namespaces', { keyPath: 'id' });
      nsStore.createIndex('name', 'name');

      const keyStore = db.createObjectStore('keys', { keyPath: 'id' });
      keyStore.createIndex('namespaceId', 'namespaceId');
      keyStore.createIndex('alias', 'alias');
      keyStore.createIndex('type', 'type');

      const auditStore = db.createObjectStore('audit', { keyPath: 'id' });
      auditStore.createIndex('timestamp', 'timestamp');
      auditStore.createIndex('operation', 'operation');

      db.createObjectStore('settings', { keyPath: 'id' });
    },
  });

  return dbInstance;
}

export async function createNamespace(name: string): Promise<Namespace> {
  const db = await initDB();
  const ns: Namespace = {
    id: crypto.randomUUID(),
    name,
    createdAt: Date.now(),
  };
  await db.add('namespaces', ns);
  return ns;
}

export async function getNamespaces(): Promise<Namespace[]> {
  const db = await initDB();
  return db.getAll('namespaces');
}

export async function deleteNamespace(id: string): Promise<void> {
  const db = await initDB();
  await db.delete('namespaces', id);
}

export async function saveKey(record: Omit<KeyRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<KeyRecord> {
  const db = await initDB();
  const entry: KeyRecord = {
    ...record,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  await db.add('keys', entry);
  return entry;
}

export async function getKeysByNamespace(namespaceId: string): Promise<KeyRecord[]> {
  const db = await initDB();
  return db.getAllFromIndex('keys', 'namespaceId', namespaceId);
}

export async function getKeyById(id: string): Promise<KeyRecord | undefined> {
  const db = await initDB();
  return db.get('keys', id);
}

export async function deleteKey(id: string): Promise<void> {
  const db = await initDB();
  await db.delete('keys', id);
}

export async function updateKey(id: string, changes: Partial<Omit<KeyRecord, 'id' | 'createdAt'>>): Promise<void> {
  const db = await initDB();
  const existing = await db.get('keys', id);
  if (!existing) throw new Error(`Key not found: ${id}`);
  const updated: KeyRecord = {
    ...existing,
    ...changes,
    updatedAt: Date.now(),
  };
  await db.put('keys', updated);
}

export async function addAuditEntry(entry: AuditEntry): Promise<void> {
  const db = await initDB();
  await db.add('audit', entry);
}

export async function getAuditEntries(): Promise<AuditEntry[]> {
  const db = await initDB();
  return db.getAll('audit');
}

export async function clearAuditEntries(): Promise<void> {
  const db = await initDB();
  await db.clear('audit');
}

export async function getSetting<T = unknown>(id: string): Promise<T | undefined> {
  const db = await initDB();
  const record = await db.get('settings', id);
  return record ? (record.value as T) : undefined;
}

export async function saveSetting(id: string, value: unknown): Promise<void> {
  const db = await initDB();
  await db.put('settings', { id, value });
}
