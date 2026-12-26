import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://localhost:4173'

export default defineConfig({
    testDir: './e2e',
    forbidOnly: !!process.env.CI,
    use: { baseURL },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
        },
    ],
    // serves the existing build in dist/, so run `npm run build` first
    webServer: {
        command: 'npm run preview',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
    },
})
