// ABOUTME: Tests for the MCP tool error helper (src/mcp/tools/error-handler.ts).
// ABOUTME: Covers what the caller is told and what reaches the log when a tool fails.
import { afterEach, describe, expect, it, vi } from 'vitest'

import { toolError } from '../../../src/mcp/tools/error-handler'

describe('toolError', () => {
	afterEach(() => {
		vi.restoreAllMocks()
	})

	it('should log the reason as text, with the error for its stack trace', () => {
		// Workers Logs keeps an Error's stack trace but not its message.
		const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
		const error = new Error('Last.fm API error 6: Not found')

		toolError('get_artist_info', error)

		expect(errorLog).toHaveBeenCalledWith('[TOOL ERROR] get_artist_info: Last.fm API error 6: Not found', error)
	})

	it('should tell the caller the reason', () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})

		const result = toolError('get_artist_info', new Error('Last.fm API error 6: Not found'))

		expect(result.content[0]?.text).toContain('Error in get_artist_info: Last.fm API error 6: Not found')
	})
})
