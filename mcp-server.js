#!/usr/bin/env node

const { Server } = require('@modelcontextprotocol/sdk/server/index.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} = require('@modelcontextprotocol/sdk/types.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'agent-db.json');

function readDb() {
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

const server = new Server(
  {
    name: 'agent-db-mcp',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'get_user_profile',
      description: 'Fetch a user profile by sessionId',
      inputSchema: {
        type: 'object',
        properties: {
          sessionId: { type: 'string', description: 'The session ID of the user' },
        },
        required: ['sessionId'],
      },
    },
    {
      name: 'get_project',
      description: 'Fetch the project details for a given sessionId',
      inputSchema: {
        type: 'object',
        properties: {
          sessionId: { type: 'string' },
        },
        required: ['sessionId'],
      },
    },
    {
      name: 'get_conversation_history',
      description: 'Get the recent conversation history for a sessionId',
      inputSchema: {
        type: 'object',
        properties: {
          sessionId: { type: 'string' },
          limit: { type: 'number', description: 'Max number of messages to return (default 20)' },
        },
        required: ['sessionId'],
      },
    },
    {
      name: 'search_conversations',
      description: 'Search all conversations across sessions for a keyword',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'The search term' },
        },
        required: ['query'],
      },
    },
    {
      name: 'list_sessions',
      description: 'List all session IDs that exist in the database',
      inputSchema: {
        type: 'object',
        properties: {},
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  const db = readDb();

  switch (name) {
    case 'get_user_profile': {
      const user = db.users[args.sessionId] || null;
      return {
        content: [{ type: 'text', text: JSON.stringify(user, null, 2) }],
      };
    }

    case 'get_project': {
      const project = db.projects[args.sessionId] || null;
      return {
        content: [{ type: 'text', text: JSON.stringify(project, null, 2) }],
      };
    }

    case 'get_conversation_history': {
      const limit = args.limit || 20;
      const history = (db.conversations[args.sessionId] || []).slice(-limit);
      return {
        content: [{ type: 'text', text: JSON.stringify(history, null, 2) }],
      };
    }

    case 'search_conversations': {
      const query = args.query.toLowerCase();
      const matches = [];
      for (const [sessionId, messages] of Object.entries(db.conversations || {})) {
        for (const msg of messages) {
          if (msg.message.toLowerCase().includes(query)) {
            matches.push({ sessionId, ...msg });
          }
        }
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(matches, null, 2) }],
      };
    }

    case 'list_sessions': {
      const sessions = Object.keys(db.users || {});
      return {
        content: [{ type: 'text', text: JSON.stringify(sessions, null, 2) }],
      };
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Agent DB MCP server running on stdio');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
