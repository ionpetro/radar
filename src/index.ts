import { Hono } from 'hono';
import { McpServer, StreamableHttpTransport } from 'mcp-lite';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import OpenAI from 'openai';

interface Env {
  OPENAI_API_KEY: string;
  CLOUDFLARE_API_TOKEN: string;
}

interface RadarTopItem {
  domain: string;
  rank: number;
  categories: Array<{ id: number; name: string; superCategoryId: number }>;
}

interface RadarResponse {
  success: boolean;
  result: {
    top: RadarTopItem[];
  };
}

// Create MCP server factory that captures environment
function createMcpServer(env: Env) {
  const server = new McpServer({
    name: 'mcp-radar',
    version: '1.0.0',
    description: 'MCP server exposing Cloudflare Radar internet trends with AI-powered insights',
    schemaAdapter: (schema) => zodToJsonSchema(schema as z.ZodType) as object,
  });

  // Define the getRadarTrends tool with environment access via closure
  server.tool('getRadarTrends', {
    description: 'Fetches current top domains from Cloudflare Radar and provides AI-generated insights about internet traffic patterns',
    inputSchema: z.object({
      limit: z.number().min(1).max(100).default(10).describe('Number of top domains to fetch (1-100)'),
    }),
    handler: async (args) => {
      try {
        // Validate API tokens
        if (!env.CLOUDFLARE_API_TOKEN) {
          throw new Error('CLOUDFLARE_API_TOKEN not configured');
        }
        if (!env.OPENAI_API_KEY) {
          throw new Error('OPENAI_API_KEY not configured');
        }

        // Fetch Cloudflare Radar data
        const radarUrl = `https://api.cloudflare.com/client/v4/radar/ranking/top?limit=${args.limit}&name=top&format=json`;
        const radarResponse = await fetch(radarUrl, {
          headers: {
            'Authorization': `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
          },
        });

        if (!radarResponse.ok) {
          const errorText = await radarResponse.text();
          throw new Error(`Radar API error: ${radarResponse.status} - ${errorText}`);
        }

        const radarData: RadarResponse = await radarResponse.json();
        const topDomains = radarData.result.top.map((item) => ({
          domain: item.domain,
          rank: item.rank,
        }));

        // Generate AI summary with OpenAI
        const openai = new OpenAI({
          apiKey: env.OPENAI_API_KEY,
        });

        const completion = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: 'You are an expert internet trends analyst. Provide concise, insightful summaries of website traffic patterns.',
            },
            {
              role: 'user',
              content: `Here are the current top ${args.limit} domains by traffic: ${JSON.stringify(topDomains)}.

Provide a brief 2-3 sentence summary highlighting interesting patterns, dominant players, and what this tells us about current internet usage.`,
            },
          ],
          max_tokens: 200,
          temperature: 0.7,
        });

        const aiSummary = completion.choices[0].message.content || 'No summary available';

        // Return MCP tool response
        return {
          content: [
            {
              type: 'text',
              text: `# Cloudflare Radar Top ${args.limit} Domains

## AI-Generated Insights
${aiSummary}

## Top Domains
${topDomains.map((d) => `${d.rank}. ${d.domain}`).join('\n')}

**Data source:** Cloudflare Radar API
**Updated:** ${new Date().toISOString()}`,
            },
          ],
          structuredContent: {
            top_domains: topDomains,
            ai_summary: aiSummary,
            updated_at: new Date().toISOString(),
            source: 'Cloudflare Radar API',
          },
        };
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error: ${error instanceof Error ? error.message : 'Unknown error occurred'}`,
            },
          ],
          isError: true,
        };
      }
    },
  });

  return server;
}

// Create Hono app
const app = new Hono<{ Bindings: Env }>();

// Root endpoint - server info
app.get('/', (c) => {
  return c.json({
    name: 'mcp-radar',
    version: '1.0.0',
    description: 'MCP server exposing Cloudflare Radar trends with AI insights',
    protocol: 'MCP',
    endpoints: {
      mcp: '/mcp',
      info: '/',
    },
    tools: ['getRadarTrends'],
    documentation: 'https://github.com/fiberplane/mcp-lite',
  });
});

// MCP protocol endpoint - create server per request with environment
app.all('/mcp', async (c) => {
  // Create MCP server with access to environment
  const server = createMcpServer(c.env);

  // Create transport and bind server
  const transport = new StreamableHttpTransport({
    allowedOrigins: ['*'], // Allow all origins for MCP compatibility
  });

  const handler = transport.bind(server);

  // Handle the request
  return await handler(c.req.raw);
});

// Export for Cloudflare Workers
export default app;
