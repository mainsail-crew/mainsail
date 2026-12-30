import { expect, test } from './support/test'

test.describe('Dashboard', () => {
    test('opens the page correctly', async ({ page }) => {
        // the web server answers with a 502, if Moonraker is not running
        await page.route('**/access/info', (route) => route.fulfill({ status: 502 }))
        await page.goto('/')

        await expect(page.getByText('Connecting to localhost')).toBeVisible()
    })

    test('shows the main panels of a ready printer', async ({ page, moonraker }) => {
        moonraker.updatePrinterObjects({ extruder: { temperature: 42 } })
        await page.goto('/')

        // the sidebar has some of these names too
        const main = page.getByRole('main')
        for (const title of ['Standby', 'Temperatures', 'Toolhead', 'Extruder', 'Machine', 'Console'])
            await expect(main.locator('.panel-toolbar').getByText(title, { exact: true })).toBeVisible()

        await expect(main.getByText('42.0°C')).toBeVisible()
        await expect(page.getByRole('dialog')).toBeHidden()
    })

    test('sends an emergency stop', async ({ page, moonraker }) => {
        let requests = 0
        moonraker.respond('printer.emergency_stop', () => {
            requests++
            return 'ok'
        })
        await page.goto('/')

        await page.getByRole('button', { name: 'Emergency Stop' }).click()

        await expect.poll(() => requests).toBe(1)
    })
})
