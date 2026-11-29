import { expect, test, type Page } from '@playwright/test'
import { launch, makeUserData } from './helpers'

const SHOTS = process.env.PMP_SHOTS_DIR
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` })
}

test('banque réelle : accueil, examen complet disponible, étude de cas', async () => {
  const { app, page } = await launch({ userData: makeUserData() })
  await expect(page.getByText(/Banque : \d+ questions/)).toBeVisible()
  await expect(page.getByRole('button', { name: "Commencer l'examen complet" })).toBeEnabled()
  await shot(page, 'home')

  await page.getByRole('button', { name: 'Commencer le mini-examen' }).click()
  await page.getByRole('button', { name: "Commencer l'examen" }).click()
  await expect(page.getByText('Question 1 sur 60')).toBeVisible()
  for (let i = 0; i < 60 && !(await page.getByText(/Étude de cas — question/).isVisible()); i++) await page.keyboard.press('ArrowRight')
  await expect(page.getByText(/Étude de cas — question/)).toBeVisible()
  await shot(page, 'case')
  await app.close()
})

async function practiceType(page: Page, label: string) {
  await page.getByRole('button', { name: 'Accueil' }).click()
  await page.getByRole('button', { name: "S'entraîner" }).click()
  await page.getByLabel('Type').selectOption({ label })
  await page.getByRole('button', { name: 'Commencer' }).click()
  await page.locator('.stem').waitFor()
}

test('banque réelle : les nouveaux types se jouent à la souris et se corrigent', async () => {
  const { app, page } = await launch({ userData: makeUserData() })
  await page.getByRole('button', { name: "S'entraîner" }).click()
  await page.getByLabel('Type').selectOption({ label: 'Pointer-cliquer' })
  await page.getByRole('button', { name: 'Commencer' }).click()

  // Pointer-cliquer : un clic dans une zone, puis correction
  await page.locator('.qchart rect.hit').first().click()
  await shot(page, 'hotspot')
  await page.getByRole('button', { name: /Valider/ }).click()
  await expect(page.getByText(/Bonne zone/).first()).toBeVisible()
  await shot(page, 'hotspot-correction')

  // Appariement : cliquer un élément puis un emplacement, pour chaque emplacement
  await practiceType(page, 'Appariement')
  const slots = page.locator('button.slot')
  const n = await slots.count()
  for (let k = 0; k < n; k++) {
    await page.locator('.match-items button.token:not(.placed)').first().click()
    await slots.nth(k).click()
  }
  await shot(page, 'matching')
  await page.getByRole('button', { name: /Valider/ }).click()
  await expect(page.getByRole('status').filter({ hasText: /Bonne réponse|incorrecte/ })).toBeVisible()

  // Appariement amélioré : étiquette puis emplacement sur le graphique
  await practiceType(page, 'Appariement amélioré')
  const tokens = page.locator('.tokens button.token')
  const t = await tokens.count()
  const targets = page.locator('.qchart rect.target')
  for (let k = 0; k < t; k++) {
    await tokens.nth(k).click()
    await targets.nth(k).click()
  }
  await shot(page, 'enhanced')
  await page.getByRole('button', { name: /Valider/ }).click()
  await expect(page.getByRole('status').filter({ hasText: /Bonne réponse|incorrecte/ })).toBeVisible()
  await shot(page, 'enhanced-correction')

  // Liste déroulante
  await practiceType(page, 'Liste déroulante')
  const selects = page.locator('.dropdown-text select')
  for (let k = 0; k < (await selects.count()); k++) await selects.nth(k).selectOption({ index: 1 })
  await shot(page, 'dropdown')
  await page.getByRole('button', { name: /Valider/ }).click()
  await expect(page.getByRole('status').filter({ hasText: /Bonne réponse|incorrecte/ })).toBeVisible()

  // Graphique
  await practiceType(page, 'Graphique')
  await expect(page.locator('.exhibit').first()).toBeVisible()
  await shot(page, 'graphic')
  await app.close()
})

test('séries EVM et mode agile', async () => {
  const { app, page } = await launch({ userData: makeUserData() })
  await page.getByRole('button', { name: 'Lancer une série' }).click()
  await expect(page.getByText('Exercice 1 sur 10')).toBeVisible()
  const input = page.getByLabel('Votre réponse')
  if (await input.isVisible()) {
    await input.fill('1')
    await page.keyboard.press('Enter')
  } else {
    await page.locator('.option').first().click()
    await page.getByRole('button', { name: 'Valider' }).click()
  }
  await expect(page.getByText('Corrigé pas à pas')).toBeVisible()
  await shot(page, 'evm')

  await page.getByRole('button', { name: 'Accueil' }).click()
  await page.getByRole('button', { name: 'Ouvrir' }).click()
  await expect(page.getByRole('heading', { name: 'Responsabilités Scrum' })).toBeVisible()
  await page.getByRole('button', { name: "S'entraîner" }).click()
  await expect(page.locator('.stem')).toBeVisible()
  await app.close()
})
