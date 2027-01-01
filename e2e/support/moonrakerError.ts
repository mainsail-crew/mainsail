/** Throw it in a mocked response to answer the request with a JSON-RPC error */
export class MoonrakerError extends Error {
    constructor(
        readonly code: number,
        message: string
    ) {
        super(message)
        this.name = 'MoonrakerError'
    }
}
