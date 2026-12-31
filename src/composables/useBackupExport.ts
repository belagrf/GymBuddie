import { downloadTextFile } from '@/composables/download'
import { toLocalDateKey, useGymStore } from '@/stores/gymStore'

export type ShareOutcome = 'shared' | 'cancelled' | 'unavailable' | 'failed'
export type DownloadOutcome = 'downloaded' | 'empty' | 'failed'

export const NOTHING_TO_EXPORT = 'Es gibt noch keine Trainingsdaten, die gesichert werden können.'

function backupFileName(extension: 'json' | 'txt') {
  return `gymbuddie-backup-${toLocalDateKey()}.${extension}`
}

/**
 * Shared backups are .txt files: Chromium refuses to share .json files even though canShare()
 * accepts them. The contents are the same, and the import reads both.
 */
function shareableFile(contents: string, name: string) {
  return new File([contents], name, { type: 'text/plain' })
}

/** Whether this browser can hand a file to the system share sheet (iOS/Android, some desktops). */
function detectFileSharing(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function') return false
  try {
    return navigator.canShare({ files: [shareableFile('{}', 'probe.txt')] })
  } catch {
    return false
  }
}

/**
 * Exports a backup either through the share sheet, so it can go straight to iCloud, Drive, mail
 * or a chat, or as a downloaded file. Both record the export for the backup reminder.
 */
export function useBackupExport() {
  const gymStore = useGymStore()
  const canShareFiles = detectFileSharing()

  async function shareBackup(): Promise<ShareOutcome> {
    if (!canShareFiles) return 'unavailable'
    const contents = gymStore.exportData()
    // The download fallback explains why there is no backup.
    if (contents === null) return 'failed'
    const file = shareableFile(contents, backupFileName('txt'))
    try {
      await navigator.share({ files: [file], title: 'GymBuddie-Backup' })
    } catch (error) {
      return error instanceof DOMException && error.name === 'AbortError' ? 'cancelled' : 'failed'
    }
    gymStore.markExported()
    return 'shared'
  }

  function downloadBackup(): DownloadOutcome {
    const contents = gymStore.exportData()
    if (contents === null) return 'empty'
    try {
      downloadTextFile(backupFileName('json'), contents)
    } catch {
      return 'failed'
    }
    gymStore.markExported()
    return 'downloaded'
  }

  return { canShareFiles, shareBackup, downloadBackup }
}
