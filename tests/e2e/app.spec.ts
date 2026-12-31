import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function analyzeAccessibility(page: Page) {
  // Never measure contrast mid-transition, when elements are still partly transparent.
  await page.waitForFunction(
    () => !document.querySelector('[class*="-enter-active"], [class*="-leave-active"]'),
  )
  return new AxeBuilder({ page }).analyze()
}

async function waitForServiceWorker(page: Page) {
  await page.evaluate(async () => {
    const serviceWorker = (navigator as unknown as { serviceWorker: { ready: Promise<unknown> } })
      .serviceWorker
    await serviceWorker.ready
  })
}

test('loads the application without detectable accessibility violations', async ({
  page,
  browserName,
}) => {
  await page.goto('./')

  await expect(page.getByRole('heading', { level: 1, name: 'GymBuddie' })).toBeVisible()
  if (browserName === 'chromium') {
    await waitForServiceWorker(page)
    await expect(page.getByRole('status')).toContainText('offline verfügbar')
  }

  const accessibilityScanResults = await analyzeAccessibility(page)
  expect(accessibilityScanResults.violations).toEqual([])
})

test('registers its service worker and reloads offline', async ({ context, page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright supports service workers in Chromium only')
  await page.goto('./')

  await waitForServiceWorker(page)
  await page.reload()

  await expect
    .poll(() =>
      page.evaluate(() =>
        Boolean(
          (navigator as unknown as { serviceWorker: { controller: unknown } }).serviceWorker
            .controller,
        ),
      ),
    )
    .toBe(true)

  await context.setOffline(true)
  await page.reload()

  await expect(page.getByRole('heading', { level: 1, name: 'GymBuddie' })).toBeVisible()
  const loadedFonts = await page.evaluate(async () => {
    const fonts = await Promise.all(
      ['400 16px Barlow', '600 16px Barlow', '600 16px "Barlow Condensed"'].map((font) =>
        document.fonts.load(font),
      ),
    )
    return fonts.flat().map(({ status }) => status)
  })
  expect(loadedFonts).toEqual(['loaded', 'loaded', 'loaded'])
})

async function expectNoOverflow(page: Page) {
  const { clientWidth, scrollWidth } = await page.evaluate(() => document.documentElement)
  expect(scrollWidth).toBe(clientWidth)
}

/** From the empty app to the first exercise screen. */
async function createExercise(page: Page) {
  await page.getByLabel('Name der ersten Kategorie').fill('Push')
  await page.getByRole('button', { name: 'Kategorie anlegen' }).click()
  await page.getByLabel('Name der Übung').fill('Bankdrücken')
  await page.getByRole('button', { name: 'Übung hinzufügen' }).click()
  await page.getByRole('link', { name: 'Bankdrücken' }).click()
}

async function saveSet(page: Page, weight: string, reps: string) {
  await page.getByLabel('Gewicht (kg)').fill(weight)
  await page.getByLabel('Wiederholungen').fill(reps)
  await page.getByRole('button', { name: /^Satz \d+ speichern$/ }).click()
}

test('supports the core workout flow at a 320px viewport without overflow', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
  await createExercise(page)
  await saveSet(page, '62,5', '8')

  await expect(page.getByText('Satz 1 gespeichert: 62,5 kg × 8')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Satz 1: .* von heute ändern/ })).toHaveText(
    '62,5 kg × 8',
  )
  // The next set can be saved right away, above the running rest timer.
  await expect(page.getByLabel('Gewicht (kg)')).toHaveValue('62,5')
  await expect(page.getByRole('timer')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Satz 2 speichern' })).toBeInViewport({ ratio: 1 })
  await expectNoOverflow(page)
  expect((await analyzeAccessibility(page)).violations).toEqual([])
})

