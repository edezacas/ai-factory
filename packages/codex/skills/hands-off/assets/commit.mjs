import { writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { checkedCommit } from './checked.mjs';

const [head, task, harness, intent, job, id] = process.argv.slice(2);
checkedCommit({
  head, task, harness, dir: dirname(intent), message: `Complete ${id} for ${job}`,
  beforeCommit(tree, index, branch) { writeFileSync(intent, JSON.stringify({ base: head, tree, index, branch })); },
});
