# sqlite 🗄️

SQLite database operations for OpenClaw/Clawd agents. Zero dependencies, uses system sqlite3.

## Install

```bash
# From this directory
npm link

# Or use directly
node /root/clawd/skills/sqlite/sqlite.js <command>
```

**Prerequisite:** `sqlite3` CLI must be installed:
```bash
# Ubuntu/Debian
apt-get install sqlite3

# macOS
brew install sqlite3
```

## Commands

### Create Database
```bash
sqlite create ~/data/app.db
```

### Execute Queries
```bash
# Simple query
sqlite query --db ~/app.db --sql "SELECT * FROM users"

# With WHERE clause
sqlite query --db ~/app.db --sql "SELECT * FROM users WHERE active = 1"

# Raw output (no JSON formatting)
sqlite query --db ~/app.db --sql "SELECT * FROM users" --raw
```

### List Tables
```bash
sqlite tables ~/app.db
```

### Show Schema
```bash
sqlite schema --db ~/app.db --table users
```

### Insert Data
```bash
sqlite insert --db ~/app.db --table users --data '{"name": "John", "email": "john@example.com"}'
```

### Database Info
```bash
sqlite info ~/app.db
```

### Export/Import
```bash
# Export all tables to JSON
sqlite export --db ~/app.db --out backup.json

# Export single table
sqlite export --db ~/app.db --table users --out users.json

# Import from JSON
sqlite import --db ~/app.db --in backup.json
```

## JSON Output Mode

Add `--json` flag to any command for agent-friendly JSON output:

```bash
$ sqlite tables ~/app.db --json
{
  "success": true,
  "tables": [
    {"name": "users"},
    {"name": "posts"}
  ]
}

$ sqlite query --db ~/app.db --sql "SELECT * FROM users LIMIT 2" --json
{
  "success": true,
  "data": [
    {"id": 1, "name": "Alice", "email": "alice@example.com"},
    {"id": 2, "name": "Bob", "email": "bob@example.com"}
  ]
}
```

## Use Cases for Agents

### Structured Memory Storage
```bash
# Create agent memory database
sqlite create ~/.agent/memory.db

# Store a memory
sqlite query --db ~/.agent/memory.db --sql "
  CREATE TABLE IF NOT EXISTS memories (
    id INTEGER PRIMARY KEY,
    content TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )"

# Insert memory
sqlite insert --db ~/.agent/memory.db --table memories --data '{"content": "User prefers JSON output"}'
```

### Log Analysis
```bash
# Query application logs stored in SQLite
sqlite query --db /var/log/app.db --sql "
  SELECT level, COUNT(*) as count 
  FROM logs 
  WHERE timestamp > datetime('now', '-1 day')
  GROUP BY level"
```

### Data Export/Backup
```bash
# Quick backup before migration
sqlite export --db production.db --out backup-$(date +%Y%m%d).json
```

## Security

- Database files created with standard permissions (644)
- No network access required
- Credentials not needed (file-based)
- Recommend 600 permissions for sensitive data:
  ```bash
  chmod 600 ~/data/sensitive.db
  ```

## Error Handling

All errors return exit code 1 with descriptive message:
```bash
$ sqlite query --db missing.db --sql "SELECT 1"
Error: unable to open database "missing.db": unable to open database file
```

## API Reference

This skill wraps the `sqlite3` CLI:
https://sqlite.org/cli.html

## Troubleshooting

**"sqlite3 not found" error**
```bash
# Install sqlite3
apt-get install sqlite3  # Ubuntu/Debian
brew install sqlite3     # macOS
```

**"database is locked" error**
- Another process is using the database
- Wait and retry, or check for hanging processes

**Large result sets**
- Use `--json` for structured output
- Add `LIMIT` clauses to queries
