// @vitest-environment node
// Auto-test de `check:route-calls` (F2-k, porté du labo) : le contrôle passe
// sur le code réel et ÉCHOUE sur une copie de `src/` où l'appel a été retiré.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

const repo = fileURLToPath(new URL('..', import.meta.url));
const script = join(repo, 'scripts', 'check-route-calls.mjs');

function run(srcDir) {
  try {
    const out = execFileSync(process.execPath, [script], {
      encoding: 'utf8',
      env: { ...process.env, ROUTE_CALLS_SRC: srcDir },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { code: 0, out, err: '' };
  } catch (e) {
    return { code: e.status, out: String(e.stdout), err: String(e.stderr) };
  }
}

function mutatedCopy(file, mutate) {
  const dir = mkdtempSync(join(tmpdir(), 'route-calls-'));
  cpSync(join(repo, 'src'), dir, { recursive: true });
  const p = join(dir, file);
  writeFileSync(p, mutate(readFileSync(p, 'utf8')));
  return dir;
}

describe('check:route-calls : auto-test sur copie mutée', { timeout: 60000 }, () => {
  it('passe sur le code réel', () => {
    const r = run(join(repo, 'src'));
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/routes vérifiées : \d+ \/ exceptions : 0/);
  });

  // Le front passe la fonction à `useMutation` sans l'appeler
  // (`mutationFn: importTransactions`) : c'est ce nom, hors import, qui compte.
  const DROP_CALL = (s) => {
    expect(s).toMatch(/mutationFn: importTransactions\b/);
    return s.replace(/mutationFn: importTransactions\b/g, 'mutationFn: ignoredImportCall');
  };

  it("échoue quand l'appel est retiré mais l'import reste", () => {
    const dir = mutatedCopy('hooks/useTransactions.js', (s) => {
      const out = DROP_CALL(s);
      expect(out).toMatch(/^\s+importTransactions,$/m); // l'import reste
      return out;
    });
    try {
      const r = run(dir);
      expect(r.code).toBe(1);
      expect(r.err).toContain('POST /api/v1/portfolio/import');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('un commentaire qui nomme la fonction ne compte pas comme un appel', () => {
    const dir = mutatedCopy('hooks/useTransactions.js', (s) =>
      '// mutationFn: importTransactions\n/* importTransactions(file) */\n' + DROP_CALL(s));
    try {
      const r = run(dir);
      expect(r.code).toBe(1);
      expect(r.err).toContain('POST /api/v1/portfolio/import');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("une famille de fiche dont le hook ne l'appelle plus fait échouer", () => {
    const dir = mutatedCopy('hooks/useTickerCalendarDates.js', (s) => {
      expect(s).toMatch(/calendar-dates|CALENDAR_DATES/);
      return s.replace(/'calendar-dates'/g, "'autre-famille'").replace(/TICKER_FAMILIES\.CALENDAR_DATES/g, "'autre-famille'");
    });
    try {
      const r = run(dir);
      expect(r.code).toBe(1);
      expect(r.err).toContain('GET /api/v1/ticker/{symbol}/calendar-dates');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
