import { expect, test } from './support/test'

const filename = 'benchy.gcode'

test.describe('Print status', () => {
    test.beforeEach(async ({ page, moonraker }) => {
        // without the byte positions of the G-code, the progress of virtual_sdcard is used
        moonraker.respond('server.files.metadata', { filename, modified: 0, size: 1000 })
        moonraker.updatePrinterObjects({
            print_stats: { state: 'printing', filename },
            virtual_sdcard: { progress: 0.25, is_active: true },
        })
        await page.goto('/')
    })

    test('shows the file name and the progress of a running print', async ({ page, moonraker }) => {
        const panel = page.locator('.status-panel')
        await expect(panel.getByText('25% Printing')).toBeVisible()
        await expect(panel.getByText(filename)).toBeVisible()

        moonraker.updatePrinterObjects({ virtual_sdcard: { progress: 0.5 } })
        await expect(panel.getByText('50% Printing')).toBeVisible()

        moonraker.updatePrinterObjects({ print_stats: { state: 'complete' } })
        await expect(panel.getByText('Complete', { exact: true })).toBeVisible()
    })

    test('pauses the print', async ({ page, moonraker }) => {
        moonraker.respond('printer.print.pause', () => {
            moonraker.updatePrinterObjects({ print_stats: { state: 'paused' } })
            return 'ok'
        })
        const panel = page.locator('.status-panel')

        const pauseButton = panel.getByRole('button', { name: 'Pause print' })
        await pauseButton.click()

        await expect(panel.getByText('25% Paused')).toBeVisible()
        await expect(pauseButton).toBeHidden()
    })
})
