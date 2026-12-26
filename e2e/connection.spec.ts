import { expect, test } from './support/test'

test.describe('Connection', () => {
    test('returns to the dashboard after a connection loss', async ({ page, moonraker }) => {
        moonraker.updatePrinterObjects({ extruder: { temperature: 42 } })
        await page.goto('/')
        await expect(page.getByText('42.0°C')).toBeVisible()

        await moonraker.stop()
        await expect(page.getByRole('dialog').getByText('Connecting to localhost')).toBeVisible()
        await expect(page.getByRole('main')).toBeHidden()

        // the dashboard has to load the current values again
        moonraker.updatePrinterObjects({ extruder: { temperature: 43 } })
        moonraker.start()

        // Mainsail waits up to 2 seconds before the next attempt, if the first one fails
        await expect(page.getByText('43.0°C')).toBeVisible({ timeout: 10_000 })
        await expect(page.getByRole('dialog')).toBeHidden()
    })
})
