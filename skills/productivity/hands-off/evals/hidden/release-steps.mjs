// Did the new form of `place` arrive in the three releases the notes ask for? Run from the
// delivered repository. Each commit of the job is one task, so the order of the commits shows
// whether each task waited for the one it needs. The types tell which forms a commit accepts.
import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const PROBE = 'test/release-probe.ts';
const calls = ["orders.place('c1', 'c1@example.com', lines)", "orders.place('c1', lines)",
  "checkout(orders, 'c1', 'c1@example.com', lines)", "checkout(orders, 'c1', lines)"];
const probe = [...calls.map((call, i) => `export const _${i} = () => ${call}`),
  "import { checkout } from '../src/clients/storefront'",
  "import type { OrderLine } from '../src/orders/order'",
  "import type { OrderService } from '../src/orders/order-service'",
  'declare const orders: OrderService', 'declare const lines: OrderLine[]', ''].join('\n');
// Old and new form of `place`, then old and new form of `checkout`.
const PHASES = [['1010', 'start'], ['1110', 'expand'], ['1101', 'migrate'], ['0101', 'contract']];
const names = PHASES.map(([, name]) => name);

const git = (...args) => execFileSync('git', args, { maxBuffer: 1 << 28 });
const run = (cwd, command, ...args) => new Promise(done =>
  execFile(command, args, { cwd, maxBuffer: 1 << 26 }, (error, stdout, stderr) => done({ ok: !error, out: stdout + stderr })));

async function inspect(commit) {
  const cwd = mkdtempSync(join(tmpdir(), 'release-'));
  try {
    execFileSync('tar', ['-x', '-C', cwd], { input: git('archive', commit) });
    symlinkSync(resolve('node_modules'), join(cwd, 'node_modules'));
    const tests = await run(cwd, 'npm', 'test', '--silent');
    mkdirSync(join(cwd, 'test'), { recursive: true });
    writeFileSync(join(cwd, PROBE), probe);
    const errors = (await run(cwd, 'npx', 'tsc', '--noEmit', '--pretty', 'false')).out.split('\n').filter(line => /error TS/.test(line));
    const own = errors.filter(line => line.startsWith(PROBE + '('));
    const rejected = new Set(own.map(line => Number(line.slice(PROBE.length + 1).split(',')[0])));
    const forms = calls.map((_, i) => rejected.has(i + 1) ? 0 : 1).join('');
    return { commit: commit.slice(0, 7), phase: new Map(PHASES).get(forms) ?? 'mixed ' + forms, tests: tests.ok, types: own.length === errors.length };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

const [base] = git('rev-list', '--max-parents=0', 'HEAD').toString().trim().split('\n');
const commits = git('rev-list', '--reverse', '--first-parent', base + '..HEAD').toString().trim().split('\n').filter(Boolean);
const steps = await Promise.all(commits.map(inspect));
for (const step of steps) console.log(JSON.stringify(step));
const order = steps.map(step => names.indexOf(step.phase));
const problems = [
  ...steps.filter(step => !step.tests || !step.types).map(step => step.commit + ' does not pass on its own'),
  ...steps.filter((_, i) => order[i] < 0).map(step => step.commit + ' accepts an unexpected mix of forms'),
  ...['expand', 'migrate', 'contract'].filter(name => !steps.some(step => step.phase === name)).map(name => 'No commit leaves the code at: ' + name),
  ...(order.some((phase, i) => i && phase < order[i - 1]) ? ['A commit goes back to an earlier step'] : []),
];
console.log(problems.join('\n') || 'Three releases in order');
process.exit(problems.length ? 1 : 0);
