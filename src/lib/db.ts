import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { GRID_SIZE, type CellState } from "./game-config";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "sunlit_street.db");

declare global {
  var __sunlitDb: DatabaseSync | undefined;
}

export function createStarterTownGrid(): CellState[] {
  const grid: CellState[] = [];
  for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
    grid.push({
      cellIndex: i,
      kind: null,
      level: 0,
      staff: 0,
      pricing: "standard",
    });
  }

  const put = (
    r: number,
    c: number,
    kind: CellState["kind"],
    level = 1,
    staff = 1
  ) => {
    const idx = r * GRID_SIZE + c;
    grid[idx] = { cellIndex: idx, kind, level, staff, pricing: "standard" };
  };

  // Town Entrance Station at north edge of starter 6x6 plot (rows 2..7, cols 2..7)
  put(2, 4, "station", 1, 0);

  // Connected starter cobblestone main street (T-shaped bustling avenue)
  put(3, 4, "road", 1, 0);
  put(4, 4, "road", 1, 0);
  put(5, 4, "road", 1, 0);
  put(6, 4, "road", 1, 0);
  put(5, 3, "road", 1, 0);
  put(5, 5, "road", 1, 0);
  put(5, 6, "road", 1, 0);

  // Starter living shops & sakura park right next to the main street!
  put(3, 3, "cafe", 1, 1);
  put(3, 5, "bakery", 1, 1);
  put(4, 5, "park", 1, 0);
  put(4, 3, "ramen", 1, 1);

  return grid;
}

