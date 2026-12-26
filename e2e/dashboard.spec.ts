import { expect, test } from '@playwright/test'

test.describe('Dashboard', () => {
    test('opens the page correctly', async ({ page }) => {
        await page.goto('/')

        await expect(page.getByText('Connecting to localhost')).toBeVisible()
    })
})
