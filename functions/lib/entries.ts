export const STATUS = {
	pending: 'pending',
	approved: 'approved',
	rejected: 'rejected',
} as const;
export type Status = (typeof STATUS)[keyof typeof STATUS];

export interface Spam {
	name: string;
	message: string;
	topic: string;
}

export interface Entry {
	id: number;
	name: string;
	message: string;
}
