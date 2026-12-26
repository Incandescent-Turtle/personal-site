// Button ID format:
//   siteEnv:action:from:to:entryId
//   live:ask:pending:approved:12
//
//   siteEnv   site the entry is on, from SITE_ENV
//   action    what the click does, from ACTIONS
//   from, to  the entry's status now, and the one to change it to, from STATUS
//   entryId   the entry's ID in the database

import { STATUS, type Status } from './entries';

// Numbers from Discord's API
const ACTION_ROW = 1;
const BUTTON = 2;
const GREY = 2;
const GREEN = 3;
const RED = 4;

const APPROVE = { label: 'Approve', style: GREEN, to: STATUS.approved };

const BUTTONS: Record<Status, { label: string; style: number; to: Status }[]> = {
	pending: [APPROVE, { label: 'Reject', style: RED, to: STATUS.rejected }],
	approved: [{ label: 'Remove', style: RED, to: STATUS.rejected }],
	rejected: [APPROVE],
};

// What clicking a button does at the different stages
export const ACTIONS = {
	ask: 'ask', // Show Confirm and Cancel
	confirm: 'confirm', // Move the entry
	cancel: 'cancel', // Go back to the original buttons
} as const;
type Action = (typeof ACTIONS)[keyof typeof ACTIONS];

function buttonId(siteEnv: string, action: Action, from: Status, to: Status, id: number): string {
	return `${siteEnv}:${action}:${from}:${to}:${id}`;
}

export function parseButtonId(customId: string) {
	const [siteEnv, action, from, to, id] = customId.split(':') as [string, Action, Status, Status, string];
	return { siteEnv, action, from, to, id: Number(id) };
}

export function entryButtons(siteEnv: string, status: Status, id: number) {
	// Builds buttons depending on the status
	return buttonRow(
		BUTTONS[status].map(({ label, style, to }) => ({
			label,
			style,
			custom_id: buttonId(siteEnv, ACTIONS.ask, status, to, id),
		})),
	);
}

export function confirmButtons(siteEnv: string, from: Status, to: Status, id: number) {
	const { label, style } = BUTTONS[from].find((button) => button.to === to)!;
	return buttonRow([
		{ label: `Confirm ${label.toLowerCase()}`, style, custom_id: buttonId(siteEnv, ACTIONS.confirm, from, to, id) },
		{ label: 'Cancel', style: GREY, custom_id: buttonId(siteEnv, ACTIONS.cancel, from, to, id) },
	]);
}

function buttonRow(buttons: { label: string; style: number; custom_id: string }[]) {
	return [{ type: ACTION_ROW, components: buttons.map((button) => ({ type: BUTTON, ...button })) }];
}
