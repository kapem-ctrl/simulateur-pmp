import { expect, test } from '@playwright/test'
import { launch, makeFixtureContent, makeUserData } from './helpers'

test('examen blanc complet de bout en bout (mode accéléré)', async () => {
  const contentDir = makeFixtureContent(10, 10)
  const userData = makeUserData()
  // 1 s réelle = 10 min d'examen : la pause de 10 min dure ~1 s
  const { app, page } = await launch({ contentDir, userData, timeScale: 600 })

  await expect(page.getByRole('heading', { name: 'Simulateur PMP 2026' })).toBeVisible()
  await page.getByRole('button', { name: "Commencer l'examen complet" }).click()

  // Écran d'accueil de l'examen
  await expect(page.getByRole('heading', { name: 'Examen blanc complet' })).toBeVisible()
  await expect(page.getByText('180 questions')).toBeVisible()
  await page.getByRole('button', { name: 'Tutoriel (facultatif, hors chrono)' }).click()
  await expect(page.getByRole('heading', { name: 'Tutoriel' })).toBeVisible()
  await page.getByRole('button', { name: "Commencer l'examen" }).click()

  // Section 1 : études de cas, scénario visible à gauche
  await expect(page.getByText('Section 1 sur 3')).toBeVisible()
  await expect(page.getByText('Question 1 sur 180')).toBeVisible()
  await expect(page.getByText(/Étude de cas — question 1 sur/)).toBeVisible()

  // Répondre au clavier, marquer, barrer
  await page.keyboard.press('b')
  await expect(page.getByRole('radio').nth(1)).toBeChecked()
  await page.keyboard.press('f')
  await expect(page.getByText('⚑ Marquée pour révision')).toBeVisible()
  await page.getByRole('button', { name: "Barrer l'option A" }).click()
  await expect(page.getByRole('button', { name: "Rétablir l'option A" })).toBeVisible()

  // Répondre à toutes les questions de la section 1
  const answerSection = async () => {
    for (let i = 0; i < 200; i++) {
      if (await page.getByRole('heading', { name: /Révision de la section/ }).isVisible()) return
      await page.keyboard.press('a')
      await page.keyboard.press('ArrowRight')
    }
    throw new Error("L'écran de révision n'est jamais apparu")
  }
  await answerSection()
  await expect(page.getByText('Marquées (1)')).toBeVisible()
  if (process.env.PMP_SHOTS_DIR) await page.screenshot({ path: `${process.env.PMP_SHOTS_DIR}/review-screen.png` })

  // Fin de section avec pause : avertissement de verrouillage
  await page.getByRole('button', { name: 'Terminer la section' }).click()
  await expect(page.getByText(/vous ne pourrez plus revenir sur ses questions/)).toBeVisible()
  await page.getByRole('button', { name: /Prendre la pause/ }).click()
  await expect(page.getByRole('heading', { name: 'Pause' })).toBeVisible()
  // reprise automatique à la fin des 10 minutes (accélérées)
  await expect(page.getByText('Section 2 sur 3')).toBeVisible({ timeout: 15_000 })

  // Verrouillage : impossible de revenir à la section 1
  await expect(page.getByRole('button', { name: '◀ Précédent' })).toBeDisabled()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByText('Section 2 sur 3')).toBeVisible()

  await answerSection()
  await page.getByRole('button', { name: 'Terminer la section' }).click()
  await page.getByRole('button', { name: 'Continuer sans pause' }).click()
  await expect(page.getByText('Section 3 sur 3')).toBeVisible()

  // Section 3 : on laisse des questions sans réponse
  await page.keyboard.press('r')
  await expect(page.getByRole('heading', { name: 'Révision de la section 3 sur 3' })).toBeVisible()
  await page.getByRole('button', { name: "Terminer l'examen" }).click()
  await page.getByRole('dialog').getByRole('button', { name: "Terminer l'examen" }).click()

  // Enquête facultative puis rapport
  await expect(page.getByRole('heading', { name: 'Examen terminé' })).toBeVisible()
  await page.getByRole('button', { name: 'Voir mes résultats' }).click()
  await expect(page.getByRole('heading', { name: 'Performance par domaine' })).toBeVisible()
  if (process.env.PMP_SHOTS_DIR) {
    await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'))
    await page.screenshot({ path: `${process.env.PMP_SHOTS_DIR}/report-dark.png` })
    await page.evaluate(() => (document.documentElement.dataset.theme = 'light'))
  }
  for (const d of ['Humain (People)', 'Processus (Process)', 'Environnement commercial (Business Environment)']) {
    await expect(page.getByRole('heading', { name: d })).toBeVisible()
  }
  await expect(page.getByRole('heading', { name: 'Questions pretest (non notées)' })).toBeVisible()
  await expect(page.getByText(/sur 170/)).toBeVisible()

  // Mode correction
  await page.getByRole('button', { name: 'Correction détaillée' }).click()
  await expect(page.getByText('À retenir :').first()).toBeVisible()

  // La courbe du tableau de bord montre l'examen terminé
  await page.getByRole('button', { name: 'Accueil' }).click()
  await page.getByRole('button', { name: 'Tableau de bord' }).first().click()
  await expect(page.locator('.chart .point')).toHaveCount(1)
  if (process.env.PMP_SHOTS_DIR) await page.locator('.card', { hasText: 'Scores aux examens blancs' }).screenshot({ path: `${process.env.PMP_SHOTS_DIR}/chart.png` })

  await app.close()
})

test('fermer en plein examen puis rouvrir reprend au même endroit', async () => {
  const contentDir = makeFixtureContent(10, 10)
  const userData = makeUserData()
  let { app, page } = await launch({ contentDir, userData, timeScale: 1 })

  await page.getByRole('button', { name: 'Commencer le mini-examen' }).click()
  await page.getByRole('button', { name: "Commencer l'examen" }).click()
  for (let i = 0; i < 7; i++) {
    await page.keyboard.press('c')
    await page.keyboard.press('ArrowRight')
  }
  await page.keyboard.press('d')
  await expect(page.getByText('Question 8 sur 60')).toBeVisible()
  await page.waitForTimeout(1500)
  const timerBefore = await page.getByRole('timer').textContent()
  await app.close()

  // Le temps passé application fermée ne doit pas être décompté
  await new Promise((r) => setTimeout(r, 3000))
  ;({ app, page } = await launch({ contentDir, userData, timeScale: 1 }))
  await expect(page.getByText('Mini-examen en cours')).toBeVisible()
  await page.getByRole('button', { name: "Reprendre l'examen" }).click()
  await expect(page.getByText('Question 8 sur 60')).toBeVisible()
  await expect(page.locator('.option input').nth(3)).toBeChecked()
  const timerAfter = await page.getByRole('timer').textContent()
  const secs = (t: string | null) => {
    const m = /(\d+):(\d+)(?::(\d+))?/.exec(t ?? '')
    if (!m) return NaN
    return m[3] ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : Number(m[1]) * 60 + Number(m[2])
  }
  expect(Math.abs(secs(timerBefore) - secs(timerAfter))).toBeLessThanOrEqual(2)
  await app.close()
})
