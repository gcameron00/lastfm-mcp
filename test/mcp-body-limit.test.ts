// ABOUTME: Tests the /mcp request size limit, through the Worker and on its own.
// ABOUTME: Covers both protocol versions, bodies without a Content-Length, and requests just inside the limit.
import { env, createExecutionContext, waitOnExecutionContext } from 'cloudflare:test'
import { describe, it, expect, vi } from 'vitest'

import worker from '../src/index-oauth'
import { MCP_MAX_BODY_BYTES, limitRequestBody } from '../src/utils/requestBodyLimit'
import { signInForAccessToken } from './helpers/oauth-flow'

// Sign-ins in this file never reach Last.fm. The source does `new LastfmAuth(...)`, so the mock must be a class.
vi.mock('../src/auth/lastfm', () => ({
	LastfmAuth: class {
		getAuthUrl = vi.fn().mockImplementation((callbackUrl: string) => `https://www.last.fm/api/auth/?cb=${encodeURIComponent(callbackUrl)}`)
		getSessionKey = vi.fn().mockResolvedValue({ sessionKey: 'test-session-key', username: 'testuser' })
	},
}))

const ORIGIN = 'https://lastfm-mcp.gcameron.com'

const LANES = [
	{ lane: 'older', headers: { 'MCP-Protocol-Version': '2025-06-18' }, meta: undefined },
	{
		lane: '2026-07-28',
		headers: { 'MCP-Protocol-Version': '2026-07-28', 'Mcp-Method': 'tools/call', 'Mcp-Name': 'ping' },
		meta: {
			'io.modelcontextprotocol/protocolVersion': '2026-07-28',
			'io.modelcontextprotocol/clientInfo': { name: 'TestClient', version: '1.0.0' },
			'io.modelcontextprotocol/clientCapabilities': {},
		},
	},
]

/** A `ping` tool call padded with spaces to an exact size in bytes */
function pingBody(meta: object | undefined, bytes: number): string {
	const params = { name: 'ping', arguments: { message: 'hello' }, ...(meta && { _meta: meta }) }
	return JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params }).padEnd(bytes)
}

async function post(body: string, headers: Record<string, string>): Promise<Response> {
	const accessToken = await signInForAccessToken(worker, env, ORIGIN)
	const ctx = createExecutionContext()
	const request = new Request(`${ORIGIN}/mcp`, {
		method: 'POST',
		body,
		headers: {
			'Content-Type': 'application/json',
			Accept: 'application/json, text/event-stream',
			Authorization: `Bearer ${accessToken}`,
			...headers,
		},
	})
	const response = await worker.fetch(request, env, ctx)
	await waitOnExecutionContext(ctx)
	return response
}

describe('/mcp request size limit', () => {
	it.each(LANES)('should answer a call at the limit from a client on the $lane protocol', async ({ headers, meta }) => {
		const response = await post(pingBody(meta, MCP_MAX_BODY_BYTES), headers)

		expect(response.status).toBe(200)
		expect(await response.text()).toContain('hello')
	})

	it.each(LANES)('should refuse a call over the limit from a client on the $lane protocol', async ({ headers, meta }) => {
		const response = await post(pingBody(meta, MCP_MAX_BODY_BYTES + 1), headers)

		expect(response.status).toBe(413)
		expect(await response.json()).toMatchObject({ jsonrpc: '2.0', error: { code: -32000 }, id: null })
	})
})

describe('limitRequestBody', () => {
	/** A request whose body arrives in chunks, with no Content-Length */
	function chunked(...chunks: string[]): Request {
		const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
		const writer = writable.getWriter()
		void (async () => {
			for (const chunk of chunks) await writer.write(new TextEncoder().encode(chunk))
			await writer.close()
		})().catch(() => {})
		return new Request('https://example.com/mcp', { method: 'POST', body: readable })
	}

	it('should keep the body, method and headers of a request within the limit', async () => {
		const request = new Request('https://example.com/mcp', { method: 'POST', body: 'héllo', headers: { 'X-Test': 'yes' } })
		const limited = await limitRequestBody(request, 6)

		expect(limited?.method).toBe('POST')
		expect(limited?.headers.get('X-Test')).toBe('yes')
		expect(await limited?.text()).toBe('héllo')
	})

	it('should join a body that arrives in chunks', async () => {
		expect(await (await limitRequestBody(chunked('abc', 'def'), 6))?.text()).toBe('abcdef')
	})

	it('should count the bytes of a body without a Content-Length', async () => {
		expect(await limitRequestBody(chunked('abc', 'defg'), 6)).toBeNull()
	})

	it('should pass on a request without a body', async () => {
		const request = new Request('https://example.com/mcp')

		expect(await limitRequestBody(request, 6)).toBe(request)
	})
})