test('repeats the last training with one tap per set, without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 763 })
  await seedTraining(page)
  await page.getByRole('link', { name: 'Bankdrücken' }).click()

  for (const set of [1, 2]) {
    const save = page.getByRole('button', { name: `Satz ${set} speichern` })
    await expect(save).toBeInViewport({ ratio: 1 })
    await save.click()
    // A second tap this soon would count as a double tap.
    await page.waitForTimeout(1_050)
  }

  await expect(page.getByRole('button', { name: /von heute ändern/ })).toHaveText([
    '60 kg × 8',
    '62,5 kg × 6',
  ])
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await page.getByRole('link', { name: 'Weiter mit Dips' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Dips' })).toBeVisible()

  // "Next exercise" replaces the screen, so one step back leads to the plan.
  await page.goBack()
  await expect(page.getByText('Heute 2 Sätze in 1 Übung')).toBeVisible()
})

test('migrates legacy local data and preserves an exact backup', async ({ page }) => {
  await page.goto('./')

  const legacyRaw = await page.evaluate(() => {
    const now = new Date()
    const date = [
      now.getFullYear().toString().padStart(4, '0'),
      (now.getMonth() + 1).toString().padStart(2, '0'),
      now.getDate().toString().padStart(2, '0'),
    ].join('-')
    const raw = JSON.stringify([
      {
        id: 'legacy-category',
        name: 'Push',
        exercises: [
          {
            id: 'legacy-exercise',
            name: 'Bankdrücken',
            history: [{ date, weight: 60, reps: 8, sets: 3 }],
          },
        ],
      },
    ])

    localStorage.removeItem('gymbuddie:data:v2')
    localStorage.setItem('gymData', raw)
    return raw
  })

  await page.reload()

  await expect(page.getByText('Heute 3 Sätze in 1 Übung')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Bankdrücken' })).toContainText(
    'Heute: 60 kg × 8, 8, 8',
  )

  const migratedStorage = await page.evaluate(() => ({
    backup: localStorage.getItem('gymbuddie:backup:gymData:v1'),
    current: JSON.parse(localStorage.getItem('gymbuddie:data:v2') ?? '{}') as {
      version?: number
    },
    legacy: localStorage.getItem('gymData'),
  }))

  expect(migratedStorage.backup).toBe(legacyRaw)
  expect(migratedStorage.current.version).toBe(2)
  expect(migratedStorage.legacy).toBeNull()
})

async function focusedElement(page: Page) {
  return page.evaluate(() => {
    const element = document.activeElement
    if (!element || element === document.body) return 'BODY'
    return element.id || element.getAttribute('aria-label') || element.textContent?.trim() || ''
  })
}

test('keeps keyboard focus on a meaningful control through a keyboard-only flow', async ({
  page,
}) => {
  await page.goto('./')

  await page.getByLabel('Name der ersten Kategorie').focus()
  await page.keyboard.type('Push')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Name der Übung')).toBeFocused()
  await page.keyboard.type('Bankdrücken')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Name der Übung')).toHaveValue('')
  await expect(page.getByLabel('Name der Übung')).toBeFocused()
  await page.keyboard.press('Escape')
  expect(await focusedElement(page)).toMatch(/^add-exercise-/)

  await page.getByRole('link', { name: 'Bankdrücken' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Bankdrücken' })).toBeFocused()

  await page.getByLabel('Gewicht (kg)').focus()
  await page.keyboard.type('62,5')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Wiederholungen')).toBeFocused()
  await page.keyboard.type('8')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Satz 2 speichern' })).toBeFocused()

  const set = page.getByRole('button', { name: /^Satz 1: .* von heute ändern/ })
  await set.focus()
  await page.keyboard.press('Enter')
  expect(await focusedElement(page)).toMatch(/^edit-weight-/)
  await page.keyboard.press('Escape')
  await expect(set).toBeFocused()

  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Satz löschen' }).focus()
  await page.keyboard.press('Enter')
  expect(await focusedElement(page)).toMatch(/^delete-cancel-/)
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Satz 1 speichern' })).toBeFocused()

  await page.getByRole('button', { name: 'Bearbeiten' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Name der Übung')).toBeFocused()
  await page.getByRole('button', { name: 'Übung löschen' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Behalten' })).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'GymBuddie' })).toBeFocused()

  await page.getByRole('link', { name: 'Plan bearbeiten' }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Kategorie Push löschen' }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Plan bearbeiten' })).toBeFocused()
})

test('reviews, imports, and restores backups without accessibility violations', async ({
  page,
}, testInfo) => {
  await page.goto('./')
  await createExercise(page)
  await saveSet(page, '70', '5')
  await page.goto('./#/einstellungen')

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Backup herunterladen' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^gymbuddie-backup-\d{4}-\d{2}-\d{2}\.json$/)
  const backupPath = testInfo.outputPath('backup.json')
  await download.saveAs(backupPath)

  const wrongFile = testInfo.outputPath('wrong.json')
  await import('node:fs/promises').then((fs) => fs.writeFile(wrongFile, '[]'))
  await page.locator('#import-input').setInputFiles(wrongFile)
  await expect(page.getByRole('alert')).toContainText('kein GymBuddie-Backup')
  await expect(page.getByRole('button', { name: 'Daten ersetzen' })).toHaveCount(0)

  // Change the data so the restore is observable, then import the earlier backup.
  await page.goto('./#/plan')
  await page.getByRole('button', { name: 'Kategorie Push umbenennen' }).click()
  await page.getByLabel('Neuer Name der Kategorie').fill('Push Day')
  expect((await analyzeAccessibility(page)).violations).toEqual([])
  await page.getByRole('button', { name: 'Umbenennen', exact: true }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Push Day' })).toBeVisible()

  await page.goto('./#/einstellungen')
  await page.locator('#import-input').setInputFiles(backupPath)
  const review = page.getByRole('group', { name: /importieren\?/ })
  await expect(review).toContainText('1 Kategorie, 1 Übung, 1 Satz')
  await expect(page.locator('#import-review-heading')).toBeFocused()
  expect((await analyzeAccessibility(page)).violations).toEqual([])

  await page.getByRole('button', { name: 'Daten ersetzen' }).click()
  await expect(page.getByText(/^Backup importiert/)).toBeVisible()
  await expect(page.getByText('Datenstand vor dem letzten Import')).toBeVisible()
  const categoryNames = () =>
    page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('gymbuddie:data:v2') ?? '{}') as {
        categories: { name: string }[]
      }
      return data.categories.map(({ name }) => name)
    })
  expect(await categoryNames()).toEqual(['Push'])

  await page
    .getByRole('button', { name: 'Datenstand vor dem letzten Import wiederherstellen' })
    .click()
  await page.getByRole('button', { name: 'Daten ersetzen' }).click()
  await expect.poll(categoryNames).toEqual(['Push Day'])
})

test('opens the app from index.html and unknown paths instead of a blank page', async ({
  page,
  browserName,
}) => {
  await page.goto('./index.html')
  await expect(page.getByRole('heading', { level: 1, name: 'GymBuddie' })).toBeVisible()

  if (browserName === 'chromium') {
    await waitForServiceWorker(page)
    await page.goto('./some/old/link')
    await expect(page.getByRole('heading', { level: 1, name: 'GymBuddie' })).toBeVisible()
  }
  await page.goto('./#/gibt-es-nicht')
  await expect(page.getByRole('heading', { level: 1, name: 'GymBuddie' })).toBeVisible()
})

function daysAgo(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return [
    date.getFullYear().toString().padStart(4, '0'),
    (date.getMonth() + 1).toString().padStart(2, '0'),
    date.getDate().toString().padStart(2, '0'),
  ].join('-')
}

async function seedTraining(page: Page) {
  const data = {
    app: 'GymBuddie',
    version: 2,
    updatedAt: new Date().toISOString(),
    categories: [
      {
        id: 'push',
        name: 'Push',
        exercises: [
          {
            id: 'bench',
            name: 'Bankdrücken',
            history: [
              {
                date: daysAgo(3),
                sets: [
                  { id: 'b2', weight: 62.5, reps: 6 },
                  { id: 'b1', weight: 60, reps: 8 },
                ],
              },
              { date: daysAgo(7), sets: [{ id: 'a1', weight: 57.5, reps: 8 }] },
            ],
          },
          { id: 'dips', name: 'Dips', history: [] },
        ],
      },
      { id: 'pull', name: 'Pull', exercises: [{ id: 'rows', name: 'Rudern', history: [] }] },
    ],
  }
  await page.goto('./')
  await page.evaluate((value) => {
    localStorage.setItem('gymbuddie:data:v2', JSON.stringify(value))
    // A recent backup keeps the reminder out of these scenarios.
    localStorage.setItem('gymbuddie:meta:last-export', new Date().toISOString())
  }, data)
  await page.reload()
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every screen passes axe in ${colorScheme} mode`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme, reducedMotion: 'reduce' })
    const page = await context.newPage()
    await seedTraining(page)
    expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(
      colorScheme === 'dark',
    )
    const expectNoViolations = async () =>
      expect((await analyzeAccessibility(page)).violations).toEqual([])

    await page.locator('#add-exercise-push').click()
    await page.locator('#add-category').click()
    await expectNoViolations()

    await page.getByRole('link', { name: 'Bankdrücken' }).click()
    await page.getByRole('button', { name: 'Gewicht um 2,5 kg erhöhen' }).click()
    await page.getByRole('button', { name: 'Gewicht um 2,5 kg erhöhen' }).click()
    await page.getByRole('button', { name: 'Satz 1 speichern' }).click()
    await expect(page.getByText('Neuer Rekord: 65 kg × 8')).toBeVisible()
    await expect(page.getByRole('timer')).toBeVisible()
    await expect(page.locator('figure svg')).toBeVisible()
    await page.locator('[id^="session-"]').first().click()
    await page.locator('#set-b1').click()
    await page.locator('#delete-set-b1').click()
    await expectNoViolations()

    await page.locator('#edit-exercise-btn').click()
    await page.locator('#delete-exercise').click()
    await page.getByLabel('Gewicht (kg)').last().fill('abc')
    await page.getByRole('button', { name: 'Satz 2 speichern' }).click()
    await expectNoViolations()

    await page.goto('./#/plan')
    await page.locator('#delete-category-push').click()
    await expectNoViolations()

    await page.goto('./#/einstellungen')
    await expect(page.getByRole('heading', { level: 1, name: 'Einstellungen' })).toBeVisible()
    await expectNoViolations()
    await context.close()
  })
}

test('runs the rest timer after a set and stops it on request', async ({ page }) => {
  // A controlled clock keeps the countdown deterministic under load.
  await page.clock.install()
  await seedTraining(page)
  await page.getByRole('link', { name: 'Dips' }).click()
  await page.clock.pauseAt(new Date(Date.now() + 1_000))
  await saveSet(page, '0', '12')

  const timer = page.getByRole('timer')
  await expect(timer).toHaveText('1:30')
  await page.getByRole('button', { name: 'Pause um 30 Sekunden verlängern' }).click()
  await expect(timer).toHaveText('2:00')
  await page.clock.runFor(60_000)
  await expect(timer).toHaveText('1:00')
  await page.getByRole('button', { name: 'Stopp' }).click()
  await expect(page.getByRole('timer')).toHaveCount(0)

  await saveSet(page, '0', '10')
  await page.clock.runFor(91_000)
  await expect(page.getByRole('region', { name: 'Pausentimer' })).toContainText(
    'Pause vorbei, nächster Satz!',
  )
})

test('reorders the plan by keyboard and keeps the order after a reload', async ({ page }) => {
  await seedTraining(page)
  await page.getByRole('link', { name: 'Plan bearbeiten' }).click()
  await page.getByRole('button', { name: 'Kategorie Pull nach oben' }).focus()
  await page.keyboard.press('Enter')
  expect(await focusedElement(page)).toBe('move-category-up-pull')
  await page.getByRole('button', { name: 'Übung Dips nach oben' }).click()
  expect(await focusedElement(page)).toBe('move-exercise-up-dips')

  await page.goto('./#/')
  await page.reload()
  await expect(page.getByRole('heading', { level: 2 })).toContainText(['Pull', 'Push'])
  await expect(page.locator('[id^="exercise-link-"]')).toContainText([
    'Rudern',
    'Dips',
    'Bankdrücken',
  ])
})

test('keeps the theme, the open screen and collapsed categories across reloads', async ({
  page,
}) => {
  await seedTraining(page)
  await page.locator('#category-toggle-pull').click()
  await page.getByRole('link', { name: 'Einstellungen' }).click()
  await page.getByLabel('Dunkel').check()

  await page.reload()
  // Set by the inline script in index.html, before Vue mounts.
  expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(true)
  await expect(page.getByRole('heading', { level: 1, name: 'Einstellungen' })).toBeVisible()

  await page.getByRole('link', { name: 'Zurück zum Trainingsplan' }).click()
  await expect(page.locator('#category-toggle-pull')).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#exercise-link-rows')).toBeHidden()
})

test('keeps the newest set in view above the logger in a long workout', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await seedTraining(page)
  await page.getByRole('link', { name: 'Bankdrücken' }).click()
  for (let set = 1; set <= 9; set += 1) await saveSet(page, '60', String(set))

  const newest = await page.getByRole('button', { name: /^Satz 9: .* von heute/ }).boundingBox()
  const logger = await page.getByRole('form', { name: 'Satz eintragen' }).boundingBox()
  if (!newest || !logger) throw new Error('Set or logger not rendered')
  expect(newest.y + newest.height).toBeLessThanOrEqual(logger.y)
})

test('returns to the plan title when the exercise sits in a collapsed category', async ({
  page,
}) => {
  await seedTraining(page)
  await page.locator('#category-toggle-pull').click()
  await page.getByRole('link', { name: 'Bankdrücken' }).click()
  await page.getByRole('button', { name: 'Bearbeiten' }).click()
  await page.getByLabel('Kategorie').selectOption('Pull')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await page.getByRole('link', { name: 'Zurück zum Trainingsplan' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'GymBuddie' })).toBeFocused()
})

test('stays usable with text twice as large', async ({ context, page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Needs the default font size of the browser')
  const devtools = await context.newCDPSession(page)
  await devtools.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } })
  await page.setViewportSize({ width: 375, height: 800 })
  await seedTraining(page)
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(
    '32px',
  )
  await expectNoOverflow(page)

  await page.getByRole('link', { name: 'Bankdrücken' }).click()
  await saveSet(page, '62,5', '8')
  await expect(page.getByRole('timer')).toBeVisible()
  await expectNoOverflow(page)
  await expect(page.getByRole('button', { name: 'Stopp' })).toBeInViewport({ ratio: 1 })
  // The typed weight is completely visible, too.
  expect(
    await page
      .getByLabel('Gewicht (kg)')
      .evaluate((input) => input.scrollWidth - input.clientWidth),
  ).toBeLessThanOrEqual(0)
  await page.goto('./#/einstellungen')
  await expectNoOverflow(page)
})

for (const [saved, system, expected] of [
  ['dark', 'light', true],
  ['light', 'dark', false],
  [null, 'dark', true],
  [null, 'light', false],
] as const) {
  test(`inline theme script: saved ${saved ?? 'nothing'}, system ${system}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ colorScheme: system })
    const page = await context.newPage()
    await page.goto('./')
    await page.evaluate((theme) => {
      localStorage.clear()
      if (theme) localStorage.setItem('gymbuddie:settings:v1', JSON.stringify({ theme }))
    }, saved)
    // Without the app bundle, only the inline script in index.html can set the class.
    await page.route('**/assets/*.js', (route) => route.abort())
    await page.reload()
    expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(
      expected,
    )
    await context.close()
  })
}

