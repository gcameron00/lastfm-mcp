// ABOUTME: Tests what reaches the log when a Last.fm lookup fails, from tool call to console.
// ABOUTME: A name Last.fm does not know is a warning; every other failure stays an error.
import { env } from 'cloudflare:test'
import { Client, InMemoryTransport } from '@modelcontextprotocol/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createMcpServer } from '../../../src/mcp/server'

const ARTIST_NOT_FOUND = { error: 6, message: 'The artist you supplied could not be found' }

describe('logging of failed lookups', () => {
	const originalFetch = globalThis.fetch

	function spyOnConsole() {
		return {
			error: vi.spyOn(console, 'error').mockImplementation(() => {}),
			warn: vi.spyOn(console, 'warn').mockImplementation(() => {}),
		}
	}
	let log: ReturnType<typeof spyOnConsole>

	beforeEach(() => {
		log = spyOnConsole()
	})

	afterEach(() => {
		globalThis.fetch = originalFetch
		vi.restoreAllMocks()
	})

	/** Call a tool through a real MCP client, with Last.fm answering `reply`. */
	async function callTool(name: string, args: Record<string, string>, reply: object | Response): Promise<string> {
		globalThis.fetch = vi.fn().mockResolvedValue(reply instanceof Response ? reply : Response.json(reply))
		const { server } = createMcpServer(env, 'https://example.com')
		const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
		const client = new Client({ name: 'lookup-logging', version: '0.0.0' })
		await Promise.all([server.connect(serverTransport), client.connect(clientTransport)])
		const result = await client.callTool({ name, arguments: args })
		await client.close()
		return JSON.stringify(result.content)
	}

	it('should warn, not log an error, when Last.fm does not know the artist', async () => {
		const text = await callTool('get_artist_info', { artist: 'No Such Artist' }, ARTIST_NOT_FOUND)

		expect(log.error).not.toHaveBeenCalled()
		expect(log.warn.mock.calls.flat()).toContain(
			'[TOOL ERROR] get_artist_info: Last.fm API error 6: The artist you supplied could not be found',
		)
		expect(text).toContain('The artist you supplied could not be found')
	})

	it.each([
		// Last.fm answers an unknown album with a 404, but an unknown artist or track with a 200.
		['get_album_info', { artist: 'Queen', album: 'No Such Album' }, 'Album not found', 404],
		['get_track_info', { artist: 'Queen', track: 'No Such Track' }, 'Track not found', 200],
	])('should warn when %s finds nothing', async (tool, args, message, status) => {
		const text = await callTool(tool, args, Response.json({ error: 6, message }, { status }))

		expect(log.error).not.toHaveBeenCalled()
		expect(log.warn.mock.calls.flat()).toContain(`[TOOL ERROR] ${tool}: Last.fm API error 6: ${message}`)
		expect(text).toContain(message)
	})

	it.each([
		// Last.fm uses code 6 for a badly formed request too, which would be our bug.
		['a badly formed request', { error: 6, message: 'Invalid parameters - Your request is missing a required parameter' }],
		['an unknown user', { error: 6, message: 'User not found' }],
		['an outage', { error: 11, message: 'Service Offline - This service is temporarily offline. Try again later.' }],
		['a rejected API key', { error: 10, message: 'Invalid API key - You must be granted a valid key by last.fm' }],
	])('should still log an error for %s', async (_case, reply) => {
		await callTool('get_artist_info', { artist: 'Queen' }, reply)

		expect(log.error.mock.calls.flat()).toContain(`[TOOL ERROR] get_artist_info: Last.fm API error ${reply.error}: ${reply.message}`)
	})

	it.each([
		['an unknown user', 404, { error: 6, message: 'User not found' }],
		['a rejected API key', 403, { error: 10, message: 'Invalid API key - You must be granted a valid key by last.fm' }],
	])("should log an error with Last.fm's reason for %s sent as an HTTP error", async (_case, status, reply) => {
		await callTool('get_artist_info', { artist: 'Queen' }, Response.json(reply, { status }))

		expect(log.error.mock.calls.flat()).toContain(`[TOOL ERROR] get_artist_info: Last.fm API error ${reply.error}: ${reply.message}`)
	})

	it.each([
		['a web page', '<html><body>Not Found</body></html>'],
		['JSON that is not a Last.fm error', '{"status":"missing"}'],
		['nothing', null],
	])('should still log an error for a 404 with %s in it', async (_case, body) => {
		await callTool('get_album_info', { artist: 'Queen', album: 'Jazz' }, new Response(body, { status: 404, statusText: 'Not Found' }))

		expect(log.error.mock.calls.flat()).toContain('[TOOL ERROR] get_album_info: HTTP 404: Not Found')
	})
})
