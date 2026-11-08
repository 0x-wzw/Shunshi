/**
 * Python engine bridge. execFile with an argv array — no shell, no string interpolation.
 * Replaces the previous execSync(`python3 ... "${question}"`) calls, which allowed
 * command injection through gender, birth fields, and `$(...)` inside the question.
 */

import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

const ENGINE_DIR = path.join(process.cwd(), 'engine');
const PYTHON = process.env.SHUNSHI_PYTHON || 'python3';

async function runEngine(args: string[], timeoutMs = 10_000): Promise<unknown> {
  const { stdout } = await run(PYTHON, ['-m', 'celestial_computations', ...args], {
    cwd: ENGINE_DIR,
    timeout: timeoutMs,
    maxBuffer: 4 * 1024 * 1024,
    env: { ...process.env, PYTHONPATH: ENGINE_DIR, PYTHONIOENCODING: 'utf-8' },
  });
  const start = stdout.indexOf('{');
  if (start < 0) throw new Error('Python engine returned no JSON');
  return JSON.parse(stdout.slice(start));
}

export interface PythonShunshiResult {
  个人校准: { 四柱: { 年: string; 月: string; 日: string; 时: string }; [k: string]: unknown };
  [k: string]: unknown;
}

export async function runShunshiDecision(p: {
  year: number; month: number; day: number; hour: number;
  gender: 'male' | 'female'; question: string;
}): Promise<PythonShunshiResult> {
  const args = ['shunshi', String(p.year), String(p.month), String(p.day), String(p.hour), p.gender];
  if (p.question) args.push(p.question);
  return (await runEngine(args)) as PythonShunshiResult;
}

export async function runHexagramToss(): Promise<unknown> {
  // Fixed program text; no user input reaches it.
  const code = [
    'import json',
    'from celestial_computations.shunshi import toss_hexagram',
    'r = toss_hexagram()',
    "o = r['original']; c = r.get('changed')",
    "print(json.dumps({'本卦': o.to_dict(), '变卦': c.to_dict() if c else None, '变爻': r['changing_positions'], '爻象': r['lines'], '变爻数量': r['moving_line_count']}, ensure_ascii=False))",
  ].join('\n');
  const { stdout } = await run(PYTHON, ['-c', code], {
    cwd: ENGINE_DIR,
    timeout: 10_000,
    env: { ...process.env, PYTHONPATH: ENGINE_DIR, PYTHONIOENCODING: 'utf-8' },
  });
  return JSON.parse(stdout.slice(stdout.indexOf('{')));
}