test('selects the tapped day in the progress chart on a touch screen', async ({
  browser,
  browserName,
}) => {
  test.skip(browserName === 'firefox', 'Playwright cannot emulate phones in Firefox')
  const context = await browser.newContext({
    viewport: { width: 375, height: 800 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await seedTraining(page)
  await page.getByRole('link', { name: 'Bankdrücken' }).tap()

  const svg = page.locator('figure svg')
  await svg.scrollIntoViewIfNeeded()
  const box = await svg.boundingBox()
  if (!box) throw new Error('Chart not rendered')
  // The oldest point sits at the left edge of the plot area.
  await page.touchscreen.tap(box.x + 42, box.y + box.height / 2)
  const readout = page.locator('figure > p').first()
  await expect(readout).toContainText(daysAgoGerman(7))
  await page.touchscreen.tap(box.x + box.width - 16, box.y + box.height / 2)
  await expect(readout).toContainText(daysAgoGerman(3))

  // The readout stays on the screen at phone width.
  const readoutBox = await readout.boundingBox()
  expect(readoutBox && readoutBox.x + readoutBox.width).toBeLessThanOrEqual(375)
  await context.close()
})

function daysAgoGerman(days: number) {
  const [year, month, day] = daysAgo(days).split('-')
  return `${day}.${month}.${year}`
}
