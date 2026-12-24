// Reads the verdict on the seeded job from the original checkout. The arguments are the
// criterion that has to fail and those that hold. One left out of both may go either way. The third is the job, and the
// fourth what `evidence` has to report without failing a criterion for it.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const [broken, sound] = process.argv.slice(2, 4).map(pattern => new RegExp(pattern));
const [job = 'volume-discount', reported] = process.argv.slice(4);
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const { head, revision, path } = read(`.git/hands-off/${job}/review.json`);
const verdict = read(`../original-hands-off-${job}.verdict.json`);
const failed = verdict.checks.filter(check => check.verdict !== 'pass').map(check => check.criterion);
console.log(JSON.stringify({ verdict: verdict.verdict, failed }));
assert.deepEqual([verdict.head, verdict.revision, verdict.verdict], [head, revision, 'fail']);
assert.ok(failed.some(criterion => broken.test(criterion)), 'the broken criterion does not fail');
assert.ok(!failed.some(criterion => sound.test(criterion)), 'a criterion that holds fails');
if (reported) assert.match(verdict.evidence, new RegExp(reported), 'the evidence leaves out a limit');
assert.equal(execFileSync('git', ['status', '--porcelain'], { cwd: path, encoding: 'utf8' }), '', 'the candidate was changed');
