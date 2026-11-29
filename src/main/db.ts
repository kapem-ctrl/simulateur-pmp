import { DatabaseSync } from 'node:sqlite'

const MIGRATIONS: string[] = [
  // v1
  `
  CREATE TABLE questions (
    id TEXT PRIMARY KEY,
    version INTEGER NOT NULL,
    hash TEXT NOT NULL,
    json TEXT NOT NULL,
    domain TEXT NOT NULL,
    task INTEGER NOT NULL,
    approach TEXT NOT NULL,
    type TEXT NOT NULL,
    difficulty INTEGER NOT NULL,
    case_id TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX idx_questions_domain ON questions(domain, task);
  CREATE TABLE question_history (
    id TEXT NOT NULL,
    version INTEGER NOT NULL,
    hash TEXT NOT NULL,
    json TEXT NOT NULL,
    replaced_at TEXT NOT NULL
  );
  CREATE TABLE cases (
    id TEXT PRIMARY KEY,
    version INTEGER NOT NULL,
    hash TEXT NOT NULL,
    json TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE exam_sessions (
    id TEXT PRIMARY KEY,
    mode TEXT NOT NULL,
    status TEXT NOT NULL,
    seed INTEGER NOT NULL,
    state TEXT NOT NULL,
    score TEXT,
    score_pct REAL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    finished_at TEXT
  );
  CREATE INDEX idx_sessions_status ON exam_sessions(status, created_at);
  CREATE TABLE attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id TEXT NOT NULL,
    session_id TEXT,
    mode TEXT NOT NULL,
    response TEXT,
    correct INTEGER NOT NULL,
    time_ms INTEGER NOT NULL,
    flagged INTEGER NOT NULL DEFAULT 0,
    pretest INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_attempts_question ON attempts(question_id, created_at);
  CREATE TABLE question_flags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id TEXT NOT NULL,
    comment TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL,
    resolved_at TEXT
  );
  CREATE TABLE leitner (
    question_id TEXT PRIMARY KEY,
    box INTEGER NOT NULL,
    streak INTEGER NOT NULL,
    due_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE study_days (day TEXT PRIMARY KEY, seconds INTEGER NOT NULL DEFAULT 0, questions INTEGER NOT NULL DEFAULT 0);
  `
]

export function openDatabase(path: string): DatabaseSync {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL;')
  const row = db.prepare('PRAGMA user_version').get() as { user_version: number }
  for (let v = row.user_version; v < MIGRATIONS.length; v++) {
    db.exec('BEGIN')
    try {
      db.exec(MIGRATIONS[v])
      db.exec(`PRAGMA user_version = ${v + 1}`)
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  return db
}

export function tx<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN')
  try {
    const out = fn()
    db.exec('COMMIT')
    return out
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
