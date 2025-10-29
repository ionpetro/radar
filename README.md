# MCP Radar - Cloudflare Insights + OpenAI

A production-ready MCP (Model Context Protocol) server built with [mcp-lite](https://github.com/fiberplane/mcp-lite) that exposes Cloudflare Radar internet trends with AI-powered insights, deployable on Cloudflare Workers.

## Features

- **Full MCP Protocol Support** - Built with mcp-lite for proper MCP tool definitions
- **Real-time Internet Insights** - Fetches top domains from Cloudflare Radar API
- **AI-Powered Summaries** - Uses OpenAI GPT-4o-mini to generate natural language insights
- **Serverless Architecture** - Runs entirely on Cloudflare Workers edge network
- **Type-Safe** - Full TypeScript with Zod schema validation
- **Zero Cold Starts** - Lightning-fast responses at the edge

## Project Structure

```
mcp-radar/
├── src/
│   └── index.ts          # MCP server with mcp-lite
├── package.json          # Dependencies
├── wrangler.toml         # Cloudflare Workers config
├── tsconfig.json         # TypeScript config
└── README.md            # This file
```

## Setup

### 1. Install Dependencies

```bash
cd mcp-radar
npm install
```

### 2. Configure API Keys

#### For Local Development

Create a `.dev.vars` file:

```bash
cat > .dev.vars << EOF
OPENAI_API_KEY=sk-your-openai-key-here
CLOUDFLARE_API_TOKEN=your-cloudflare-token-here
EOF
```

#### For Production Deployment

Set secrets via Wrangler:

```bash
# OpenAI API Key
wrangler secret put OPENAI_API_KEY
# Paste your OpenAI key when prompted

# Cloudflare API Token
wrangler secret put CLOUDFLARE_API_TOKEN
# Paste your Cloudflare token when prompted
```

**Get your Cloudflare API Token:**
1. Go to https://dash.cloudflare.com/profile/api-tokens
2. Click "Create Token"
3. Select "Cloudflare Radar" template or create custom token with Radar read permissions
4. Copy the generated token

### 3. Run Locally

```bash
npm run dev
```

The server starts at `http://localhost:8787`

### 4. Deploy to Cloudflare

```bash
npm run deploy
```

Your MCP server will be deployed to: `https://mcp-radar.your-subdomain.workers.dev`

## MCP Tools

### `getRadarTrends`

Fetches current top domains from Cloudflare Radar and provides AI-generated insights.

**Input Schema:**
```typescript
{
  limit: number; // 1-100, default: 10
}
```

**Output:**
- Human-readable markdown summary with AI insights
- Structured JSON data with top domains and metadata

**Example Response:**
```markdown
# Cloudflare Radar Top 10 Domains

## AI-Generated Insights
Google dominates with the top spot, followed by social media giants Facebook
and Instagram. The presence of multiple Google properties (YouTube, Gmail)
shows their ecosystem's reach across different user needs.

## Top Domains
1. google.com
2. facebook.com
3. youtube.com
4. instagram.com
5. twitter.com
...

**Data source:** Cloudflare Radar API
**Updated:** 2025-10-28T12:34:56.789Z
```

## API Endpoints

### `GET /`
Returns MCP server information and available tools.

**Example:**
```bash
curl https://mcp-radar.mcp-radar.workers.dev/
```

**Response:**
```json
{
  "name": "mcp-radar",
  "version": "1.0.0",
  "description": "MCP server exposing Cloudflare Radar trends with AI insights",
  "protocol": "MCP",
  "endpoints": {
    "mcp": "/mcp",
    "info": "/"
  },
  "tools": ["getRadarTrends"],
  "documentation": "https://github.com/fiberplane/mcp-lite"
}
```

### `POST /mcp`
MCP protocol endpoint for tool calls and server interactions.

**Example MCP Request:**
```bash
curl -X POST https://mcp-radar.mcp-radar.workers.dev/mcp \
  -H "Content-Type: application/json" \
  -d '{
    "method": "tools/call",
    "params": {
      "name": "getRadarTrends",
      "arguments": {
        "limit": 5
      }
    }
  }'
```

## Integrating with LLM Clients

### Claude Desktop / Claude Code

Add to your MCP configuration file:

```json
{
  "mcpServers": {
    "radar": {
      "url": "https://mcp-radar.mcp-radar.workers.dev/mcp",
      "transport": "http"
    }
  }
}
```

### Custom MCP Client

```typescript
import { MCPClient } from '@modelcontextprotocol/sdk';

const client = new MCPClient({
  serverUrl: 'https://mcp-radar.mcp-radar.workers.dev/mcp',
  transport: 'http',
});

await client.connect();

const result = await client.callTool('getRadarTrends', {
  limit: 10,
});

console.log(result.content[0].text); // AI summary + domain list
```

## Tech Stack

- **MCP Framework:** [mcp-lite](https://github.com/fiberplane/mcp-lite) - Lightweight MCP implementation
- **Web Framework:** [Hono](https://hono.dev/) - Fast edge-compatible framework
- **Validation:** [Zod](https://zod.dev/) - TypeScript-first schema validation
- **Runtime:** Cloudflare Workers - Edge compute platform
- **Language:** TypeScript
- **AI:** OpenAI GPT-4o-mini
- **Data Source:** Cloudflare Radar API

## Cost Estimates

- **Cloudflare Workers:** Free tier includes 100,000 requests/day
- **OpenAI API:** ~$0.0001 per request with GPT-4o-mini
- **Total:** Essentially free for hackathons and demos (<$1/month for moderate usage)

## Development

### Local Testing

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# In another terminal, test the MCP endpoint
curl -X POST http://localhost:8787/mcp \
  -H "Content-Type: application/json" \
  -d '{
    "method": "tools/list"
  }'
```

### Type Checking

```bash
npm run build
```

### Deploy

```bash
npm run deploy
```

## Troubleshooting

### "CLOUDFLARE_API_TOKEN not configured"

Make sure you've set the secret:
```bash
wrangler secret put CLOUDFLARE_API_TOKEN
```

### "OPENAI_API_KEY not configured"

Set your OpenAI API key:
```bash
wrangler secret put OPENAI_API_KEY
```

### MCP Client Connection Issues

- Ensure you're using the `/mcp` endpoint, not just the root URL
- Verify CORS is properly configured (mcp-lite handles this automatically)
- Check that both API tokens are set in production

### Cloudflare Radar API Changes

If the API endpoint changes, update the URL in `src/index.ts:53`.

## Security Notes

- **Never commit API keys** to version control
- Use `.dev.vars` for local development (already in `.gitignore`)
- Use `wrangler secret` for production secrets
- Rotate API tokens regularly
- The Cloudflare token shown in this conversation should be regenerated

## Contributing

This is a hackathon demo project. Feel free to fork and extend!

**Ideas for improvements:**
- Add caching layer for Radar API responses
- Support more Cloudflare Radar endpoints (attack trends, DNS stats)
- Add streaming responses for large datasets
- Implement rate limiting
- Add custom LLM prompts via tool parameters

## License

MIT

## Links

- [MCP-Lite Documentation](https://github.com/fiberplane/mcp-lite)
- [Cloudflare Radar API Docs](https://developers.cloudflare.com/radar/)
- [Cloudflare Workers Docs](https://developers.cloudflare.com/workers/)
- [OpenAI API Docs](https://platform.openai.com/docs/)
# radar
