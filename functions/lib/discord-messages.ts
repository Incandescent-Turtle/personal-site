import { categories, channels } from '../../discord.json';
import type { ContactMessage, SavedContactMessage } from './contact';
import { entryButtons } from './discord-buttons';
import type { Entry, Spam, Status } from './entries';

export interface DiscordEnv {
	DISCORD_BOT_TOKEN: string;
	DISCORD_SERVER_ID: string;
	// Either dev or prod env
	SITE_ENV: keyof typeof categories;
	// Set by `npm run dev:backend`, which has no bot
	SKIP_DISCORD?: string;
}

// Numbers from Discord's API
const CATEGORY = 4;
const NO_LINK_PREVIEWS = 4;
export const ONLY_VISIBLE_TO_ME = 64;

export const REQUEST_TIMEOUT_MS = 5000;
const MAX_SPAM_LINE = 300;
const MAX_CONTENT = 2000;

// Posts an entry in the channel for its status
export async function postEntry(env: DiscordEnv, entry: Entry, status: Status): Promise<void> {
	const content = `**${escapeMarkdown(entry.name)}**: ${escapeMarkdown(entry.message)}`;
	await postMessage(env, channels[status], {
		content,
		components: entryButtons(env.SITE_ENV, status, entry.id),
		flags: NO_LINK_PREVIEWS,
	});
}

export async function postSpam(env: DiscordEnv, { name, message, topic }: Spam): Promise<void> {
	await postSpamLines(env, [`Name: ${name}`, `Message: ${message}`, `Honeypot field: ${topic}`]);
}

export async function postContactSpam(env: DiscordEnv, contact: ContactMessage, honeypot: string): Promise<void> {
	const { name, email, message } = contact;
	await postSpamLines(env, [
		'Contact form',
		`Name: ${name}`,
		`Email: ${email}`,
		`Message: ${message}`,
		`Honeypot field: ${honeypot}`,
	]);
}

async function postSpamLines(env: DiscordEnv, lines: string[]): Promise<void> {
	const content = lines.map((line) => escapeMarkdown(line.slice(0, MAX_SPAM_LINE))).join('\n');
	await postMessage(env, channels.spam, { content: content.slice(0, MAX_CONTENT), flags: NO_LINK_PREVIEWS });
}

export async function postContactMessage(env: DiscordEnv, contact: SavedContactMessage): Promise<void> {
	const { name, email, message, topic, affiliation, createdAt } = contact;
	const fields = [
		{ name: 'From', value: name },
		{ name: 'Email', value: email },
		{ name: 'Company / affiliation', value: affiliation },
	];
	await postMessage(env, channels.contact, {
		embeds: [{
			title: escapeMarkdown(topic || 'No topic'),
			description: escapeMarkdown(message),
			fields: fields.filter(({ value }) => value).map((field) => ({ ...field, value: escapeMarkdown(field.value) })),
			timestamp: new Date(createdAt * 1000).toISOString(),
		}],
	});
}

async function postMessage(env: DiscordEnv, channelName: string, message: object) {
	if (env.SKIP_DISCORD) {
		console.log(`Not sent to Discord (${channelName}):`, JSON.stringify(message));
		return;
	}
	const channelId = await findChannel(env, channelName);
	await sendDiscordRequest(env, 'POST', `/channels/${channelId}/messages`, {
		...message,
		allowed_mentions: { parse: [] },
	});
}

async function findChannel(env: DiscordEnv, channelName: string): Promise<string> {
	const categoryName = categories[env.SITE_ENV];
	if (!categoryName) throw new Error(`SITE_ENV must be one of: ${Object.keys(categories).join(', ')}`);

	// Discord lists categories as channels too, and "parent_id" is the category a channel is in
	const response = await sendDiscordRequest(env, 'GET', `/guilds/${env.DISCORD_SERVER_ID}/channels`);
	const all: { id: string; name: string; type: number; parent_id: string | null }[] = await response.json();
	const category = all.find(({ name, type }) => type === CATEGORY && name === categoryName);
	const channel = category && all.find(({ name, parent_id }) => parent_id === category.id && name === channelName);
	if (!channel) throw new Error(`No Discord channel named ${channelName} in ${categoryName}`);
	return channel.id;
}

export async function deleteMessage(env: DiscordEnv, channelId: string, messageId: string): Promise<void> {
	await sendDiscordRequest(env, 'DELETE', `/channels/${channelId}/messages/${messageId}`);
}

// Sends an ephemeral reply: shown in the channel, but only to whomever clicked the button or used the command (I'm not sure if that was the proper use of whomever or not but we ball). editing this comment now i can say this was not the right use of whomever. but we ball x2.
export async function sendPrivateReply(
	env: DiscordEnv,
	interaction: { application_id: string; token: string },
	content: string,
): Promise<void> {
	await sendDiscordRequest(env, 'POST', `/webhooks/${interaction.application_id}/${interaction.token}`, {
		content,
		flags: ONLY_VISIBLE_TO_ME,
	});
}

// Sends a request to Discord's API as the bot. Throws an error if it fails
async function sendDiscordRequest(env: DiscordEnv, method: string, path: string, body?: object) {
	if (!env.DISCORD_BOT_TOKEN) throw new Error('DISCORD_BOT_TOKEN is not set');
	const response = await fetch(`https://discord.com/api/v10${path}`, {
		method,
		headers: {
			Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
			'Content-Type': 'application/json',
			// Discord can block bots that don't send this, in this format
			'User-Agent': 'DiscordBot (https://rorymax.ca, 1.0)',
		},
		body: body && JSON.stringify(body),
		signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
	});
	if (!response.ok) throw new Error(`Discord returned ${response.status} for ${method} ${path}`);
	return response;
}

function escapeMarkdown(text: string): string {
	return text.replace(/[\\*_~`|[\]<>]/g, '\\$&');
}
