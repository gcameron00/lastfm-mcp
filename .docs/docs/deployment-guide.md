# Production Deployment & Verification Guide

This guide walks you through deploying the Last.fm MCP Server to production and verifying it works with Claude Desktop.

## Prerequisites

Before deploying to production, ensure you have:

1. **Cloudflare Account** with Workers enabled
2. **Last.fm Developer Account** with API credentials
3. **GitHub Repository** connected to the Worker through Workers Builds
4. **Claude Desktop** installed and configured

## Step 1: Create the KV Namespaces

Create the three KV namespaces the Worker needs and put their IDs in `wrangler.toml`:

```toml
[[kv_namespaces]]
binding = "MCP_RL"
id = "your-rate-limit-namespace-id"

[[kv_namespaces]]
binding = "MCP_SESSIONS"
id = "your-sessions-namespace-id"

[[kv_namespaces]]
binding = "OAUTH_KV"
id = "your-oauth-namespace-id"
```

## Step 2: Get Last.fm Credentials

1. Go to [Last.fm API Account](https://www.last.fm/api/account/create)
2. Create a new application or use an existing one
3. Note down the API Key and Shared Secret
4. Set the callback URL to: `https://your-worker-domain/callback`

## Step 3: Set the Secrets

```bash
wrangler secret put LASTFM_API_KEY
wrangler secret put LASTFM_SHARED_SECRET
```

Or set them in the Cloudflare dashboard, under the Worker's Settings → Variables and Secrets.

## Step 4: Deploy

### Automatic Deployment (Recommended)

Connect the repository to the Worker in the Cloudflare dashboard (Settings → Builds). Workers Builds then deploys every push to `main`, and uploads every other branch as a preview version.

A preview version uses the same KV namespaces and secrets as the live Worker.

### Manual Deployment

```bash
npm run deploy
```

## Step 5: Verify Deployment

### 5.1 Test Basic Connectivity

```bash
curl https://your-worker-domain.workers.dev/health
```

Expected response:

```json
{ "status": "ok", "timestamp": "2024-01-01T00:00:00.000Z" }
```

### 5.2 Test MCP Protocol

Use the provided test script:

```bash
./scripts/test-production.sh https://your-worker-domain.workers.dev
```

This script tests:

- MCP initialization
- Authentication flow
- Tool functionality
- Resource access

### 5.3 Test OAuth Flow

1. Visit: `https://your-worker-domain.workers.dev/login`
2. Complete Last.fm OAuth authorization
3. Verify successful callback and session creation

## Step 6: Configure Claude Desktop

### 6.1 Update Claude Desktop Configuration

Add the MCP server to your Claude Desktop configuration file:

**macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
**Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
	"mcpServers": {
		"lastfm": {
			"command": "npx",
			"args": ["mcp-remote", "https://your-worker-domain.workers.dev/sse"]
		}
	}
}
```

### 6.2 Test with Claude Desktop

1. **Restart Claude Desktop** after updating the configuration
2. **Start a new conversation** and try these commands:

```
Can you show me my recent Last.fm listening history?
```

```
What are some statistics about my Last.fm listening habits?
```

```
Find my most played jazz artists from this year
```

## Step 7: Production Verification Checklist

Use this checklist to verify your production deployment:

### Infrastructure

- [ ] Production KV namespaces created and configured
- [ ] Secrets properly set in Cloudflare Workers
- [ ] Workers Builds deployment successful
- [ ] Worker accessible via HTTPS

### Authentication

- [ ] OAuth login flow works
- [ ] Last.fm callback URL configured correctly
- [ ] JWT sessions created and validated
- [ ] Rate limiting functional

### MCP Protocol

- [ ] Initialize handshake successful
- [ ] Tools list correctly
- [ ] Resources list correctly
- [ ] Prompts list correctly

### Functionality

- [ ] Listening history retrieval works
- [ ] Release details retrieval works
- [ ] Listening statistics generation works
- [ ] Recommendations system works
- [ ] Error handling graceful

### Claude Desktop Integration

- [ ] MCP server appears in Claude Desktop
- [ ] Authentication flow completes in Claude
- [ ] Listening data queries work through Claude
- [ ] Responses properly formatted

## Troubleshooting

### Common Issues

**1. "Worker not found" error**

- Verify the worker deployed successfully
- Check the worker domain in Cloudflare Dashboard

**2. "Authentication failed" error**

- Verify Last.fm API key/shared secret are correct
- Check callback URL matches exactly
- Ensure JWT secret is set

**3. "KV namespace not found" error**

- Verify KV namespace IDs in wrangler.toml
- Ensure namespaces were created in correct account

**4. Claude Desktop doesn't see the server**

- Verify claude_desktop_config.json syntax
- Restart Claude Desktop after configuration changes
- Verify the SSE endpoint URL is correct

### Debug Commands

```bash
# Check worker logs
wrangler tail

# Test MCP protocol directly
curl -X POST https://your-worker-domain.workers.dev \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}}}'

# Verify KV namespaces
wrangler kv namespace list

# Check secrets
wrangler secret list
```

## Monitoring

### Key Metrics to Monitor

1. **Request Volume**: Track MCP requests per minute/hour
2. **Error Rate**: Monitor 4xx/5xx responses
3. **Authentication Success**: Track OAuth completion rate
4. **Response Times**: Monitor API latency
5. **Rate Limiting**: Track rate limit hits

### Cloudflare Analytics

Monitor your worker in the Cloudflare Dashboard:

- Workers → your-worker → Analytics
- Check request volume, error rates, and performance

### KV Storage Usage

Monitor KV usage for:

- Rate limiting counters (MCP_RL)
- User sessions and cached Last.fm responses (MCP_SESSIONS)
- OAuth clients and tokens (OAUTH_KV)

## Maintenance

### Regular Tasks

1. **Monitor KV Storage**: Clean up old logs and expired sessions
2. **Review Error Logs**: Check for recurring issues
3. **Update Dependencies**: Keep packages up to date
4. **Rotate Secrets**: Periodically rotate JWT secrets

### Scaling Considerations

- **Rate Limits**: Adjust per-user limits based on usage
- **KV Storage**: Implement TTL cleanup for old data
- **Caching**: Consider adding response caching for listening data
- **Multiple Regions**: Deploy to multiple Cloudflare regions if needed

---

This guide ensures your Last.fm MCP Server is properly deployed, configured, and working with Claude Desktop in production.
