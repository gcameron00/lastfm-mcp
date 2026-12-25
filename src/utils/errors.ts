// ABOUTME: Shared error types and logging for failed requests to Last.fm.
// ABOUTME: Logs a name Last.fm does not know as a warning, so that errors in the log mean something is wrong.

/**
 * An HTTP error status, with the response it came in.
 */
export class ResponseError extends Error {
	constructor(public response: Response) {
		super(`HTTP ${response.status}: ${response.statusText}`)
		this.name = 'ResponseError'
	}
}

/**
 * Last.fm does not know the artist, album or track that was asked for.
 */
export class LastfmNotFoundError extends Error {
	constructor(message: string) {
		super(message)
		this.name = 'LastfmNotFoundError'
	}
}

/**
 * Turn a Last.fm error reply into an Error.
 *
 * Last.fm answers with code 6 both for a name it does not know and for a badly
 * formed request, so the code alone does not tell them apart.
 */
export function lastfmApiError(code: number, reason: string): Error {
	const message = `Last.fm API error ${code}: ${reason}`
	const isUnknownName = code === 6 && /\b(artist|album|track)\b.*\bnot (be )?found\b/i.test(reason)
	return isUnknownName ? new LastfmNotFoundError(message) : new Error(message)
}

/**
 * Last.fm sends some of its error replies with an HTTP error status, such as a
 * 404 for an unknown album. Use the reason in the reply when there is one, and
 * otherwise keep the error as it is.
 */
export async function withLastfmReason(error: unknown): Promise<unknown> {
	if (!(error instanceof ResponseError)) return error

	try {
		const reply = (await error.response.json()) as { error?: unknown; message?: unknown } | null
		if (typeof reply?.error === 'number' && typeof reply.message === 'string') {
			return lastfmApiError(reply.error, reply.message)
		}
	} catch {
		// Not a reply from the API: a web page, say, or nothing at all.
	}
	return error
}

/**
 * Log a failure. Workers Logs keeps an Error's stack trace but not its message,
 * so the message goes into the text.
 */
export function logFailure(label: string, error: unknown): void {
	const message = error instanceof Error ? error.message : 'Unknown error'

	if (error instanceof LastfmNotFoundError) {
		console.warn(`${label}: ${message}`)
		return
	}

	console.error(`${label}: ${message}`, error)
}
