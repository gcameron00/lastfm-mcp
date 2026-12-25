// ABOUTME: Caps the size of /mcp request bodies, before anything parses them.
// ABOUTME: Covers both protocol versions; the agents handler applies its own limit option to only one of them.

/**
 * Largest /mcp request body accepted. Real requests are a few KB: the biggest input a tool takes is a list of
 * 50 artist names. Parsing takes many times the size of the body in memory, and a Worker has 128 MB for all the
 * requests it is serving.
 */
export const MCP_MAX_BODY_BYTES = 128 * 1024

/**
 * Read a request's body up to a limit. Returns a request with the same content, or null when the body is larger.
 * Counts the bytes as they arrive, because Content-Length can be missing.
 */
export async function limitRequestBody(request: Request, maxBytes: number): Promise<Request | null> {
	if (!request.body) return request
	if (Number(request.headers.get('content-length')) > maxBytes) return null

	const chunks: Uint8Array[] = []
	let size = 0
	const reader = request.body.getReader()
	for (;;) {
		const { done, value } = await reader.read()
		if (done) break
		size += value.byteLength
		if (size > maxBytes) {
			await reader.cancel()
			return null
		}
		chunks.push(value)
	}

	return new Request(request.url, {
		method: request.method,
		headers: request.headers,
		body: await new Blob(chunks).arrayBuffer(),
		signal: request.signal,
	})
}

/** Build the 413 response for a body over the limit, in the form the MCP SDK uses for its own. */
export function buildBodyTooLargeResponse(maxBytes: number): Response {
	return Response.json(
		{
			jsonrpc: '2.0',
			error: { code: -32000, message: `Payload Too Large: Request body must not exceed ${maxBytes} bytes` },
			id: null,
		},
		{ status: 413, headers: { 'Access-Control-Allow-Origin': '*' } },
	)
}
