import { resolve } from '$lib/paths';

/**
 * The explanations the site can point at, as anchors on one page.
 *
 * Every figure in the product is the output of a rule somebody chose, and the
 * rules are already written down - in `docs/guida-calcoli.md`, which lives in a
 * repository no reader has. Naming the sections here means a heading, a column
 * or a warning can link to its own explanation without any of them having to
 * know how the page is built, and a section that is renamed breaks the build
 * rather than the link.
 */
export const METHOD_TOPICS = [
	'sources',
	'rules',
	'win',
	'sample',
	'share',
	'relevance',
	'conversion',
	'matchups',
	'cards',
	'coverage',
	'others',
	'limits'
] as const;

export type MethodTopic = (typeof METHOD_TOPICS)[number];

export const methodHref = (topic?: MethodTopic): string =>
	topic ? `${resolve('/method')}#${topic}` : resolve('/method');
