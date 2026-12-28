<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Coins from '@lucide/svelte/icons/coins';
	import { m } from '$lib/paraglide/messages';
	import { priceState } from '$lib/prices.svelte';
	import { CURRENCIES, PRICE_SOURCES, PRICE_SOURCE_LABELS, type PriceSource } from '$shared/prices';
	import Button from './Button.svelte';
	import Popover from './Popover.svelte';
	import Segmented from './Segmented.svelte';

	/**
	 * Where prices come from and in what money, chosen once for the whole site.
	 *
	 * In the menu it is an icon with the currency; beside a price it is `inline` and names
	 * the market, because that is where somebody wonders whose price it is.
	 */
	interface Props {
		inline?: boolean;
	}

	let { inline = false }: Props = $props();

	const markets = PRICE_SOURCES.map((id) => ({ id, label: PRICE_SOURCE_LABELS[id] }));

	const note = $derived(
		priceState.source === 'cardmarket' ? m.prices_note_cardmarket() : m.prices_note_tcgplayer()
	);
</script>

<Popover title={m.prices_title()} placement={inline ? 'bottom-start' : 'top-start'}>
	{#snippet trigger({ open, toggle })}
		{#if inline}
			<button
				type="button"
				class="inline-flex min-h-8 items-center gap-1 text-xs text-muted-foreground underline decoration-dotted underline-offset-4 hover:text-foreground"
				aria-expanded={open}
				title={m.prices_title()}
				onclick={toggle}
			>
				{PRICE_SOURCE_LABELS[priceState.source]} · {priceState.currency}
				<ChevronDown class="size-3 shrink-0" aria-hidden="true" />
			</button>
		{:else}
			<Button
				variant="ghost"
				size="icon"
				class="w-auto gap-1 px-2"
				aria-expanded={open}
				aria-label="{m.prices_title()}: {priceState.currency}"
				title={m.prices_title()}
				onclick={toggle}
			>
				<Coins class="size-4" aria-hidden="true" />
				<span class="text-xs font-semibold">{priceState.currency}</span>
			</Button>
		{/if}
	{/snippet}
	<div class="flex flex-col gap-4 p-1 text-sm">
		<div class="flex flex-col gap-1.5">
			<span class="font-medium">{m.prices_market()}</span>
			<Segmented
				label={m.prices_market()}
				segments={markets}
				value={priceState.source}
				class="w-full *:flex-1"
				onchange={(source) => priceState.choose({ source: source as PriceSource })}
			/>
			<span class="text-xs text-muted-foreground">{note}</span>
		</div>
		<div class="flex flex-col gap-1.5" role="group" aria-label={m.prices_currency()}>
			<span class="font-medium">{m.prices_currency()}</span>
			<div class="grid grid-cols-4 gap-1">
				{#each CURRENCIES as currency (currency)}
					<button
						type="button"
						aria-pressed={currency === priceState.currency}
						class="h-10 rounded-md border text-sm transition-colors sm:h-8 {currency ===
						priceState.currency
							? 'border-primary bg-primary/10 font-medium'
							: 'border-border text-muted-foreground hover:bg-muted'}"
						onclick={() => priceState.choose({ currency })}
					>
						{currency}
					</button>
				{/each}
			</div>
			<span class="text-xs text-muted-foreground">{m.prices_note_rate()}</span>
		</div>
	</div>
</Popover>
