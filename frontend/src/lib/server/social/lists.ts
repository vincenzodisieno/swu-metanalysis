import { compareCards, inGroups } from '$shared/deck_groups';
import {
	DECK_GROUP_NAMES,
	SOCIAL_HEIGHT,
	SOCIAL_WIDTH,
	type Decklist,
	type ListedCard,
	type ListSlide
} from '$shared/social';
import {
	aspectColours,
	box,
	column,
	CONTENT_WIDTH,
	corners,
	DARK,
	display,
	fitted,
	line,
	MARGIN,
	page,
	picture,
	placed,
	plain,
	signature,
	type Drawing
} from './drawing';
import { cardStrip, leaderPicture } from './pictures';

/** A whole decklist on one picture, to be saved and copied from at the table. */
export async function listPage(slide: ListSlide, siteName: string): Promise<Drawing> {
	const { ground, ink } = aspectColours(slide.deck.aspect);
	const headArt = SOCIAL_WIDTH - LIST_NAME + LIST_SLANT;
	const nameWidth = LIST_NAME - LIST_SLANT - MARGIN;
	const feat = slide.record ? `${slide.feat} (${slide.record})` : slide.feat;

	return page(
		DARK.ground,
		DARK.ink,
		placed(
			LIST_NAME - LIST_SLANT,
			0,
			{},
			picture(await leaderPicture(slide.deck, headArt, LIST_HEAD), headArt, LIST_HEAD)
		),
		placed(
			0,
			0,
			{
				width: LIST_NAME,
				height: LIST_HEAD,
				paddingLeft: MARGIN,
				flexDirection: 'column',
				justifyContent: 'center',
				gap: 6,
				backgroundColor: ground,
				color: ink,
				clipPath: corners(
					[0, 0],
					[LIST_NAME, 0],
					[LIST_NAME - LIST_SLANT, LIST_HEAD],
					[0, LIST_HEAD]
				)
			},
			display(fitted(slide.player, nameWidth, 84, 40), slide.player),
			plain(28, feat, { width: nameWidth - 10 }),
			line(28, nameWidth - 10, namesOf(slide), { fontWeight: 700 })
		),
		placed(MARGIN, LIST_TOP, {}, await decklist(slide, SOCIAL_HEIGHT - LIST_TOP - LIST_BOTTOM)),
		signature(siteName, DARK.ink, DARK.ground)
	);
}

/** "Wicket, Imperial Command Complex": the leader, and the very base in the box. */
export const namesOf = ({ deck, baseCard }: Decklist) =>
	`${(deck.leader ?? '').split(',')[0]}, ${baseCard ?? deck.base}`;

/**
 * The cards in the order the site lists them - ground units, space units, events and
 * upgrades, each from the cheapest up - in two columns read one after the other.
 */
export async function decklist({ main, side }: Decklist, room: number): Promise<Drawing> {
	const mainColumns = inTwoColumns(sectionsOf(main));
	const sideCards = [...side].sort(compareCards);
	const sideColumns = [
		sideCards.slice(0, Math.ceil(sideCards.length / 2)),
		sideCards.slice(Math.ceil(sideCards.length / 2))
	];

	const tallestMain = Math.max(...mainColumns.map(rowsIn));
	const sideRows = side.length > 0 ? sideColumns[0].length + HEADING_ROWS : 0;
	const height = Math.min(TALLEST_ENTRY, room / (tallestMain + sideRows) - ENTRY_GAP);
	const drawSection = async (section: Section) => [
		headingOf(section, height),
		...(await Promise.all(section.cards.map((card) => entryOf(card, height))))
	];
	const drawColumn = async (sections: Section[]) =>
		column(
			{ width: COLUMN_WIDTH, gap: ENTRY_GAP },
			...(await Promise.all(sections.map(drawSection))).flat()
		);

	return column(
		{ width: CONTENT_WIDTH, gap: ENTRY_GAP },
		box(
			{ gap: COLUMN_GAP, alignItems: 'flex-start' },
			...(await Promise.all(mainColumns.map(drawColumn)))
		),
		side.length > 0 ? headingOf(sectionOf('Sideboard', side), height) : null,
		side.length > 0
			? box(
					{ gap: COLUMN_GAP, alignItems: 'flex-start' },
					...(await Promise.all(
						sideColumns.map(async (cards) =>
							column(
								{ width: COLUMN_WIDTH, gap: ENTRY_GAP },
								...(await Promise.all(cards.map((card) => entryOf(card, height))))
							)
						)
					))
				)
			: null
	);
}

