import { printerInfo, serverInfo } from './support/moonrakerDefaults'
import { expect, test } from './support/test'

test.describe('Klipper state', () => {
    test('shows the message of a Klipper error', async ({ page, moonraker }) => {
        moonraker.respond('server.info', { ...serverInfo, klippy_state: 'error' })
        moonraker.respond('printer.info', {
            ...printerInfo,
            state: 'error',
            state_message: "Option 'step_pin' in section 'stepper_x' must be specified",
        })
        await page.goto('/')

        const main = page.getByRole('main')
        await expect(main.getByText('Klipper reports: ERROR')).toBeVisible()
        await expect(main.getByText("Option 'step_pin' in section 'stepper_x' must be specified")).toBeVisible()
        await expect(main.locator('.status-panel')).toBeHidden()
    })

    test('shows a shutdown and returns to the dashboard after a firmware restart', async ({ page, moonraker }) => {
        await page.goto('/')
        const main = page.getByRole('main')
        await expect(main.locator('.status-panel')).toBeVisible()

        moonraker.respond('printer.info', {
            ...printerInfo,
            state: 'shutdown',
            state_message: 'Lost communication with MCU',
        })
        moonraker.respond('printer.firmware_restart', () => {
            moonraker.respond('printer.info', printerInfo)
            return 'ok'
        })
        moonraker.notify('notify_klippy_shutdown')

        await expect(main.getByText('Klipper reports: SHUTDOWN')).toBeVisible()
        await expect(main.getByText('Lost communication with MCU')).toBeVisible()
        await expect(main.locator('.status-panel')).toBeHidden()

        await main.getByRole('button', { name: 'Firmware Restart' }).click()

        await expect(main.locator('.status-panel')).toBeVisible()
        await expect(main.getByText('Klipper reports: SHUTDOWN')).toBeHidden()
    })
})
