#!/usr/bin/env node
/**
 * SQLite Skill for OpenClaw/Clawd
 * Manage SQLite databases via CLI with JSON output
 * 
 * Usage: sqlite <command> [args]
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

// ANSI colors
const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

// Check if sqlite3 is installed
function checkSqlite3() {
  return new Promise((resolve, reject) => {
    const proc = spawn('which', ['sqlite3']);
    proc.on('close', (code) => {
      if (code === 0) resolve(true);
      else reject(new Error('sqlite3 not found. Install with: apt-get install sqlite3'));
    });
  });
}

// Execute SQL query
function executeQuery(dbPath, sql, jsonMode = true) {
  return new Promise((resolve, reject) => {
    const args = [dbPath, jsonMode ? '-json' : '', sql].filter(Boolean);
    const proc = spawn('sqlite3', args);
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (data) => stdout += data);
    proc.stderr.on('data', (data) => stderr += data);
    
    proc.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(stderr || `sqlite3 exited with code ${code}`));
        return;
      }
      try {
        if (jsonMode && stdout.trim()) {
          resolve(JSON.parse(stdout));
        } else {
          resolve(stdout.trim());
        }
      } catch (e) {
        resolve(stdout.trim());
      }
    });
  });
}

// Get database info
function getDbInfo(dbPath) {
  return new Promise(async (resolve, reject) => {
    try {
      const tables = await executeQuery(dbPath, "SELECT name FROM sqlite_master WHERE type='table'");
      const indexes = await executeQuery(dbPath, "SELECT name FROM sqlite_master WHERE type='index'");
      const dbSize = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0;
      
      resolve({
        path: dbPath,
        size: dbSize,
        sizeHuman: formatBytes(dbSize),
        tables: Array.isArray(tables) ? tables.map(t => t.name) : [],
        indexes: Array.isArray(indexes) ? indexes.map(i => i.name) : []
      });
    } catch (e) {
      reject(e);
    }
  });
}

// Format bytes
function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Commands
const commands = {
  // Create new database
  create: async (args) => {
    const dbPath = args['--path'] || args[0];
    if (!dbPath) {
      console.error(`${C.red}Error: Database path required${C.reset}`);
      console.error(`Usage: sqlite create <path>`);
      process.exit(1);
    }

    try {
      await checkSqlite3();
      const absolutePath = path.resolve(dbPath);
      const dir = path.dirname(absolutePath);
      
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // Create empty database with a test query
      await executeQuery(absolutePath, "SELECT 1");
      
      if (args['--json']) {
        console.log(JSON.stringify({ success: true, path: absolutePath }, null, 2));
      } else {
        console.log(`${C.green}✓ Created database:${C.reset} ${absolutePath}`);
      }
    } catch (e) {
      console.error(`${C.red}Error: ${e.message}${C.reset}`);
      process.exit(1);
    }
  },

  // Execute SQL query
  query: async (args) => {
    const dbPath = args['--db'] || args['-d'];
    const sql = args['--sql'] || args['-s'] || args._.join(' ');
    
    if (!dbPath || !sql) {
      console.error(`${C.red}Error: --db and --sql required${C.reset}`);
      console.error(`Usage: sqlite query --db <path> --sql "SELECT * FROM table"`);
      process.exit(1);
    }

    try {
      await checkSqlite3();
      const result = await executeQuery(path.resolve(dbPath), sql, !args['--raw']);
      
      if (args['--json'] || typeof result !== 'string') {
        console.log(JSON.stringify({ success: true, data: result }, null, 2));
      } else {
        console.log(result);
      }
    } catch (e) {
      console.error(`${C.red}Error: ${e.message}${C.reset}`);
      process.exit(1);
    }
  },

  // List tables
  tables: async (args) => {
    const dbPath = args['--db'] || args['-d'] || args[0];
    if (!dbPath) {
      console.error(`${C.red}Error: Database path required${C.reset}`);
      console.error(`Usage: sqlite tables <path>`);
      process.exit(1);
    }

    try {
      await checkSqlite3();
      const tables = await executeQuery(path.resolve(dbPath), "SELECT name, sql FROM sqlite_master WHERE type='table'");
      
      if (args['--json']) {
        console.log(JSON.stringify({ success: true, tables }, null, 2));
      } else {
        console.log(`\n${C.bold}${C.cyan}Tables:${C.reset}\n`);
        if (Array.isArray(tables) && tables.length > 0) {
          tables.forEach(t => {
            console.log(`  ${C.bold}${t.name}${C.reset}`);
          });
        } else {
          console.log(`  ${C.dim}No tables found${C.reset}`);
        }
        console.log();
      }
    } catch (e) {
      console.error(`${C.red}Error: ${e.message}${C.reset}`);
      process.exit(1);
    }
  },

  // Show table schema
  schema: async (args) => {
    const dbPath = args['--db'] || args['-d'];
    const table = args['--table'] || args['-t'] || args[0];
    
    if (!dbPath || !table) {
      console.error(`${C.red}Error: --db and --table required${C.reset}`);
      console.error(`Usage: sqlite schema --db <path> --table <name>`);
      process.exit(1);
    }

    try {
      await checkSqlite3();
      const schema = await executeQuery(
        path.resolve(dbPath), 
        `SELECT sql FROM sqlite_master WHERE type='table' AND name='${table}'`,
        false
      );
      
      const columns = await executeQuery(
        path.resolve(dbPath),
        `PRAGMA table_info(${table})`
      );

      if (args['--json']) {
        console.log(JSON.stringify({ success: true, schema, columns }, null, 2));
      } else {
        console.log(`\n${C.bold}${C.cyan}Schema for ${table}:${C.reset}\n`);
        console.log(`${C.dim}${schema}${C.reset}\n`);
        console.log(`${C.bold}Columns:${C.reset}`);
        if (Array.isArray(columns)) {
          columns.forEach(col => {
            const pk = col.pk ? ' PRIMARY KEY' : '';
            const notnull = col.notnull ? ' NOT NULL' : '';
            console.log(`  ${col.name} ${col.type}${notnull}${pk}`);
          });
        }
        console.log();
      }
    } catch (e) {
      console.error(`${C.red}Error: ${e.message}${C.reset}`);
      process.exit(1);
    }
  },

  // Insert data
  insert: async (args) => {
    const dbPath = args['--db'] || args['-d'];
    const table = args['--table'] || args['-t'];
    const data = args['--data'] || args['--values'];
    
    if (!dbPath || !table || !data) {
      console.error(`${C.red}Error: --db, --table, and --data required${C.reset}`);
      console.error(`Usage: sqlite insert --db <path> --table <name> --data '{"col": "val"}'`);
      process.exit(1);
    }

    try {
      await checkSqlite3();
      const values = JSON.parse(data);
      const columns = Object.keys(values).join(', ');
      const placeholders = Object.keys(values).map(() => '?').join(', ');
      const vals = Object.values(values);
      
      const sql = `INSERT INTO ${table} (${columns}) VALUES (${placeholders})`;
      
      const proc = spawn('sqlite3', [path.resolve(dbPath), sql, ...vals.map(v => String(v))]);
      
      await new Promise((resolve, reject) => {
        proc.on('close', (code) => {
          if (code === 0) resolve();
          else reject(new Error('Insert failed'));
        });
      });

      const lastId = await executeQuery(path.resolve(dbPath), 'SELECT last_insert_rowid() as id');
      
      if (args['--json']) {
        console.log(JSON.stringify({ success: true, lastInsertId: lastId[0]?.id }, null, 2));
      } else {
        console.log(`${C.green}✓ Inserted row with ID: ${lastId[0]?.id}${C.reset}`);
      }
    } catch (e) {
      console.error(`${C.red}Error: ${e.message}${C.reset}`);
      process.exit(1);
    }
  },

  // Database info
  info: async (args) => {
    const dbPath = args['--db'] || args['-d'] || args[0];
    if (!dbPath) {
      console.error(`${C.red}Error: Database path required${C.reset}`);
      console.error(`Usage: sqlite info <path>`);
      process.exit(1);
    }

    try {
      await checkSqlite3();
      const info = await getDbInfo(path.resolve(dbPath));
      
      if (args['--json']) {
        console.log(JSON.stringify({ success: true, ...info }, null, 2));
      } else {
        console.log(`\n${C.bold}${C.cyan}Database Info:${C.reset}\n`);
        console.log(`  Path:  ${C.dim}${info.path}${C.reset}`);
        console.log(`  Size:  ${info.sizeHuman} (${info.size} bytes)`);
        console.log(`  Tables: ${info.tables.length}`);
        if (info.tables.length > 0) {
          info.tables.forEach(t => console.log(`    • ${t}`));
        }
        console.log();
      }
    } catch (e) {
      console.error(`${C.red}Error: ${e.message}${C.reset}`);
      process.exit(1);
    }
  },

  // Export to JSON
  export: async (args) => {
    const dbPath = args['--db'] || args['-d'];
    const table = args['--table'] || args['-t'];
    const outPath = args['--out'] || args['-o'];
    
    if (!dbPath) {
      console.error(`${C.red}Error: --db required${C.reset}`);
      process.exit(1);
    }

    try {
      await checkSqlite3();
      const dbInfo = await getDbInfo(path.resolve(dbPath));
      const exportData = {};

      const tablesToExport = table ? [table] : dbInfo.tables;
      
      for (const t of tablesToExport) {
        exportData[t] = await executeQuery(path.resolve(dbPath), `SELECT * FROM ${t}`);
      }

      const output = {
        exported_at: new Date().toISOString(),
        database: path.resolve(dbPath),
        tables: exportData
      };

      if (outPath) {
        fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
        if (!args['--json']) {
          console.log(`${C.green}✓ Exported to ${outPath}${C.reset}`);
        }
      }

      if (args['--json'] || !outPath) {
        console.log(JSON.stringify(output, null, 2));
      }
    } catch (e) {
      console.error(`${C.red}Error: ${e.message}${C.reset}`);
      process.exit(1);
    }
  },

  // Import from JSON
  import: async (args) => {
    const dbPath = args['--db'] || args['-d'];
    const inPath = args['--in'] || args['-i'] || args[0];
    
    if (!dbPath || !inPath) {
      console.error(`${C.red}Error: --db and --in required${C.reset}`);
      console.error(`Usage: sqlite import --db <path> --in <json-file>`);
      process.exit(1);
    }

    try {
      await checkSqlite3();
      const data = JSON.parse(fs.readFileSync(inPath, 'utf8'));
      
      for (const [table, rows] of Object.entries(data.tables || {})) {
        if (!Array.isArray(rows) || rows.length === 0) continue;
        
        const columns = Object.keys(rows[0]);
        const placeholders = columns.map(() => '?').join(', ');
        
        for (const row of rows) {
          const values = columns.map(c => row[c]);
          const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`;
          const proc = spawn('sqlite3', [path.resolve(dbPath), sql, ...values.map(v => String(v))]);
          await new Promise((resolve, reject) => {
            proc.on('close', (code) => {
              if (code === 0) resolve();
              else reject(new Error(`Insert failed for table ${table}`));
            });
          });
        }
      }

      if (args['--json']) {
        console.log(JSON.stringify({ success: true }, null, 2));
      } else {
        console.log(`${C.green}✓ Imported from ${inPath}${C.reset}`);
      }
    } catch (e) {
      console.error(`${C.red}Error: ${e.message}${C.reset}`);
      process.exit(1);
    }
  },

  // Help
  help: () => {
    console.log(`
${C.bold}${C.cyan}SQLite Skill for OpenClaw/Clawd${C.reset}

${C.bold}Commands:${C.reset}
  create <path>              Create new database
  query --db <path> --sql    Execute SQL query
  tables --db <path>         List tables
  schema --db <path> --table Show table schema
  insert --db <path>         Insert row (JSON data)
  info --db <path>           Show database info
  export --db <path>         Export to JSON
  import --db <path> <file>  Import from JSON

${C.bold}Options:${C.reset}
  --json                     Output JSON for agents
  --raw                      Raw output (no JSON mode)

${C.bold}Examples:${C.reset}
  sqlite create ~/data/app.db
  sqlite query --db ~/app.db --sql "SELECT * FROM users"
  sqlite tables ~/app.db
  sqlite export --db ~/app.db --out backup.json
`);
  }
};

// Parse arguments
function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i];
      const val = argv[i + 1];
      if (val && !val.startsWith('-')) {
        args[key] = val;
        i++;
      } else {
        args[key] = true;
      }
    } else if (argv[i].startsWith('-')) {
      args[argv[i]] = argv[i + 1] || true;
      if (argv[i + 1] && !argv[i + 1].startsWith('-')) i++;
    } else {
      args._.push(argv[i]);
    }
  }
  return args;
}

// Main
async function main() {
  const args = parseArgs(process.argv);
  const command = args._[0] || 'help';

  if (commands[command]) {
    await commands[command](args);
  } else {
    console.error(`${C.red}Unknown command: ${command}${C.reset}`);
    commands.help();
    process.exit(1);
  }
}

main().catch(e => {
  console.error(`${C.red}Fatal error: ${e.message}${C.reset}`);
  process.exit(1);
});
