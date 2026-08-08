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
		/** Colour for the value only - the label never carries a signal. */
		valueClass?: string;
	}

	let { label, value, valueClass = '' }: Props = $props();
</script>

<div class="flex min-w-0 flex-col">
	<span class="truncate text-[0.7rem] text-muted-foreground">{label}</span>
	<span class="tabular-nums {valueClass}">{value}</span>
</div>
