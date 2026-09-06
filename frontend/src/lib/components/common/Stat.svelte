<script lang="ts">
	/**
	 * One number with the word for what it is, for the card layouts that stand
	 * in for a table on a phone.
	 *
	 * A table says what a column means once, at the top; a list of cards has no
	 * such row, and dropping the headings left four bare percentages per deck
	 * that nothing distinguished. The label is part of the number here.
	 */
	interface Props {
		label: string;
		value: string;
		/**
		 * What the number was computed from - entries, matches, games.
		 *
		 * On the same line as the value rather than in a tooltip, because a
		 * percentage without its denominator is the thing this site exists not to
		 * show: 60% of five games and 60% of five hundred are the same digits and
		 * two different facts.
		 */
		sample?: string;
		/** Colour for the value only - the label never carries a signal. */
		valueClass?: string;
	}

	let { label, value, sample = '', valueClass = '' }: Props = $props();
</script>

<div class="flex min-w-0 flex-col">
	<span class="truncate text-xs text-muted-foreground">{label}</span>
	<span class="tabular-nums {valueClass}">{value}</span>
	{#if sample}
		<span class="truncate text-xs text-muted-foreground tabular-nums">{sample}</span>
	{/if}
</div>
