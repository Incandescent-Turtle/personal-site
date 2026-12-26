import type { D1Database } from '@cloudflare/workers-types';
import { ACTIONS, confirmButtons, entryButtons, parseButtonId } from '../lib/discord-buttons';
import {
	type DiscordEnv,
	ONLY_VISIBLE_TO_ME,
	REQUEST_TIMEOUT_MS,
	deleteMessage,
	postEntry,
	sendPrivateReply,
} from '../lib/discord-messages';
import { type Entry, STATUS, type Status } from '../lib/entries';
import { sendUnsentEntries, sendUnsentMessages, sendUnsentSpam } from '../lib/unsent';

interface Env extends DiscordEnv {
	DB: D1Database;
	DISCORD_PUBLIC_KEY: string;
	DISCORD_USER_ID: string;
	DEPLOY_HOOK_URL: string;
}

interface Context {
	request: Request;
	env: Env;
	waitUntil: (promise: Promise<unknown>) => void;
}

interface Command {
	application_id: string;
	token: string;
	data: { name: string };
}

interface ButtonClick {
	application_id: string;
	token: string;
	data: { custom_id: string };
	message: { id: string; channel_id: string };
}

// Interaction and response types, from Discord's API
const PING = 1;
const COMMAND = 2;
const BUTTON_CLICK = 3;
const PONG = 1;
const REPLY = 4;
const REPLY_LATER = 5;
const ACKNOWLEDGE = 6;
const UPDATE_MESSAGE = 7;

const SIGNATURE_BYTES = 64;

// Discord calls this when a button is clicked or a command is used
export async function onRequestPost(context: Context): Promise<Response> {
	const { request, env } = context;
	const body = await request.text();
	if (!(await isFromDiscord(request, body, env.DISCORD_PUBLIC_KEY))) {
		return new Response('Invalid signature.', { status: 401 });
	}

	const interaction = JSON.parse(body);
	// Table tenis practice :p
	if (interaction.type === PING) return Response.json({ type: PONG });

	if (interaction.member?.user.id !== env.DISCORD_USER_ID) {
		return new Response('Not allowed.', { status: 403 });
	}

	if (interaction.type === COMMAND) return handleCommand(context, interaction);
	if (interaction.type === BUTTON_CLICK) return handleButtonClick(context, interaction);
	return new Response('Not supported.', { status: 400 });
}

// /guestbook and /contact post what Discord missed, and reply with counts
function handleCommand({ env, waitUntil }: Context, command: Command): Response {
	// Posting can take longer than the 3 seconds Discord waits for a reply
	waitUntil(
		sendUnsentAndReply(env, command).catch((error) => {
			console.error(error);
			return sendPrivateReply(env, command, `Something went wrong: ${error.message}`);
		}),
	);
	return Response.json({ type: REPLY_LATER, data: { flags: ONLY_VISIBLE_TO_ME } });
}

async function sendUnsentAndReply(env: Env, command: Command): Promise<void> {
	const reply = command.data.name === 'contact' ? await resendContactMessages(env) : await resendGuestbook(env);
	await sendPrivateReply(env, command, reply);
}

async function resendContactMessages(env: Env): Promise<string> {
	const justSent = await sendUnsentMessages(env);
	return getContactCounts(env.DB, justSent);
}

async function resendGuestbook(env: Env): Promise<string> {
	const [entries, spam] = await Promise.all([sendUnsentEntries(env), sendUnsentSpam(env)]);
	return getGuestbookCounts(env.DB, entries + spam);
}

function handleButtonClick(context: Context, interaction: ButtonClick): Response {
	const { env } = context;
	const { siteEnv, action, from, to, id } = parseButtonId(interaction.data.custom_id);
	// If dev and env got messed up
	if (siteEnv !== env.SITE_ENV) {
		return privateReply(`This button is for the ${siteEnv} site, but was sent to ${env.SITE_ENV}.`);
	}
	
	if (action === ACTIONS.ask) {
		return replaceButtons(confirmButtons(env.SITE_ENV, from, to, id));
	}

	if (action === ACTIONS.cancel) {
		return replaceButtons(entryButtons(env.SITE_ENV, from, id));
	}
	
	if (action !== ACTIONS.confirm) {
		return new Response('Unknown button.', { status: 400 });
	}

	context.waitUntil(
		moveEntry(env, interaction, id, from, to).catch((error) => {
			console.error(error);
			return sendPrivateReply(env, interaction, `Something went wrong: ${error.message}`);
		}),
	);
	return Response.json({ type: ACKNOWLEDGE });
}

