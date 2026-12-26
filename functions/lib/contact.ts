// Longest each field can be. Also used by the form on /contact
export const MAX_LENGTH = {
	name: 100,
	email: 254,
	topic: 100,
	affiliation: 100,
	message: 2000,
} satisfies Record<keyof ContactMessage, number>;

export interface ContactMessage {
	name: string;
	email: string;
	message: string;
	// Empty if they weren't filled in
	topic: string;
	affiliation: string;
}

export interface SavedContactMessage extends ContactMessage {
	// Unix seconds
	createdAt: number;
}
