import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import sharp from 'sharp';
import { SOCIAL_HEIGHT, SOCIAL_WIDTH, STORY_HEIGHT, type SocialSlide } from '$shared/social';
import { barsPage, stripsPage } from './covers';
import { journeyPage } from './journeys';
import { listPage } from './lists';
import { ladderPage, numberPage, numberStory, sidesPage, tallyPage } from './numbers';
import { closingPage, spotlightPage, versusPage, winnerPage } from './posters';
import { cardStory, championStory, duelStory, factStory, weekendStory } from './stories';
import { agendaPage, cardsPage, choicesPage, rowsPage } from './tables';
import { loadFonts, type Drawing, type Site } from './drawing';

/**
 * One picture of an Instagram post, or one story. Drawn like the link previews are (see `og.ts`), and as
 * a JPEG because Instagram takes nothing else.
 */
export async function renderSlide(slide: SocialSlide, site: Site): Promise<Buffer> {
	const height = slide.kind.startsWith('story-') ? STORY_HEIGHT : SOCIAL_HEIGHT;
	return jpegOf(await pageOf(slide, site), SOCIAL_WIDTH, height);
}

export async function jpegOf(drawing: Drawing, width: number, height: number): Promise<Buffer> {
	const svg = await satori(drawing as never, { width, height, fonts: await loadFonts() });
	const drawn = new Resvg(svg).render();
	return sharp(drawn.pixels, { raw: { width: drawn.width, height: drawn.height, channels: 4 } })
		.flatten()
		.jpeg({ quality: 92, chromaSubsampling: '4:4:4' })
		.toBuffer();
}

function pageOf(slide: SocialSlide, site: Site): Promise<Drawing> | Drawing {
	if (slide.kind === 'bars') return barsPage(slide, site);
	if (slide.kind === 'strips') return stripsPage(slide, site);
	if (slide.kind === 'winner') return winnerPage(slide, site);
	if (slide.kind === 'rows') return rowsPage(slide, site);
	if (slide.kind === 'cards') return cardsPage(slide, site);
	if (slide.kind === 'list') return listPage(slide, site);
	if (slide.kind === 'choices') return choicesPage(slide, site);
	if (slide.kind === 'journey') return journeyPage(slide, site);
	if (slide.kind === 'ladder') return ladderPage(slide, site);
	if (slide.kind === 'number') return numberPage(slide, site);
	if (slide.kind === 'tally') return tallyPage(slide, site);
	if (slide.kind === 'sides') return sidesPage(slide, site);
	if (slide.kind === 'agenda') return agendaPage(slide, site);
	if (slide.kind === 'versus') return versusPage(slide, site);
	if (slide.kind === 'spotlight') return spotlightPage(slide, site);
	if (slide.kind === 'story-weekend') return weekendStory(slide, site);
	if (slide.kind === 'story-champion') return championStory(slide, site);
	if (slide.kind === 'story-duel') return duelStory(slide, site);
	if (slide.kind === 'story-card') return cardStory(slide, site);
	if (slide.kind === 'story-fact') return factStory(slide, site);
	if (slide.kind === 'story-number') return numberStory(slide, site);
	return closingPage(slide, site);
}