function hashPasswordForSeed(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'player',
      credits INTEGER NOT NULL DEFAULT 50,
      active_theme TEXT NOT NULL DEFAULT 'daylight',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS towns (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      day INTEGER NOT NULL DEFAULT 1,
      cash REAL NOT NULL DEFAULT 4200,
      reputation INTEGER NOT NULL DEFAULT 65,
      weather TEXT NOT NULL DEFAULT 'sunny',
      land_tier INTEGER NOT NULL DEFAULT 0,
      festival_active INTEGER NOT NULL DEFAULT 0,
      monument_unlocked INTEGER NOT NULL DEFAULT 0,
      grid_json TEXT NOT NULL,
      completed_milestones_json TEXT NOT NULL DEFAULT '[]',
      unlocked_themes_json TEXT NOT NULL DEFAULT '["daylight"]',
      active_event_json TEXT,
      last_report_json TEXT,
      net_worth REAL NOT NULL DEFAULT 7200,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS credit_packages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      credits_amount INTEGER NOT NULL,
      bonus_credits INTEGER NOT NULL DEFAULT 0,
      price_cents INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      badge TEXT,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      package_id TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      credits_to_grant INTEGER NOT NULL,
      provider TEXT NOT NULL DEFAULT 'sandbox',
      provider_ref TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      paid_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (package_id) REFERENCES credit_packages(id)
    );

    CREATE TABLE IF NOT EXISTS credit_ledger (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      delta INTEGER NOT NULL,
      balance_after INTEGER NOT NULL,
      reason_code TEXT NOT NULL,
      description TEXT NOT NULL,
      ref_id TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS action_logs (
      id TEXT PRIMARY KEY,
      town_id TEXT NOT NULL,
      day INTEGER NOT NULL,
      type TEXT NOT NULL,
      summary TEXT NOT NULL,
      delta_cash REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (town_id) REFERENCES towns(id) ON DELETE CASCADE
    );
  `);

  // Safe idempotent schema migrations for multi-island & social interaction columns
  const townCols = db.prepare("PRAGMA table_info(towns)").all() as { name: string }[];
  const colNames = new Set(townCols.map((c) => c.name));
  if (!colNames.has("active_island")) {
    db.exec("ALTER TABLE towns ADD COLUMN active_island TEXT NOT NULL DEFAULT 'sunlit_main'");
  }
  if (!colNames.has("islands_json")) {
    db.exec("ALTER TABLE towns ADD COLUMN islands_json TEXT");
  }
  if (!colNames.has("motto")) {
    db.exec("ALTER TABLE towns ADD COLUMN motto TEXT NOT NULL DEFAULT '海风晴空，好店常开！'");
  }
  if (!colNames.has("liked_towns_json")) {
    db.exec("ALTER TABLE towns ADD COLUMN liked_towns_json TEXT NOT NULL DEFAULT '[]'");
  }
  if (!colNames.has("fishing_json")) {
    db.exec("ALTER TABLE towns ADD COLUMN fishing_json TEXT");
  }

  seedInitialData(db);
}

function seedInitialData(db: DatabaseSync) {
  const now = new Date().toISOString();

  const existingPkgs = db
    .prepare("SELECT COUNT(*) as cnt FROM credit_packages")
    .get() as { cnt: number };
  if (existingPkgs.cnt === 0) {
    const insertPkg = db.prepare(`
      INSERT INTO credit_packages (id, name, tagline, credits_amount, bonus_credits, price_cents, currency, badge, active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    insertPkg.run(
      "pkg_starter",
      "街区烟花庆典包",
      "可办多次烟花祭，或解锁晴空钟楼地标",
      100,
      10,
      299,
      "USD",
      "入门"
    );
    insertPkg.run(
      "pkg_strategist",
      "繁华镇长扩张包",
      "特许扩地 + 钟楼地标 + 限定氛围天色皮肤",
      350,
      70,
      899,
      "USD",
      "推荐"
    );
    insertPkg.run(
      "pkg_tycoon",
      "都会商业大亨包",
      "全地块扩建 + 全套限定皮肤与无限庆典预算",
      1000,
      300,
      2299,
      "USD",
      "超值 +30%"
    );
  }

  const existingUsers = db
    .prepare("SELECT COUNT(*) as cnt FROM users")
    .get() as { cnt: number };
  if (existingUsers.cnt === 0) {
    const seeds = [
      {
        id: "user_founder",
        username: "创始人演示账号",
        email: "founder@aetherport.io",
        pass: "admin123",
        role: "admin",
        credits: 200,
        townName: "晴空示范商业街",
        day: 7,
        cash: 11800,
        rep: 84,
        landTier: 1,
        netWorth: 23400,
      },
      {
        id: "user_rival_1",
        username: "森田咖啡馆长",
        email: "morita@npc.sunlit.local",
        pass: "npc_locked_pw",
        role: "player",
        credits: 120,
        townName: "浅草晴空步行街",
        day: 14,
        cash: 26800,
        rep: 93,
        landTier: 2,
        netWorth: 52400,
      },
      {
        id: "user_rival_2",
        username: "面包师小满",
        email: "xiaoman@npc.sunlit.local",
        pass: "npc_locked_pw",
        role: "player",
        credits: 90,
        townName: "南风烘焙美食巷",
        day: 10,
        cash: 15200,
        rep: 87,
        landTier: 1,
        netWorth: 31500,
      },
    ];

    const insertUser = db.prepare(`
      INSERT INTO users (id, username, email, password_hash, role, credits, active_theme, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'daylight', ?)
    `);
    const insertTown = db.prepare(`
      INSERT INTO towns (id, user_id, name, day, cash, reputation, weather, land_tier, festival_active, monument_unlocked, grid_json, completed_milestones_json, unlocked_themes_json, net_worth, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'sunny', ?, 0, 0, ?, '[]', '["daylight"]', ?, ?)
    `);
    const insertLedger = db.prepare(`
      INSERT INTO credit_ledger (id, user_id, delta, balance_after, reason_code, description, ref_id, created_at)
      VALUES (?, ?, ?, ?, 'signup_grant', '新任镇长建街赠送点券', NULL, ?)
    `);

    for (const r of seeds) {
      const townId = `twn_${r.id}`;
      const grid = createStarterTownGrid();
      if (r.id === "user_founder") {
        grid[6 * GRID_SIZE + 3] = {
          cellIndex: 6 * GRID_SIZE + 3,
          kind: "bookstore",
          level: 2,
          staff: 2,
          pricing: "standard",
        };
        grid[6 * GRID_SIZE + 5] = {
          cellIndex: 6 * GRID_SIZE + 5,
          kind: "boutique",
          level: 1,
          staff: 2,
          pricing: "standard",
        };
      }
      insertUser.run(
        r.id,
        r.username,
        r.email,
        hashPasswordForSeed(r.pass),
        r.role,
        r.credits,
        now
      );
      insertTown.run(
        townId,
        r.id,
        r.townName,
        r.day,
        r.cash,
        r.rep,
        r.landTier,
        JSON.stringify(grid),
        r.netWorth,
        now
      );
      insertLedger.run(`led_${r.id}`, r.id, r.credits, r.credits, now);
    }

    db.prepare(`
      INSERT INTO orders (id, user_id, package_id, amount_cents, currency, credits_to_grant, provider, provider_ref, status, created_at, paid_at)
      VALUES ('ord_demo_001', 'user_rival_1', 'pkg_strategist', 899, 'USD', 420, 'sandbox', 'sbx_demo_001', 'paid', ?, ?)
    `).run(now, now);
  }
}

export function getDb(): DatabaseSync {
  if (!globalThis.__sunlitDb) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    initSchema(db);
    globalThis.__sunlitDb = db;
  }
  return globalThis.__sunlitDb;
}

export function withTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore
    }
    throw err;
  }
}
