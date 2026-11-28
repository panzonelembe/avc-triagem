"use client"

import type { AssessmentResult, HistoryEntry } from "./avc"

const DB_NAME = "avc-triagem"
const STORE = "assessments"
const DB_VERSION = 1

type StoredEntry = {
  localId?: number
  created_at: string
  synced: boolean
  result: AssessmentResult
  input: Record<string, any>
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        const s = db.createObjectStore(STORE, { keyPath: "localId", autoIncrement: true })
        s.createIndex("synced", "synced", { unique: false })
        s.createIndex("created_at", "created_at", { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function withStore<T>(mode: IDBTransactionMode, cb: (store: IDBObjectStore) => Promise<T>) {
  const db = await openDB()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const store = tx.objectStore(STORE)
    cb(store)
      .then((v) => {
        tx.oncomplete = () => resolve(v)
      })
      .catch((err) => {
        tx.oncomplete = () => reject(err)
      })
    tx.onerror = () => reject(tx.error)
  })
}

export async function saveAssessment(result: AssessmentResult, input: Record<string, any>, synced: boolean) {
  const entry: StoredEntry = {
    created_at: result && (result as any).created_at ? (result as any).created_at : new Date().toISOString(),
    synced,
    result,
    input,
  }

  await withStore("readwrite", (store) => {
    return new Promise<void>((resolve, reject) => {
      const req = store.add(entry as any)
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
  })
}

export function normalizarRegistro(registro: Record<string, any>): HistoryEntry {
  const janelaTerapeutica = registro.janela_terapeutica ?? {
    estado: "desconhecido",
    nivel: null,
    mensagem: "Registo anterior à atualização: janela não calculada.",
    marcos: null,
  }
  return {
    ...registro,
    janela_estado: registro.janela_estado ?? janelaTerapeutica.estado ?? "desconhecido",
    janela_terapeutica: janelaTerapeutica,
    risco_basal: registro.risco_basal ?? { pontos: 0, fatores: [], piso_aplicado: null },
    sinais_alarme: registro.sinais_alarme ?? { positivo: false, presentes: [], nota: null },
    tags: Array.isArray(registro.tags) ? registro.tags : [],
    fatores_contribuintes: Array.isArray(registro.fatores_contribuintes)
      ? registro.fatores_contribuintes
      : [],
    sintomas_adicionais: Array.isArray(registro.sintomas_adicionais)
      ? registro.sintomas_adicionais
      : [],
    explicacao_narrativa:
      typeof registro.explicacao_narrativa === "string" ? registro.explicacao_narrativa : "",
    aviso_terapeutico: registro.aviso_terapeutico ?? null,
    aviso_pediatrico: registro.aviso_pediatrico ?? null,
  } as unknown as HistoryEntry
}

export async function getAllAssessments(): Promise<HistoryEntry[]> {
  return withStore("readonly", (store) => {
    return new Promise<HistoryEntry[]>((resolve, reject) => {
      const req = store.getAll()
      req.onsuccess = () => {
        const items = (req.result || []) as StoredEntry[]
        // Map to HistoryEntry shape — prefer server result.created_at when present
        const mapped: HistoryEntry[] = items
          .map((e) =>
            normalizarRegistro({
              ...(e.input as any),
              ...(e.result as any),
              created_at: e.created_at,
            })
          )
          .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
        resolve(mapped)
      }
      req.onerror = () => reject(req.error)
    })
  })
}

export async function clearAssessments(): Promise<void> {
  await withStore("readwrite", (store) => {
    return new Promise<void>((resolve, reject) => {
      const req = store.clear()
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
  })
}

export async function getPending(): Promise<Array<{ localId?: number; entry: StoredEntry }>> {
  return withStore("readonly", (store) => {
    return new Promise((resolve, reject) => {
      const req = store.getAll()
      req.onsuccess = () => {
        const items = (req.result || []) as StoredEntry[]
        const list = items
          .filter((entry) => !entry.synced)
          .map((entry) => ({ localId: entry.localId, entry }))
        resolve(list)
      }
      req.onerror = () => reject(req.error)
    })
  })
}

export async function markSynced(localId: number, updatedResult?: AssessmentResult) {
  await withStore("readwrite", (store) => {
    return new Promise<void>((resolve, reject) => {
      const getReq = store.get(localId)
      getReq.onsuccess = () => {
        const record = getReq.result as StoredEntry | undefined
        if (!record) return resolve()
        record.synced = true
        if (updatedResult) record.result = updatedResult
        const putReq = store.put(record as any)
        putReq.onsuccess = () => resolve()
        putReq.onerror = () => reject(putReq.error)
      }
      getReq.onerror = () => reject(getReq.error)
    })
  })
}

async function trySyncSingle(localId: number, payload: Record<string, any>) {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    const res = await fetch(`/api/avaliar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (!res.ok) throw new Error("sync failed")
    const result = (await res.json()) as AssessmentResult
    await markSynced(localId, result)
  } catch (err) {
    // leave unsynced — will try again later
  }
}

let _syncInitialized = false
export function initBackgroundSync() {
  if (typeof window === "undefined" || _syncInitialized) return
  _syncInitialized = true

  window.addEventListener("online", async () => {
    try {
      const pending = await getPending()
      for (const p of pending) {
        const payload = p.entry.input
        // fire and forget each sync; don't block UI
        trySyncSingle(p.localId as number, payload)
      }
    } catch (err) {
      // ignore
    }
  })
}

export default {
  saveAssessment,
  getAllAssessments,
  getPending,
  markSynced,
  initBackgroundSync,
}
