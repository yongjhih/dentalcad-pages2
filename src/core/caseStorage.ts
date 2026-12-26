import { parseStl, serializeBinaryStl } from './stl';
import type { CaseMetadata, ClinicalPhoto, DentalCase } from './types';

const DB_NAME = 'dentalcad-pages2-local-cases';
const DB_VERSION = 1;
const STORE_NAME = 'cases';
const ACTIVE_KEY = 'dentalcad-pages2:active-case-id';

interface StoredCaseRecord {
  id: string;
  title: string;
  createdAt: string;
  metadata: CaseMetadata;
  upperStlBuffer?: ArrayBuffer;
  lowerStlBuffer?: ArrayBuffer;
  photos: ClinicalPhoto[];
  synthetic: boolean;
}

const memoryStore = new Map<string, StoredCaseRecord>();
let memoryActiveId: string | null = null;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function toRecord(dentalCase: DentalCase): StoredCaseRecord {
  return {
    id: dentalCase.id,
    title: dentalCase.title,
    createdAt: dentalCase.createdAt,
    metadata: dentalCase.metadata,
    upperStlBuffer:
      dentalCase.upperStlBuffer ??
      (dentalCase.upperMesh ? serializeBinaryStl(dentalCase.upperMesh) : undefined),
    lowerStlBuffer:
      dentalCase.lowerStlBuffer ??
      (dentalCase.lowerMesh ? serializeBinaryStl(dentalCase.lowerMesh) : undefined),
    photos: dentalCase.photos,
    synthetic: dentalCase.synthetic,
  };
}

function fromRecord(record: StoredCaseRecord): DentalCase {
  return {
    id: record.id,
    title: record.title,
    createdAt: record.createdAt,
    metadata: record.metadata,
    upperMesh: record.upperStlBuffer ? parseStl(record.upperStlBuffer) : null,
    lowerMesh: record.lowerStlBuffer ? parseStl(record.lowerStlBuffer) : null,
    upperStlBuffer: record.upperStlBuffer,
    lowerStlBuffer: record.lowerStlBuffer,
    photos: record.photos,
    synthetic: record.synthetic,
  };
}

export async function saveLocalCase(dentalCase: DentalCase): Promise<void> {
  const record = toRecord(dentalCase);
  if (!hasIndexedDb()) {
    memoryStore.set(record.id, record);
    return;
  }
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function listLocalCases(): Promise<DentalCase[]> {
  if (!hasIndexedDb()) {
    return Array.from(memoryStore.values()).map(fromRecord);
  }
  const db = await openDb();
  const records = await new Promise<StoredCaseRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as StoredCaseRecord[]) ?? []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return records.map(fromRecord);
}

export async function deleteLocalCase(id: string): Promise<void> {
  if (!hasIndexedDb()) {
    memoryStore.delete(id);
    return;
  }
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function clearAllLocalCases(): Promise<void> {
  if (!hasIndexedDb()) {
    memoryStore.clear();
    memoryActiveId = null;
    return;
  }
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(ACTIVE_KEY);
  }
}

export function saveActiveCaseId(id: string): void {
  memoryActiveId = id;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(ACTIVE_KEY, id);
    } catch {
      // ignore storage quota errors
    }
  }
}

export function loadActiveCaseId(): string | null {
  if (typeof localStorage !== 'undefined') {
    try {
      return localStorage.getItem(ACTIVE_KEY) ?? memoryActiveId;
    } catch {
      return memoryActiveId;
    }
  }
  return memoryActiveId;
}
