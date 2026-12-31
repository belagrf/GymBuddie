import { parseGymData, serializeGymData, type Category } from '@/domain/gymData'
import { browserStorage } from '@/domain/storage'

export const GYM_STORAGE_KEY = 'gymbuddie:data:v2'
export const LEGACY_STORAGE_KEY = 'gymData'
export const LEGACY_BACKUP_KEY = 'gymbuddie:backup:gymData:v1'
export const RECOVERY_BACKUP_KEY = 'gymbuddie:backup:invalid-data:v2'
export const PRE_IMPORT_BACKUP_KEY = 'gymbuddie:backup:before-import:v2'
export const LAST_EXPORT_KEY = 'gymbuddie:meta:last-export'
export const LAST_IMPORT_KEY = 'gymbuddie:meta:last-import'

export const BACKUP_KEY_PREFIX = 'gymbuddie:backup:'
const MAX_COPIES_PER_BACKUP = 3

export type PersistenceStatus = 'ready' | 'saved' | 'synced' | 'error'

/**
 * Why writes are refused: `unpreserved-data` means stored data could not be read or fully
 * sanitized and no recovery copy fit into storage; `newer-version` means another app
 * version wrote a format this one does not understand.
 */
export type WriteBlockReason = 'unpreserved-data' | 'newer-version'

export const STORAGE_UNAVAILABLE =
  'Dieser Browser lässt GymBuddie nichts speichern, zum Beispiel weil Website-Daten blockiert sind. Erlaube Website-Daten für diese Seite und lade sie neu.'

export function writeBlockMessage(reason: WriteBlockReason): string {
  return reason === 'newer-version'
    ? 'Deine Daten wurden mit einer neueren GymBuddie-Version gespeichert. Bitte lade die App neu, damit sie sich aktualisiert. Bis dahin werden keine Änderungen gespeichert.'
    : 'Gespeicherte Daten konnten nicht gelesen werden, und für eine Sicherungskopie war kein Platz. Lade die Rohdaten hier über „Rohdaten herunterladen“ herunter oder verwirf sie. Bis dahin werden keine Änderungen gespeichert. Ein normales Backup enthält die unlesbaren Daten nicht.'
}

export interface InitialData {
  categories: Category[]
  status: PersistenceStatus
  error: string | null
  storage: Storage | null
  knownRaw: string | null
  writeBlock: WriteBlockReason | null
}

