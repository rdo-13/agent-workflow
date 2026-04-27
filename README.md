# Agent Workflow

A local AI agent built with n8n, Ollama, and a JSON database. Accepts rich JSON via webhook, runs an AI agent with memory and tools, persists data to a local database, and exposes the database via an MCP server.

---

## What's Inside

```
workflows/
├── webhook-ai-agent-db.workflow.json   ← main workflow
└── analysis-subworkflow.workflow.json  ← project analysis sub-workflow
mcp-server.js                           ← MCP server for querying the DB
setup-database.js                       ← creates the local JSON database
package.json                            ← dependencies + scripts
.env.example                            ← environment variable template
```

---

## Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [Ollama](https://ollama.com/) installed and running
- [n8n](https://n8n.io/) (installed via npx — no global install needed)

---

## Setup

### 1. Clone the repo

```bash
git clone <your-repo-url>
cd agent-workflow
```

### 2. Install dependencies

```bash
npm install
```

### 3. Pull the AI model

```bash
ollama pull qwen2.5:14b
```

### 4. Create the local database

```bash
npm run setup
```

You should see:
```
Database created successfully at agent-db.json
```

### 5. Copy the environment file

```bash
cp .env.example .env
```

---

## Running the Workflow

### Start Ollama

Make sure Ollama is running in the background:

```bash
ollama serve
```

If you see `Error: listen tcp ... address already in use`, Ollama is already running — that's fine.

### Start n8n

```bash
npm start
```

n8n will be available at `http://localhost:5678`

---

## Importing the Workflows into n8n

**Import in this order:**

1. Go to `http://localhost:5678`
2. Click **Workflows → Import from file**
3. Import `workflows/analysis-subworkflow.workflow.json` first
4. Note the workflow ID from the URL bar (e.g. `http://localhost:5678/workflow/abc123` → ID is `abc123`)
5. Click **Publish** to activate it
6. Import `workflows/webhook-ai-agent-db.workflow.json`
7. Click the **Project Analyzer** tool node and paste the sub-workflow ID into the **Workflow ID** field
8. Click the **Ollama Chat Model** node and set the credential URL to `http://127.0.0.1:11434`
9. Click **Publish** to activate it

---

## Testing the Workflow

Send a POST request to:

```
http://localhost:5678/webhook/ai-agent
```

Use this example payload in Postman or curl:

```json
{
  "sessionId": "user-123",
  "user": {
    "name": "Alex",
    "role": "Software Engineer",
    "preferences": {
      "experience": "intermediate",
      "language": "Python",
      "topics": ["CLI tools", "automation", "APIs"]
    }
  },
  "project": {
    "name": "my-cli-tool",
    "description": "A command line tool for automating file organisation",
    "stack": {
      "language": "Python",
      "libraries": ["click", "pydantic"],
      "python_version": "3.11"
    },
    "goals": [
      "Parse command line arguments",
      "Read and write files",
      "Call an external REST API"
    ]
  },
  "message": "What should I work on first?"
}
```

**Using curl:**

```bash
curl -X POST http://localhost:5678/webhook/ai-agent \
  -H "Content-Type: application/json" \
  -d '{"sessionId":"user-123","user":{"name":"Alex","role":"Software Engineer","preferences":{"experience":"intermediate","language":"Python","topics":["CLI tools"]}},"project":{"name":"my-cli-tool","description":"A CLI tool","stack":{"language":"Python","libraries":["click","pydantic"],"python_version":"3.11"},"goals":["Parse arguments","Read files","Call an API"]},"message":"What should I work on first?"}'
```

---

## Checking the Database

After sending a request, verify the database was populated:

```bash
cat agent-db.json
```

You should see your session data under `users`, `projects`, and `conversations`:

```json
{
  "users": {
    "user-123": {
      "name": "Alex",
      "role": "Software Engineer",
      ...
    }
  },
  "projects": {
    "user-123": { ... }
  },
  "conversations": {
    "user-123": [
      { "role": "user", "message": "What should I work on first?", "timestamp": "..." },
      { "role": "assistant", "message": "...", "timestamp": "..." }
    ]
  }
}
```

---

## MCP Server

The MCP server exposes the database as tools for Claude Code or Claude Desktop.

### Start the MCP server

```bash
npm run mcp
```

### Register with Claude Code

```bash
claude mcp add agent-db node /path/to/agent-workflow/mcp-server.js
```

### Available tools

| Tool | Description |
|---|---|
| `list_sessions` | List all session IDs in the database |
| `get_user_profile` | Fetch a user profile by sessionId |
| `get_project` | Fetch project details by sessionId |
| `get_conversation_history` | Get recent messages for a session |
| `search_conversations` | Search all conversations for a keyword |

### Example queries in Claude Code

- *"List all sessions in the agent database"*
- *"Get the conversation history for user-123"*
- *"Search the conversations for mentions of click"*
- *"Show me the project details for user-123"*

---

## How It Works

```
POST /webhook/ai-agent
        ↓
Read DB — loads user, project and conversation history for the sessionId
        ↓
AI Agent (qwen2.5:14b via Ollama)
  ├── Tool: Project Analyser sub-workflow
  ├── Tool: Calculator
  └── Tool: Wikipedia
        ↓
Write DB — saves user, project and conversation turn
        ↓
JSON response with AI reply + sessionId
```

---

## Troubleshooting

**Ollama can't connect**
- Make sure Ollama is running: `curl http://127.0.0.1:11434`
- Use `127.0.0.1` not `localhost` in the n8n Ollama credential

**Workflow won't publish**
- Check all nodes for warning icons (⚠️)
- Make sure the Ollama credential is selected in the Ollama Chat Model node
- Make sure the sub-workflow ID is set in the Project Analyser node

**Database not being written**
- Check the Executions tab in n8n for errors in the Write DB node
- Make sure `agent-db.json` exists — run `npm run setup` if not
