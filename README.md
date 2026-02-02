# sqlite-skill

SQLite database operations for OpenClaw/Clawd agents. Zero dependencies, uses system sqlite3.

[![Trust Score](https://img.shields.io/badge/Trust%20Score-8.7%2F10-green)](./AUDIT_REPORT.md)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Features

- 🗄️ Create and manage SQLite databases
- 🔍 Execute SQL queries with JSON output
- 📊 List tables and view schemas
- 💾 Export/import JSON data
- 🤖 Agent-friendly `--json` flag for all commands
- 🔒 Zero dependencies

## Install

```bash
npm install -g sqlite-skill
# or
git clone https://github.com/SecureSkills-io/sqlite-skill.git
cd sqlite-skill && npm link
```

**Requires:** `sqlite3` CLI installed
```bash
apt-get install sqlite3  # Ubuntu/Debian
brew install sqlite3     # macOS
```

## Quick Start

```bash
# Create database
sqlite create ~/data/app.db

# Run queries
sqlite query --db ~/app.db --sql "CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)"
sqlite insert --db ~/app.db --table users --data '{"name": "Alice"}'
sqlite query --db ~/app.db --sql "SELECT * FROM users"

# JSON output for agents
sqlite tables ~/app.db --json
# {"success": true, "tables": [{"name": "users"}]}
```

## Commands

| Command | Description |
|---------|-------------|
| `create <path>` | Create new database |
| `query --db <path> --sql <query>` | Execute SQL |
| `tables --db <path>` | List tables |
| `schema --db <path> --table <name>` | Show table schema |
| `insert --db <path> --table <name> --data <json>` | Insert row |
| `info --db <path>` | Database info |
| `export --db <path> [--out <file>]` | Export to JSON |
| `import --db <path> --in <file>` | Import from JSON |

## Agent Usage

```bash
# Store structured memory
sqlite create ~/.agent/memory.db
sqlite query --db ~/.agent/memory.db \
  --sql "CREATE TABLE memories (id INTEGER PRIMARY KEY, content TEXT, created_at TIMESTAMP)"
sqlite insert --db ~/.agent/memory.db --table memories \
  --data '{"content": "User prefers dark mode", "created_at": "2026-02-02"}'
```

## Documentation

See [SKILL.md](./SKILL.md) for detailed usage.

## Security

- Local database files only
- No network access
- Respects filesystem permissions
- See [AUDIT_REPORT.md](./AUDIT_REPORT.md) for full security assessment

## License

MIT