export function isQuotaError(error: unknown): boolean {
  return (
    typeof DOMException !== 'undefined' &&
    error instanceof DOMException &&
    (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')
  )
}

export function saveErrorMessage(error: unknown): string {
  if (isQuotaError(error)) {
    return 'Der Gerätespeicher ist voll. Sichere ein Backup und lösche nicht mehr benötigte Kopien in den Einstellungen unter „Daten sichern“.'
  }
  return 'Die Änderung konnte auf diesem Gerät nicht gespeichert werden.'
}

function backupSlots(baseKey: string): string[] {
  return Array.from({ length: MAX_COPIES_PER_BACKUP }, (_, index) =>
    index === 0 ? baseKey : `${baseKey}:${index + 1}`,
  )
}

/**
 * Stores an exact raw payload in the first free slot of a bounded backup family. Returns
 * true only if this payload is now preserved, either freshly written or already present.
 */
export function preserveRawBackup(storage: Storage, baseKey: string, rawData: string): boolean {
  try {
    for (const key of backupSlots(baseKey)) {
      const existing = storage.getItem(key)
      if (existing === rawData) return true
      if (existing === null) {
        storage.setItem(key, rawData)
        return true
      }
    }
  } catch {
    // Treated as "not preserved" below.
  }
  return false
}

export function describeBackupKey(key: string): string {
  const match = /^(.*?)(?::(\d+))?$/.exec(key)
  const baseKey = match?.[1] ?? key
  const suffix = match?.[2] ? ` (${match[2]})` : ''

  switch (baseKey) {
    case LEGACY_BACKUP_KEY:
      return `Originaldaten vor der Umstellung auf das neue Speicherformat${suffix}`
    case RECOVERY_BACKUP_KEY:
      return `Unveränderte Kopie beschädigter oder bereinigter Daten${suffix}`
    case PRE_IMPORT_BACKUP_KEY:
      return `Datenstand vor dem letzten Import${suffix}`
    default:
      return `Sicherungskopie${suffix}`
  }
}

function loadLegacyData(
  storage: Storage,
  legacyRaw: string,
  currentRaw: string | null,
  replacesCorruptData: boolean,
): InitialData {
  const parsed = parseGymData(legacyRaw)
  if (!parsed.ok) {
    return {
      categories: [],
      status: 'error',
      error: `Alte Trainingsdaten konnten nicht geladen werden: ${parsed.error} Sie bleiben unverändert gespeichert.`,
      storage,
      knownRaw: currentRaw,
      writeBlock: null,
    }
  }

  // The backup is the exact original string, not a re-serialized approximation.
  const backupSaved = preserveRawBackup(storage, LEGACY_BACKUP_KEY, legacyRaw)
  const serialized = serializeGymData(parsed.categories)
  let knownRaw = currentRaw
  let error: string | null = null

  try {
    storage.setItem(GYM_STORAGE_KEY, serialized)
    knownRaw = serialized
  } catch (storageError) {
    error = `Die alten Trainingsdaten wurden geladen, konnten aber nicht im neuen Format gespeichert werden. ${saveErrorMessage(storageError)}`
  }

  // Only remove the collision-prone old key once both the backup and new copy exist.
  if (backupSaved && error === null) {
    try {
      storage.removeItem(LEGACY_STORAGE_KEY)
    } catch {
      // Keeping the old key is safe; the versioned key wins on the next load.
    }
  }

  if (error === null && replacesCorruptData) {
    error =
      'Die aktuellen Daten waren beschädigt und wurden als Kopie gesichert. Es wurde der ältere Datenstand wiederhergestellt. Bitte prüfe deine Daten.'
  } else if (error === null && parsed.issues.length > 0) {
    error = backupSaved
      ? 'Einige beschädigte alte Einträge wurden übersprungen. Das unveränderte Original findest du in den Einstellungen unter „Daten sichern“.'
      : 'Einige beschädigte alte Einträge wurden übersprungen. Das Original bleibt unter dem alten Speicherschlüssel erhalten, konnte aber nicht zusätzlich gesichert werden.'
  }

  return {
    categories: parsed.categories,
    status: error === null ? 'saved' : 'error',
    error,
    storage,
    knownRaw,
    writeBlock: null,
  }
}

export function loadInitialData(): InitialData {
  const storage = browserStorage()
  if (!storage) {
    return {
      categories: [],
      status: 'error',
      error: STORAGE_UNAVAILABLE,
      storage: null,
      knownRaw: null,
      writeBlock: null,
    }
  }

  let currentRaw: string | null
  let legacyRaw: string | null
  try {
    currentRaw = storage.getItem(GYM_STORAGE_KEY)
    legacyRaw = storage.getItem(LEGACY_STORAGE_KEY)
  } catch {
    return {
      categories: [],
      status: 'error',
      error:
        'Der Browser verweigert den Zugriff auf den lokalen Speicher. Gespeicherte Daten konnten nicht gelesen werden.',
      storage,
      knownRaw: null,
      writeBlock: null,
    }
  }

  if (currentRaw === null) {
    if (legacyRaw !== null) return loadLegacyData(storage, legacyRaw, null, false)
    return {
      categories: [],
      status: 'ready',
      error: null,
      storage,
      knownRaw: null,
      writeBlock: null,
    }
  }

  const parsed = parseGymData(currentRaw)

  if (!parsed.ok) {
    if (parsed.reason === 'unsupported-version') {
      // Never fall back to older data or overwrite a format written by a newer version.
      return {
        categories: [],
        status: 'error',
        error: parsed.error,
        storage,
        knownRaw: currentRaw,
        writeBlock: 'newer-version',
      }
    }

    // Keep the exact unreadable payload before anything can replace it.
    const backupSaved = preserveRawBackup(storage, RECOVERY_BACKUP_KEY, currentRaw)
    if (!backupSaved) {
      return {
        categories: [],
        status: 'error',
        error: `Gespeicherte Trainingsdaten konnten nicht gelesen werden: ${parsed.error}`,
        storage,
        knownRaw: currentRaw,
        writeBlock: 'unpreserved-data',
      }
    }
    if (legacyRaw !== null) return loadLegacyData(storage, legacyRaw, currentRaw, true)

    return {
      categories: [],
      status: 'error',
      error: `Gespeicherte Trainingsdaten konnten nicht gelesen werden: ${parsed.error} Eine unveränderte Kopie findest du in den Einstellungen unter „Daten sichern“.`,
      storage,
      knownRaw: currentRaw,
      writeBlock: null,
    }
  }

  if (!parsed.needsRewrite) {
    return {
      categories: parsed.categories,
      status: 'ready',
      error: null,
      storage,
      knownRaw: currentRaw,
      writeBlock: null,
    }
  }

  const backupSaved = preserveRawBackup(storage, RECOVERY_BACKUP_KEY, currentRaw)
  if (!backupSaved && parsed.issues.length > 0) {
    // Rewriting would drop the skipped entries for good, so keep the original untouched.
    return {
      categories: parsed.categories,
      status: 'error',
      error:
        'Einige gespeicherte Einträge sind beschädigt und wurden ausgeblendet. Für eine Sicherungskopie war kein Platz.',
      storage,
      knownRaw: currentRaw,
      writeBlock: 'unpreserved-data',
    }
  }

  const serialized = serializeGymData(parsed.categories)
  try {
    storage.setItem(GYM_STORAGE_KEY, serialized)
  } catch (error) {
    return {
      categories: parsed.categories,
      status: 'error',
      error: saveErrorMessage(error),
      storage,
      knownRaw: currentRaw,
      writeBlock: null,
    }
  }

  return {
    categories: parsed.categories,
    status: parsed.issues.length > 0 ? 'error' : 'saved',
    error:
      parsed.issues.length > 0
        ? 'Einige beschädigte gespeicherte Einträge wurden übersprungen. Das unveränderte Original findest du in den Einstellungen unter „Daten sichern“.'
        : null,
    storage,
    knownRaw: serialized,
    writeBlock: null,
  }
}

export function updatedAtOf(raw: string | null): string | null {
  const match = raw ? /^\{"app":"GymBuddie","version":\d+,"updatedAt":"([^"]+)"/.exec(raw) : null
  return match?.[1] && !Number.isNaN(Date.parse(match[1])) ? match[1] : null
}