/** The count is the whole section's, wherever the columns cut it. */
type Section = { title: string; copies: number | null; cards: ListedCard[] };

const sectionOf = (title: string, cards: ListedCard[]): Section => ({
	title,
	copies: cards.reduce((sum, card) => sum + card.quantity, 0),
	cards
});

const sectionsOf = (cards: ListedCard[]): Section[] =>
	inGroups(cards).map((group) => sectionOf(DECK_GROUP_NAMES[group.group], group.cards));

const rowsIn = (sections: Section[]) =>
	sections.reduce((sum, section) => sum + HEADING_ROWS + section.cards.length, 0);

/**
 * The cut that leaves the two columns closest to each other. Between two sections if it
 * can be helped: one that goes over to the second column says that it continues.
 */
function inTwoColumns(sections: Section[]): [Section[], Section[]] {
	let best: { columns: [Section[], Section[]]; height: number } | null = null;
	for (const [index, section] of sections.entries()) {
		for (let taken = 1; taken <= section.cards.length; taken += 1) {
			const isWhole = taken === section.cards.length;
			const first = { ...section, cards: section.cards.slice(0, taken) };
			const rest = {
				title: `${section.title}, continued`,
				copies: null,
				cards: section.cards.slice(taken)
			};
			const columns: [Section[], Section[]] = [
				[...sections.slice(0, index), first],
				[...(isWhole ? [] : [rest]), ...sections.slice(index + 1)]
			];
			const height = Math.max(...columns.map(rowsIn)) + (isWhole ? 0 : CUT_COST);
			if (!best || height < best.height) best = { columns, height };
		}
	}
	return best?.columns ?? [[], []];
}

function headingOf({ title, copies }: Section, height: number): Drawing {
	const size = Math.min(28, height * 0.62);
	return box(
		{ height: height * HEADING_ROWS, alignItems: 'flex-end', gap: 12, paddingBottom: 2 },
		plain(size, title, { fontWeight: 700 }),
		copies === null ? null : plain(size, String(copies), { color: DARK.muted })
	);
}

/** The cost where the card itself has it, the copies at the other end. */
async function entryOf(card: ListedCard, height: number): Promise<Drawing> {
	const stripWidth = height * 2.1;
	const nameWidth = COLUMN_WIDTH - height - stripWidth - COPIES_WIDTH - 20;
	const size = Math.min(28, height * 0.56);
	const cost = card.card?.cost;
	return box(
		{
			width: COLUMN_WIDTH,
			height,
			alignItems: 'center',
			borderRadius: 8,
			overflow: 'hidden',
			backgroundColor: DARK.raised
		},
		box(
			{ width: height, height, alignItems: 'center', justifyContent: 'center' },
			box(
				{
					width: height * 0.74,
					height: height * 0.74,
					borderRadius: height,
					alignItems: 'center',
					justifyContent: 'center',
					backgroundColor: DARK.ink,
					color: DARK.ground
				},
				display(size * 0.98, cost === null || cost === undefined ? '' : String(cost))
			)
		),
		line(fitted(card.name, nameWidth, size, size * 0.74), nameWidth, card.name, { marginLeft: 6 }),
		box(
			{ marginLeft: 14, width: stripWidth, height, overflow: 'hidden' },
			picture(await cardStrip(card), stripWidth, height, { objectFit: 'cover' })
		),
		display(size * 1.15, `×${card.quantity}`, { width: COPIES_WIDTH, justifyContent: 'center' })
	);
}

const LIST_HEAD = 250;
const LIST_NAME = 690;
const LIST_SLANT = 80;
const LIST_TOP = LIST_HEAD + 14;
const LIST_BOTTOM = 130;

const COLUMN_GAP = 20;
const COLUMN_WIDTH = (CONTENT_WIDTH - COLUMN_GAP) / 2;
const TALLEST_ENTRY = 58;
const ENTRY_GAP = 5;
const COPIES_WIDTH = 52;
/** How tall a heading is, and what cutting a section in two is worth, in rows of cards. */
const HEADING_ROWS = 1;
const CUT_COST = 1.5;
