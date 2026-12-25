// ABOUTME: Shared error type and logging for failed Last.fm lookups.
// ABOUTME: Logs a name Last.fm does not know as a warning, so that errors in the log mean something is wrong.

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
