import { expect, test } from './support/test'

test.describe('Dashboard', () => {
    test('opens the page correctly', async ({ page }) => {
        await page.goto('/')

        await expect(page.getByText('Connecting to localhost')).toBeVisible()
    })

    test('shows the printer after the connection to Moonraker', async ({ page, moonraker }) => {
        moonraker.updatePrinterObjects({ extruder: { temperature: 42 } })
        await page.goto('/')

        await expect(page.getByText('42.0°C')).toBeVisible()
        await expect(page.getByRole('dialog')).toBeHidden()
    })
})
