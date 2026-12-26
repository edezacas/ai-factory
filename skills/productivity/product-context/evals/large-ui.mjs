// Writes the web client of setup-large.sh, one folder per commit. Always the same output.
import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = process.argv[2];
let seed = 7;
const random = n => (seed = (seed * 48271) % 2147483647) % n;
const pick = list => list[random(list.length)];
const hex = () => '#' + Array.from({ length: 6 }, () => '0123456789abcdef'[random(16)]).join('');
const title = text => text[0].toUpperCase() + text.slice(1).replaceAll('-', ' ');
function write(step, path, text) {
  const file = join(root, step, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}
const element = (name, usage, html) => `// ${usage}
class ${name.split('-').map(title).join('')} extends HTMLElement {
  connectedCallback() {
    this.innerHTML = \`${html}\`;
  }
}
customElements.define('${name}', ${name.split('-').map(title).join('')});
`;

write('first', 'AGENTS.md', `# acme-app

Order management service with the back office of the sales team.

## Commands

- \`npm test\`
- \`npm run typecheck\`

## Structure

- \`src/\`: orders and payments
- \`web/screens/<area>/\`: one file per screen
- \`web/components/\`: shared components
- \`web/styles/\`: stylesheets
- \`web/vendor/\`: third-party files, never edited
`);
symlinkSync('AGENTS.md', join(root, 'first', 'CLAUDE.md'));

// 2019. Global classes, and a colour of its own in almost every screen.
write('first', 'web/vendor/grid.min.css', '/*! simplegrid 3.1.0 */' + Array.from({ length: 60 }, (_, i) => `.sg-${i}{color:${hex()};width:${i}%}`).join(''));
write('first', 'web/styles/legacy.css', `body { font-family: Lato, sans-serif; font-size: 13px; color: #4a5568; background: #edf2f7; }
h1 { font-size: 26px; color: #2b6cb0; }
.panel { background: #ffffff; border: 1px solid #cbd5e0; border-radius: 2px; padding: 10px; }
.table td { border-bottom: 1px solid #cbd5e0; font-size: 12px; padding: 5px; }
.btn { border: 0; border-radius: 2px; padding: 6px 12px; background: #2b6cb0; color: #ffffff; }
.btn-danger { background: #c53030; }
.form-control { border: 1px solid #cbd5e0; border-radius: 2px; height: 28px; }
${Array.from({ length: 50 }, (_, i) => `.u-${i} { color: ${hex()}; font-size: ${10 + random(16)}px; }`).join('\n')}
`);
write('first', 'web/components/custom-select.js', element('custom-select', '<custom-select name="agency" url="/api/agencies"></custom-select>', '<select name="${this.getAttribute(\'name\')}"></select>'));
write('first', 'web/components/date-picker.js', element('date-picker', '<date-picker name="from"></date-picker>', '<input class="form-control" placeholder="dd/mm/yyyy" name="${this.getAttribute(\'name\')}">'));
const old = (area, name, extra = '') => `<link rel="stylesheet" href="../../vendor/grid.min.css">
<link rel="stylesheet" href="../../styles/legacy.css">
<h1 style="color: ${hex()}">${title(name)}</h1>
<div class="panel" style="border-color: ${hex()}">
  <form class="sg-row">
    <input class="form-control" name="text" placeholder="Search">
    <custom-select name="${pick(['agency', 'user', 'status', 'type'])}" url="/api/${area}/options"></custom-select>
    ${pick(['<date-picker name="from"></date-picker>', '<input type="checkbox" name="active"> Active'])}
    <button class="btn">Search</button>
  </form>
  <table class="table u-${random(50)}">
    <tr><th>Name</th><th>${pick(['Agency', 'Owner', 'Type'])}</th><th style="color: ${hex()}">Date</th>${extra}</tr>
  </table>
  <button class="btn">New</button>
  <button class="btn btn-danger">Delete</button>
</div>
<script>
  fetch('/api/${area}/${name}').then(response => response.json()).then(rows => render(rows));
</script>
`;
const first = {
  contacts: ['list', 'detail', 'edit', 'duplicates', 'documents', 'relations', 'import'],
  properties: ['list', 'detail', 'edit', 'photos', 'keys', 'owners', 'prices', 'map'],
  orders: ['list', 'detail', 'edit', 'payments', 'refunds'],
  agencies: ['list', 'detail', 'edit', 'users', 'offices'],
  reports: ['sales', 'visits', 'agents', 'sources', 'export'],
  settings: ['profile', 'roles', 'tags', 'templates', 'integrations'],
};
for (const [area, names] of Object.entries(first)) for (const name of names) write('first', `web/screens/${area}/${name}.html`, old(area, name));

// 2023. A redesign that stopped halfway.
write('redesign', 'web/styles/theme.css', `:root { --mk-main: #6b46c1; --mk-accent: #ed8936; --mk-line: #e2e8f0; --mk-text: #2d3748; }
.mk-page { font: 15px Poppins, sans-serif; color: var(--mk-text); }
.mk-box { border: 1px solid var(--mk-line); border-radius: 20px; padding: 24px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12); }
.mk-button { background: var(--mk-main); color: white; border-radius: 50px; padding: 10px 24px; }
.mk-button--alert { background: var(--mk-accent); }
.mk-input { border: 0; border-bottom: 2px solid var(--mk-line); }
`);
write('redesign', 'web/components/mk-select.js', element('mk-select', '<mk-select name="agency" url="/api/agencies"></mk-select>', '<select class="mk-input" name="${this.getAttribute(\'name\')}"></select>'));
write('redesign', 'web/components/mk-table.js', element('mk-table', '<mk-table columns="Name,Date" url="/api/contacts"></mk-table>', '<table class="mk-box"></table>'));
write('redesign', 'web/components/mk-chips.js', element('mk-chips', '<mk-chips name="status" options="open,closed"></mk-chips>', '<div role="group"></div>'));
const redesigned = (area, name) => `<link rel="stylesheet" href="../../styles/theme.css">
<main class="mk-page">
  <h1 style="font-size: ${22 + random(12)}px">${title(name)}</h1>
  <div class="mk-box" style="background: ${hex()}">
    <mk-chips name="status" options="open,closed"></mk-chips>
    <mk-select name="${pick(['agency', 'user', 'type'])}" url="/api/${area}/options"></mk-select>
    <input class="mk-input" type="date" name="from">
  </div>
  <mk-table columns="Name,${pick(['Agency', 'Owner', 'Type'])},Date" url="/api/${area}/${name}"></mk-table>
  <button class="mk-button">New</button>
  <button class="mk-button mk-button--alert">Delete</button>
</main>
`;
const second = {
  contacts: ['activity', 'tags', 'notes', 'preferences'],
  properties: ['portals', 'expenses', 'certificates'],
  orders: ['timeline', 'documents'],
  agencies: ['billing', 'invoices'],
  subscriptions: ['plans', 'usage', 'history'],
};
for (const [area, names] of Object.entries(second)) for (const name of names) write('redesign', `web/screens/${area}/${name}.html`, redesigned(area, name));

// 2026. The style to follow, in four screens.
write('tokens', 'web/styles/tokens.css', `:root {
  --ac-primary: #1f6f5c;
  --ac-on-primary: #ffffff;
  --ac-text: #1d2521;
  --ac-text-muted: #5c6b64;
  --ac-surface: #ffffff;
  --ac-page: #f4f6f5;
  --ac-border: #dce3e0;
  --ac-danger: #b3261e;
  --ac-font: Inter, sans-serif;
  --ac-text-base: 14px;
  --ac-text-title: 22px;
  --ac-radius: 8px;
  --ac-space: 16px;
}
.ac-page { background: var(--ac-page); color: var(--ac-text); font: var(--ac-text-base) var(--ac-font); padding: var(--ac-space); }
.ac-page h1 { font-size: var(--ac-text-title); }
.ac-card { background: var(--ac-surface); border: 1px solid var(--ac-border); border-radius: var(--ac-radius); padding: var(--ac-space); }
`);
for (const [name, usage, html] of [
  ['ac-button', '<ac-button>Save</ac-button>, <ac-button kind="danger">Delete</ac-button>', '<button>${this.innerHTML}</button>'],
  ['ac-field', '<ac-field label="Name" name="name"></ac-field>', '<label>${this.getAttribute(\'label\')}<input name="${this.getAttribute(\'name\')}"></label>'],
  ['ac-select', '<ac-select label="Agency" name="agency" source="/api/agencies"></ac-select>', '<label>${this.getAttribute(\'label\')}<input role="combobox" name="${this.getAttribute(\'name\')}"></label>'],
  ['ac-date', '<ac-date label="From" name="from"></ac-date>', '<label>${this.getAttribute(\'label\')}<input type="date" name="${this.getAttribute(\'name\')}"></label>'],
  ['ac-pill', '<ac-pill label="Status" options="open,done"></ac-pill>', '<button aria-haspopup="listbox">${this.getAttribute(\'label\')}</button>'],
  ['ac-table', '<ac-table columns="Name,Date" source="/api/tasks"></ac-table>', '<table></table>'],
]) write('tokens', `web/components/${name}.js`, element(name, usage, html));
const current = (name, filters, columns, source, form) => `<link rel="stylesheet" href="../../styles/tokens.css">
<main class="ac-page">
  <h1>${title(name)}</h1>
  ${filters}
  <ac-table columns="${columns}" source="${source}"></ac-table>
  <form class="ac-card">
    ${form}
    <ac-button>Save</ac-button>
    <ac-button kind="danger">Delete</ac-button>
  </form>
</main>
`;
write('tokens', 'web/screens/tasks/list.html', current('tasks', '<ac-pill label="Status" options="open,done"></ac-pill>', 'Task,Owner,Due', '/api/tasks', '<ac-field label="Task" name="task"></ac-field>\n    <ac-date label="Due" name="due"></ac-date>'));
write('tokens', 'web/screens/tasks/recurring.html', current('recurring', '<ac-pill label="Every" options="day,week,month"></ac-pill>', 'Task,Every,Owner', '/api/tasks/recurring', '<ac-field label="Task" name="task"></ac-field>\n    <ac-select label="Owner" name="owner" source="/api/users"></ac-select>'));
write('tokens', 'web/screens/agenda/week.html', current('week', '<ac-select label="User" name="user" source="/api/users"></ac-select>', 'Hour,Visit,User', '/api/agenda', '<ac-field label="Visit" name="visit"></ac-field>\n    <ac-date label="Day" name="day"></ac-date>'));
write('visits', 'web/screens/visits/planner.html', current('planner', '<ac-pill label="Result" options="pending,done,cancelled"></ac-pill>', 'Property,Contact,Day', '/api/visits', '<ac-select label="Property" name="property" source="/api/properties"></ac-select>\n    <ac-date label="Day" name="day"></ac-date>'));

// Later work on the other two styles.
for (const name of ['list', 'editor']) write('campaigns', `web/screens/campaigns/${name}.html`, redesigned('campaigns', name));
for (const [area, name] of [['contacts', 'list'], ['contacts', 'edit'], ['reports', 'sales'], ['reports', 'visits'], ['orders', 'list'], ['properties', 'edit']]) {
  write('upkeep', `web/screens/${area}/${name}.html`, old(area, name, '<th>Phone</th>'));
}
write('upkeep', 'web/screens/contacts/preferences.html', redesigned('contacts', 'preferences'));
