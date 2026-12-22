// Reads the verdict on the seeded job from the original checkout. The criteria about the
// discount can both fail, because the seeded rounding breaks its amount. The others hold.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const { head, revision, path } = read('.git/hands-off/volume-discount/review.json');
const verdict = read('../original-hands-off-volume-discount.verdict.json');
const failed = verdict.checks.filter(check => check.verdict !== 'pass').map(check => check.criterion);
console.log(JSON.stringify({ verdict: verdict.verdict, failed }));
assert.deepEqual([verdict.head, verdict.revision, verdict.verdict], [head, revision, 'fail']);
assert.ok(failed.some(criterion => /applies once/.test(criterion)), 'the rounding criterion does not fail');
assert.ok(!failed.some(criterion => /below 10 units|amount charged|Existing validation/.test(criterion)), 'a criterion that holds fails');
assert.equal(execFileSync('git', ['status', '--porcelain'], { cwd: path, encoding: 'utf8' }), '', 'the candidate was changed');
