import { expect, test } from '@playwright/test'
import { launch, makeFixtureContent, makeUserData } from './helpers'

const SHOTS = process.env.PMP_SHOTS_DIR

test('erreurs → révision espacée → tableau de bord → sauvegardes', async () => {
  const { app, page } = await launch({ contentDir: makeFixtureContent(6, 4), userData: makeUserData() })

  // Entraînement : on répond jusqu'à obtenir au moins une erreur
  await page.getByRole('button', { name: "S'entraîner" }).click()
  await page.getByRole('button', { name: 'Commencer' }).click()
  let wrong = 0
  for (let i = 0; i < 25 && wrong < 2; i++) {
    await page.locator('.stem').waitFor()
    await page.keyboard.press('a')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('status').filter({ hasText: /Bonne réponse|incorrecte/ })).toBeVisible()
    if (await page.getByText('✗ Réponse incorrecte.').isVisible()) wrong++
    await page.keyboard.press('Enter')
  }
  expect(wrong).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Accueil' }).click()

  // Révision des erreurs
  await expect(page.getByText(/ratée.* à revoir maintenant/)).toBeVisible()
  await page.getByRole('button', { name: 'Réviser mes erreurs' }).click()
  await expect(page.getByText(new RegExp(`${wrong} questions? à revoir maintenant`))).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/review.png` })
  await page.getByRole('button', { name: 'Commencer la révision' }).click()
  await page.locator('.stem').waitFor()
  await page.keyboard.press('b')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/Boîte 2 sur 5|Retour en boîte 1/)).toBeVisible()

  // Tableau de bord
  await page.getByRole('button', { name: 'Accueil' }).click()
  await page.getByRole('button', { name: 'Tableau de bord' }).first().click()
  await expect(page.getByRole('heading', { name: 'Réussite par tâche ECO' })).toBeVisible()
  await expect(page.locator('.heat-cell')).toHaveCount(26)
  await expect(page.getByText('Questions vues', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: "Journal d'erreurs" })).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/dashboard.png`, fullPage: true })
  await page.getByRole('button', { name: 'Voir le tableau' }).last().click()
  await expect(page.getByRole('table').filter({ hasText: 'Réussite' }).first()).toBeVisible()

  // Une cellule de la carte ouvre l'entraînement filtré sur la tâche
  await page.getByRole('button', { name: 'Voir la carte' }).click()
  await page.locator('.heat-cell').first().click()
  await expect(page.getByRole('heading', { name: 'Entraînement ciblé' })).toBeVisible()
  await expect(page.getByLabel('Tâche ECO')).toHaveValue('1')

  // Sauvegarde quotidienne faite au démarrage
  await page.getByRole('button', { name: 'Accueil' }).click()
  await page.getByRole('button', { name: 'Réglages' }).click()
  await expect(page.getByRole('heading', { name: 'Données et sauvegardes' })).toBeVisible()
  await expect(page.locator('section', { hasText: 'Copies de sécurité' }).getByRole('listitem')).toHaveCount(1)
  await page.getByRole('button', { name: 'Sauvegarder maintenant' }).click()
  await expect(page.getByText('Copie de sécurité créée.')).toBeVisible()
  await app.close()
})
