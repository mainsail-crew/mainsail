import { test as base } from '@playwright/test'
import { MoonrakerMock } from './moonrakerMock'

export { expect } from '@playwright/test'

/** Tests that use the `moonraker` fixture run with a connected printer. All others have no Moonraker. */
export const test = base.extend<{ moonraker: MoonrakerMock }>({
    moonraker: async ({ page }, use) => {
        const moonraker = new MoonrakerMock(page)
        await moonraker.install()
        await use(moonraker)
    },
})
