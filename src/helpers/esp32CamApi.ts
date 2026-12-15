export interface Esp32CamStatus {
    lamp?: number
    [key: string]: unknown
}

export function resolveEsp32ControlBaseUrl(streamUrl: string, controlUrl?: string): string {
    if (controlUrl?.trim()) {
        return new URL(controlUrl.trim()).origin
    }

    const url = new URL(streamUrl)
    if (url.port === '81') url.port = ''

    return url.origin
}

export function buildEsp32ControlUrl(baseUrl: string, variable: string, value: string | number): string {
    const url = new URL('control', baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`)
    url.searchParams.set('var', variable)
    url.searchParams.set('val', String(value))

    return url.toString()
}

export async function esp32SetControl(baseUrl: string, variable: string, value: string | number): Promise<void> {
    await fetch(buildEsp32ControlUrl(baseUrl, variable, value), {
        mode: 'no-cors',
        credentials: 'omit',
    })
}

export async function esp32FetchStatus(baseUrl: string): Promise<Esp32CamStatus | null> {
    try {
        const response = await fetch(new URL('status', baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`).toString(), {
            credentials: 'omit',
        })
        if (!response.ok) return null

        return (await response.json()) as Esp32CamStatus
    } catch {
        return null
    }
}