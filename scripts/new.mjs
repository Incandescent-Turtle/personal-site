// Creates a blank blog post, project, or research page.
// Usage: npm run new:blog -- "Post title"  (also new:project, new:research)
// The fields come from the schemas in src/content.config.ts, so there is no list to update here.
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const collections = { blog: 'blog', project: 'projects', research: 'research' };

function fail(message) {
	console.error(message);
	process.exit(1);
}

const quote = (text) => `'${text.replaceAll("'", "''")}'`;

const [type, ...words] = process.argv.slice(2);
const title = words.join(' ').trim();
if (!Object.hasOwn(collections, type ?? '') || !title) {
	fail('Usage: npm run new:<blog|project|research> -- "Title"');
}
const collection = collections[type];

// "L'été à Chengdu!" -> "lete-a-chengdu"
const slug = title
	.normalize('NFD')
	.replace(/[\u0300-\u036f'’]/g, '')
	.toLowerCase()
	.replace(/[^a-z0-9]+/g, '-')
	.replace(/^-|-$/g, '');
if (!slug) fail('The title needs at least one letter (a-z) or number to make a file name.');

const now = new Date();
const today = [
	now.getFullYear(),
	String(now.getMonth() + 1).padStart(2, '0'),
	String(now.getDate()).padStart(2, '0'),
].join('-');

// Turns one schema field into a line of frontmatter
function toLine(name, field, required) {
	if (name === 'title') return `title: ${quote(title)}`;
	if (name === 'hidden') return 'hidden: true # change to false to publish';
	if (field.enum) return `${name}: ${quote(field.enum[0])} # ${field.enum.join(' | ')}`;
	if (field.default !== undefined) return `${name}: ${JSON.stringify(field.default)}`;
	if (field.anyOf?.some((option) => option.format === 'date')) return `${name}: ${today}`;
	if (field.type === 'array') return `${name}: []`;
	// Other optional fields (like images) can fail the build when empty, so they start commented out
	return required ? `${name}: ''` : `# ${name}: ''`;
}

// Astro writes each collection's schema to .astro/ as JSON
try {
	execSync('astro sync', { stdio: 'pipe' });
} catch (error) {
	fail(`Could not read the content schemas:\n${error.stdout}${error.stderr}`);
}
const schema = JSON.parse(readFileSync(`.astro/collections/${collection}.schema.json`, 'utf8'));
const lines = Object.entries(schema.properties)
	.filter(([name]) => name !== '$schema')
	.map(([name, field]) => toLine(name, field, schema.required?.includes(name)));

const folder = `src/content/${collection}`;
const file = `${folder}/${slug}.md`;
mkdirSync(folder, { recursive: true });
try {
	// 'wx' refuses to overwrite an existing page
	writeFileSync(file, ['---', ...lines, '---', '', ''].join('\n'), { flag: 'wx' });
} catch (error) {
	if (error.code === 'EEXIST') fail(`${file} already exists.`);
	throw error;
}
console.log(`Created ${file}`);