// Changes an entry's status, and moves its message to the matching channel
async function moveEntry(env: Env, click: ButtonClick, id: number, from: Status, to: Status): Promise<void> {
	const reply = (text: string) => succeeds(sendPrivateReply(env, click, text));

	// 1. Change the status
	const entry = await setStatus(env.DB, id, from, to);
	if (!entry) {
		await reply('This entry was already moved.');
		return;
	}

	// 2. Post it in the new channel, or undo step 1 so the button can be clicked again
	const posted = await succeeds(postEntry(env, entry, to));
	if (!posted) {
		await setStatus(env.DB, id, to, from);
		await reply("The entry couldn't be posted in its new channel, so it wasn't moved. Please try again.");
		return;
	}

	// 3. Rebuild the site, if this changes what it shows
	if (from === STATUS.approved || to === STATUS.approved) {
		const rebuilt = await succeeds(rebuildSite(env));
		if (!rebuilt) await reply('The entry was moved, but the site rebuild failed. Redeploy it from Cloudflare.');
	}

	// 4. Delete the old message
	const deleted = await succeeds(deleteMessage(env, click.message.channel_id, click.message.id));
	if (!deleted) await reply("The entry was moved, but this old message couldn't be deleted. Delete it by hand.");
}

// Waits for a step to finish, and returns whether it worked. Errors are logged
async function succeeds(step: Promise<unknown>): Promise<boolean> {
	try {
		await step;
		return true;
	} catch (error) {
		console.error(error);
		return false;
	}
}

function privateReply(content: string): Response {
	return Response.json({ type: REPLY, data: { content, flags: ONLY_VISIBLE_TO_ME } });
}

function replaceButtons(components: object[]): Response {
	return Response.json({ type: UPDATE_MESSAGE, data: { components } });
}

// Returns null if the entry's status is no longer "from", e.g. if the button was clicked twice
async function setStatus(db: D1Database, id: number, from: Status, to: Status): Promise<Entry | null> {
	// Also marks it as sent, because a clicked button means it is on Discord
	return db.prepare('UPDATE entries SET status = ?, sent = 1 WHERE id = ? AND status = ? RETURNING id, name, message')
		.bind(to, id, from)
		.first<Entry>();
}

async function rebuildSite(env: Env): Promise<void> {
	const response = await fetch(env.DEPLOY_HOOK_URL, { method: 'POST', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
	if (!response.ok) throw new Error(`The deploy hook returned ${response.status}`);
}

async function getGuestbookCounts(db: D1Database, justSent: number): Promise<string> {
	const { results } = await db.prepare('SELECT status, COUNT(*) AS count FROM entries GROUP BY status')
		.all<{ status: Status; count: number }>();
	const count = (status: Status) => results.find((row) => row.status === status)?.count ?? 0;
	const spamCount = await db.prepare('SELECT COUNT(*) AS count FROM spam').first<number>('count');
	const unsentCount = await db.prepare(
		'SELECT (SELECT COUNT(*) FROM entries WHERE sent = 0) + (SELECT COUNT(*) FROM spam WHERE sent = 0) AS count',
	).first<number>('count');
	return [
		`Pending: ${count(STATUS.pending)}`,
		`Approved: ${count(STATUS.approved)}`,
		`Rejected: ${count(STATUS.rejected)}`,
		`Spam: ${spamCount} (caught by honeypot)`,
		`Missed, sent just now: ${justSent}`,
		`Still unsent: ${unsentCount}`,
	].join('\n');
}

async function getContactCounts(db: D1Database, justSent: number): Promise<string> {
	const counts = await db.prepare(
		'SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE sent = 0) AS unsent FROM contact_messages',
	).first<{ total: number; unsent: number }>();
	return [
		`Messages: ${counts?.total}`,
		`Missed, sent just now: ${justSent}`,
		`Still unsent: ${counts?.unsent}`,
	].join('\n');
}

async function isFromDiscord(request: Request, body: string, publicKey: string): Promise<boolean> {
	const signature = fromHex(request.headers.get('X-Signature-Ed25519') ?? '');
	// Checking a signature of the wrong length throws an error
	if (signature.length !== SIGNATURE_BYTES) return false;

	const timestamp = request.headers.get('X-Signature-Timestamp') ?? '';
	const key = await crypto.subtle.importKey('raw', fromHex(publicKey), 'Ed25519', false, ['verify']);
	return crypto.subtle.verify('Ed25519', key, signature, new TextEncoder().encode(timestamp + body));
}

function fromHex(hex: string) {
	return Uint8Array.from(hex.match(/../g) ?? [], (byte) => parseInt(byte, 16));
}
