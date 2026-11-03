// Takes the README screenshot from a saved review: opens it in the built app and captures one step.
// Run `npm run capture:readme` (it builds first).
// REVIEW_TITLE picks the saved review and STEP the step number (default: step 3 of the zod PR).
import { _electron as electron } from 'playwright-core'

const TITLE = process.env.REVIEW_TITLE ?? 'perf: reduce validation and schema allocation overhead'
const STEP = Number(process.env.STEP ?? 3)
const OUT = 'docs/images/walkthrough.png'
const SIZE = { width: 1440, height: 900 }

const app = await electron.launch({ args: ['.'], colorScheme: 'light' })
try {
  const page = await app.firstWindow()
  await app.evaluate(({ BrowserWindow }, s) => {
    BrowserWindow.getAllWindows()[0].setContentSize(s.width, s.height)
  }, SIZE)
  const row = page.locator('.review-main', { hasText: TITLE })
  await row.waitFor({ timeout: 30_000 })
  await row.click()
  await page.locator('.topbar').waitFor()
  // A saved review reopens on its last step: go back to the first, then forward.
  for (let i = 0; i < 30; i++) await page.keyboard.press('k')
  for (let i = 1; i < STEP; i++) await page.keyboard.press('j')
  await page.getByRole('button', { name: 'Diff', exact: true }).click()
  // Let Monaco finish laying out and highlighting.
  await page.waitForTimeout(1500)
  await page.screenshot({ path: OUT, scale: 'css' })
} finally {
  await app.close()
}
console.log(`Wrote ${OUT}`)
