import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { openStore } from '../src/store/db.js';

test('migration drops stored self-declarations from older databases', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'way-'));
  const file = path.join(dir, 'old.sqlite');
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE visits (id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, ip_hash TEXT NOT NULL,
    request_facts TEXT NOT NULL, client_facts TEXT, events TEXT NOT NULL DEFAULT '[]', declaration TEXT, category TEXT NOT NULL, confidence REAL NOT NULL)`);
  old.prepare('INSERT INTO visits VALUES (?, 1, 1, ?, ?, NULL, ?, ?, ?, 0.5)').run(
    'a', 'h', '{}', JSON.stringify([{ type: 'css', at: 1 }, { type: 'declared', at: 2 }]), JSON.stringify({ role: 'human', task: 'hi' }), 'human',
  );
  old.close();

  const store = openStore(file);
  const visit = store.getVisit('a');
  assert.deepEqual(visit.events, [{ type: 'css', at: 1 }]);
  assert.equal('declaration' in visit, false);
  store.close();
  const cols = new DatabaseSync(file).prepare('PRAGMA table_info(visits)').all().map((c) => c.name);
  assert.ok(!cols.includes('declaration'));
  fs.rmSync(dir, { recursive: true, force: true });
});
