import { expect, test } from '@playwright/test'
import { launch, makeUserData } from './helpers'

const SHOTS = process.env.PMP_SHOTS_DIR

test('banque réelle : accueil, mini-examen et étude de cas', async () => {
  const { app, page } = await launch({ userData: makeUserData() })
  await expect(page.getByText(/Banque : \d+ questions/)).toBeVisible()
  // Banque du lot 1 trop petite pour l'examen complet : bouton désactivé avec explication
  await expect(page.getByRole('button', { name: "Commencer l'examen complet" })).toBeDisabled()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/home.png` })

  await page.getByRole('button', { name: 'Commencer le mini-examen' }).click()
  await page.getByRole('button', { name: "Commencer l'examen" }).click()
  await expect(page.getByText('Question 1 sur 60')).toBeVisible()
  // Avancer jusqu'à une étude de cas
  for (let i = 0; i < 60 && !(await page.getByText(/Étude de cas — question/).isVisible()); i++) await page.keyboard.press('ArrowRight')
  await expect(page.getByText(/Étude de cas — question/)).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/case.png` })

  await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'))
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/case-dark.png` })
  await app.close()
})
