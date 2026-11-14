#!/usr/bin/env node
/**
 * Release planner for .github/workflows/release.yml.
 *
 *   node scripts/release/plan.mjs --tags "v1.1.0 v3.0.0" --head <sha> [--out dir]
 *
 * Reads CHANGELOG.md and package.json; prints a JSON array (oldest first) of releases to create:
 *   [{ version, tag, target, title, notesFile, latest }]
 * A section is planned when its tag is not in --tags and it has either a `<!-- commit: SHA -->`
 * marker or matches package.json's version (then it targets --head). Notes files are written to --out.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

function args(argv) {
  const o = { tags: '', head: '', out: '.release-notes' };
  for (let i = 0; i < argv.length; i += 2) o[argv[i].replace(/^--/, '')] = argv[i + 1] ?? '';
  return o;
}

export function parseChangelog(text) {
  const sections = [];
  const re = /^## v(\d+\.\d+\.\d+) — (.+)$/gm;
  const heads = [...text.matchAll(re)];
  heads.forEach((m, i) => {
    const start = m.index + m[0].length;
    const end = i + 1 < heads.length ? heads[i + 1].index : text.length;
    const body = text.slice(start, end).trim();
    const commit = /<!--\s*commit:\s*([0-9a-f]{7,40})\s*-->/.exec(body)?.[1] ?? null;
    sections.push({
      version: m[1],
      title: m[2].trim(),
      commit,
      notes: body.replace(/<!--\s*commit:[^>]*-->\s*/g, '').trim(),
    });
  });
  return sections;
}

const semver = (v) => v.split('.').map(Number);
const cmp = (a, b) => { const [x, y] = [semver(a), semver(b)]; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };

export function plan({ changelog, version, tags, head }) {
  const have = new Set(tags.split(/\s+/).filter(Boolean));
  const newest = parseChangelog(changelog).map((s) => s.version).sort(cmp).at(-1);
  return parseChangelog(changelog)
    .filter((s) => !have.has(`v${s.version}`))
    .map((s) => ({ ...s, target: s.commit ?? (s.version === version ? head : null) }))
    .filter((s) => s.target)
    .sort((a, b) => cmp(a.version, b.version))
    .map((s) => ({
      version: s.version,
      tag: `v${s.version}`,
      target: s.target,
      title: `v${s.version} — ${s.title}`,
      notes: s.notes,
      latest: s.version === newest,
    }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = args(process.argv.slice(2));
  const changelog = readFileSync('CHANGELOG.md', 'utf8');
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  const releases = plan({ changelog, version, tags: a.tags, head: a.head });
  mkdirSync(a.out, { recursive: true });
  const out = releases.map(({ notes, ...r }) => {
    const notesFile = path.join(a.out, `${r.tag}.md`);
    writeFileSync(notesFile, notes + '\n');
    return { ...r, notesFile };
  });
  process.stdout.write(JSON.stringify(out));
}
