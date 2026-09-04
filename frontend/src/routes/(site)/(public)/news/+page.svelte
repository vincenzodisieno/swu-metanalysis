<script lang="ts">
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import { encodeListQuery } from '$shared/list_query';
	import { formatDate } from '$lib/utils';
	import { untrack } from 'svelte';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';

	type Article = Registry['articles.articles.index']['types']['response']['data'][number];

	let { data }: PageProps = $props();

	/* Seeded from the server; see the meta page for why the read is untracked. */
	const server = untrack(() => data);

	let articles = $state<Article[]>(server.articles ?? []);
	let loading = $state(server.articles === null);
	let loadError = $state(false);
	/** True once the reader's own language came back with nothing to show. */
	let fellBack = $state(server.fellBack);

	/**
	 * The language the server answered for. The effect below re-runs when the
	 * reader changes it with the toggle, which is the one thing that can happen
	 * without a navigation - and the only reason this page still fetches at all.
	 */
	let servedLocale: string | null = server.articles === null ? null : server.locale;

	const PER_PAGE = 30;

	/** Held out of the markup so the anchor fits one line, which is the only
	 *  place a per-line eslint exemption can be attached to its href. */
	const ITEM_CLASS =
		'flex items-start justify-between gap-3 rounded-lg border border-border bg-card p-4 hover:border-primary/50 active:bg-accent/50';

	function query(locale: string): string {
		return encodeListQuery({
			filters: [{ field: 'locale', operator: 'eq', value: locale }],
			sort: []
		});
	}

	async function fetchLocale(locale: string): Promise<Article[] | null> {
		const [result, error] = await api
			.request('articles.articles.index', { query: { perPage: PER_PAGE, q: query(locale) } })
			.safe();
		return error ? null : result.data;
	}

	/**
	 * The reader's language, then English.
	 *
	 * The publisher translates most pieces but not all of them, and not at the
	 * same time - a preview goes up in English first and in Italian a day or two
	 * later. An Italian reader on the day of a release would otherwise be told
	 * there is no news, on the one day there certainly is.
	 */
	$effect(() => {
		const locale = getLocale();
		if (locale === servedLocale) {
			servedLocale = null;
			return;
		}
		servedLocale = null;
		loading = true;
		loadError = false;
		fellBack = false;

		fetchLocale(locale).then(async (rows) => {
			if (rows === null) {
				loading = false;
				loadError = true;
				return;
			}
			if (rows.length === 0 && locale !== 'en') {
				const english = await fetchLocale('en');
				articles = english ?? [];
				fellBack = english !== null && english.length > 0;
				loading = false;
				return;
			}
			articles = rows;
			loading = false;
		});
	});
</script>

<div class="flex flex-col gap-6">
	<PageTitle title={m.news_title()} subtitle={m.news_subtitle()} />

	{#if loading}
		<ul class="flex flex-col gap-3">
			{#each { length: 6 }, row (row)}
				<li>
					<Card>
						<div class="flex flex-col gap-2">
							<Skeleton class="h-4 w-3/5" />
							<Skeleton class="h-3 w-1/4" />
						</div>
					</Card>
				</li>
			{/each}
		</ul>
	{:else if loadError}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else if articles.length === 0}
		<Card><p class="text-sm text-muted-foreground">{m.news_empty()}</p></Card>
	{:else}
		{#if fellBack}
			<p class="text-sm text-muted-foreground">{m.news_fallback()}</p>
		{/if}

		<ul class="flex flex-col gap-3">
			{#each articles as article (article.id)}
				<li>
					<!-- Off to the publisher's own page rather than a copy of the article
						 here: what is mirrored is the index, not the writing, and a reader
						 sent to a stale copy of someone else's page is worse served than
						 one sent to the page itself. -->
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the publisher's own address, stored with the article; there is no app route to resolve -->
					<a href={article.url} target="_blank" rel="noreferrer noopener" class={ITEM_CLASS}>
						<div class="flex min-w-0 flex-col gap-1">
							<span class="text-xs text-muted-foreground tabular-nums">
								{formatDate(article.publishedAt)}
							</span>
							<span class="font-medium">{article.title}</span>
							{#if article.description}
								<span class="text-sm text-muted-foreground">{article.description}</span>
							{/if}
						</div>
						<ExternalLink class="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</div>
