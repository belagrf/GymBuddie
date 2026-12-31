import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import BackupReminder from '@/components/BackupReminder.vue'
import { LAST_EXPORT_KEY, useGymStore } from '@/stores/gymStore'
import { TODAY, button, pushCategory, seed, setToday } from '../support'

let wrapper: VueWrapper | undefined

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  setToday()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('BackupReminder', () => {
  it('appears after 14 days without a backup when data changed, and can be snoozed', async () => {
    seed([pushCategory()])
    localStorage.setItem(LAST_EXPORT_KEY, '2026-06-20T10:00:00.000Z')
    wrapper = mount(BackupReminder, { props: { today: TODAY } })
    expect(wrapper.text()).toContain('Dein letztes Backup ist 23 Tage alt.')

    await button(wrapper, 'Später').trigger('click')
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('stays hidden when nothing changed since the last backup or it is recent', () => {
    seed([pushCategory()], '2026-06-01T10:00:00.000Z')
    localStorage.setItem(LAST_EXPORT_KEY, '2026-06-02T10:00:00.000Z')
    wrapper = mount(BackupReminder, { props: { today: TODAY } })
    expect(wrapper.find('section').exists()).toBe(false)
    wrapper.unmount()

    setActivePinia(createPinia())
    seed([pushCategory()])
    localStorage.setItem(LAST_EXPORT_KEY, '2026-07-11T10:00:00.000Z')
    wrapper = mount(BackupReminder, { props: { today: TODAY } })
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('counts from the first set when there was never a backup, and uses the share sheet', async () => {
    seed([pushCategory([{ date: '2026-06-01', sets: [{ id: 'old', weight: 50, reps: 8 }] }])])
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { ...navigator, canShare: () => true, share })
    wrapper = mount(BackupReminder, { props: { today: TODAY } })
    expect(wrapper.text()).toContain('Du hast noch kein Backup erstellt.')

    await button(wrapper, 'Backup teilen').trigger('click')
    await flushPromises()
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ title: 'GymBuddie-Backup' }))
    // Chromium rejects .json files in the share sheet, so the same contents go out as text.
    const [file] = (share.mock.calls[0]?.[0] as { files: [File] }).files
    expect(file.name).toBe('gymbuddie-backup-2026-07-13.txt')
    expect(file.type).toBe('text/plain')
    expect(useGymStore().previewBackup(await file.text()).ok).toBe(true)
    expect(useGymStore().lastExportAt).not.toBeNull()
  })

  it('treats a restored backup as a fresh baseline for the reminder', () => {
    seed([pushCategory()], '2026-07-12T10:00:00.000Z')
    localStorage.setItem('gymbuddie:meta:last-import', '2026-07-12T10:00:00.000Z')
    wrapper = mount(BackupReminder, { props: { today: TODAY } })
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('keeps the snooze across a reload and shows the reminder again when it expires', async () => {
    seed([pushCategory()])
    localStorage.setItem(LAST_EXPORT_KEY, '2026-06-20T10:00:00.000Z')
    wrapper = mount(BackupReminder, { props: { today: TODAY } })
    await button(wrapper, 'Später').trigger('click')
    wrapper.unmount()

    setActivePinia(createPinia())
    wrapper = mount(BackupReminder, { props: { today: TODAY } })
    expect(wrapper.find('section').exists()).toBe(false)
    wrapper.unmount()

    vi.setSystemTime(new Date(2026, 6, 16, 18, 1))
    setActivePinia(createPinia())
    wrapper = mount(BackupReminder, { props: { today: '2026-07-16' } })
    expect(wrapper.find('section').exists()).toBe(true)
  })

  it('reminds exactly from the 14th day after the last backup, counting from the first set otherwise', () => {
    seed([pushCategory()])
    localStorage.setItem(LAST_EXPORT_KEY, new Date(2026, 5, 30, 18, 1).toISOString())
    wrapper = mount(BackupReminder, { props: { today: TODAY } })
    expect(wrapper.find('section').exists()).toBe(false)
    wrapper.unmount()

    setActivePinia(createPinia())
    localStorage.setItem(LAST_EXPORT_KEY, new Date(2026, 5, 29, 18, 0).toISOString())
    wrapper = mount(BackupReminder, { props: { today: TODAY } })
    expect(wrapper.find('section').exists()).toBe(true)
    wrapper.unmount()

    setActivePinia(createPinia())
    localStorage.removeItem(LAST_EXPORT_KEY)
    seed([
      pushCategory([
        { date: '2026-07-12', sets: [{ id: 'n', weight: 50, reps: 8 }] },
        { date: '2026-06-01', sets: [{ id: 'o', weight: 50, reps: 8 }] },
      ]),
    ])
    wrapper = mount(BackupReminder, { props: { today: TODAY } })
    expect(wrapper.text()).toContain('Du hast noch kein Backup erstellt.')
  })

  it('falls back to a download when the share sheet fails', async () => {
    seed([pushCategory([{ date: '2026-06-01', sets: [{ id: 'old', weight: 50, reps: 8 }] }])])
    vi.stubGlobal('navigator', {
      ...navigator,
      canShare: () => true,
      share: vi.fn().mockRejectedValue(new DOMException('blocked', 'NotAllowedError')),
    })
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fallback')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    wrapper = mount(BackupReminder, { props: { today: TODAY } })

    await button(wrapper, 'Backup teilen').trigger('click')
    await flushPromises()
    expect(click).toHaveBeenCalledTimes(1)
    expect(useGymStore().lastExportAt).not.toBeNull()
  })
})
