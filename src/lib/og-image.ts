import sharp from 'sharp';
import { AUTHOR } from '../consts';
import globalCss from '../styles/global.css?raw';

const WIDTH = 1200;
const HEIGHT = 630;
const MARGIN = 100;
const TITLE_MAX_HEIGHT = 290;

// Reads the light theme value of a colour
function lightColour(name: string): string {
	const colour = globalCss.match(new RegExp(`${name}:\\s*light-dark\\((#[0-9a-f]+)`, 'i'))?.[1];
	if (!colour) throw new Error(`Could not find the light theme colour ${name} in global.css`);
	return colour;
}

const BG = lightColour('--bg');
const FG = lightColour('--fg');
const ACCENT = lightColour('--accent');

const SERIF = { name: 'Noto Serif Bold', file: 'src/assets/fonts/NotoSerif-Bold.ttf' };
const SANS_REGULAR = { name: 'Noto Sans', file: 'src/assets/fonts/NotoSans-Regular.ttf' };
const SANS = { name: 'Noto Sans Bold', file: 'src/assets/fonts/NotoSans-Bold.ttf' };

// sharp reads text as markup, so we replace markup characters with characters that render
function escapeMarkup(text: string): string {
	return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

async function drawText(text: string, font: typeof SERIF, size: number, colour: string) {
	const { data, info } = await sharp({
		text: {
			text: `<span foreground="${colour}">${escapeMarkup(text)}</span>`,
			font: `${font.name} ${size}`,
			fontfile: font.file,
			width: WIDTH - MARGIN * 2,
			dpi: 72, // makes the font size match pixels
			rgba: true,
		},
	})
		.png()
		.toBuffer({ resolveWithObject: true });
	return { input: data, height: info.height, width: info.width };
}

// Uses the biggest size that fits, so long titles still work
async function drawTitle(title: string) {
	for (const size of [84, 72, 60, 50, 42]) {
		const drawn = await drawText(title, SERIF, size, FG);
		if (drawn.height <= TITLE_MAX_HEIGHT && drawn.width <= WIDTH - MARGIN * 2) return drawn;
	}
	throw new Error(`Title is too long for a link preview image: "${title}"`);
}

const box = (width: number, height: number) => ({
	create: { width, height, channels: 3 as const, background: ACCENT },
});

type OgCard = { title: string; label?: string; subtitle?: string };

// Draws the 1200x630 link preview image for a page
export async function createOgImage({ title, label, subtitle }: OgCard): Promise<Buffer> {
	const [labelText, titleText, subtitleText, footerText] = await Promise.all([
		label ? drawText(label, SANS, 32, ACCENT) : undefined,
		drawTitle(title),
		subtitle ? drawText(subtitle, SANS_REGULAR, 32, FG) : undefined,
		// Removes name from home page card, cause it is already there
		drawText(title === AUTHOR ? 'rorymax.ca' : `${AUTHOR}  ·  rorymax.ca`, SANS, 30, ACCENT),
	]);
	const titleTop = label ? 160 : 110;
	const lineTop = titleTop + titleText.height + 36;

	return sharp({ create: { width: WIDTH, height: HEIGHT, channels: 3, background: BG } })
		.composite([
			{ input: box(WIDTH, 16), left: 0, top: 0 },
			...(labelText ? [{ input: labelText.input, left: MARGIN, top: 80 }] : []),
			{ input: titleText.input, left: MARGIN, top: titleTop },
			{ input: box(120, 4), left: MARGIN, top: lineTop },
			...(subtitleText ? [{ input: subtitleText.input, left: MARGIN, top: lineTop + 44 }] : []),
			{ input: footerText.input, left: MARGIN, top: HEIGHT - 80 - footerText.height },
		])
		.png()
		.toBuffer();
}
