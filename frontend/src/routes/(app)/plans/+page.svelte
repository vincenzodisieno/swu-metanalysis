<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Minus from '@lucide/svelte/icons/minus';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import Badge from '$lib/components/common/Badge.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';

	type Period = 'monthly' | 'annual';

	interface Feature {
		label: string;
		included: boolean;
	}

	interface Plan {
		id: string;
		name: string;
		tagline: string;
		/** Null on the plan that is not billed by period at all. */
		monthly: number | null;
		annual: number | null;
		oneTime: number | null;
		features: Feature[];
		badge?: string;
		highlight?: boolean;
	}

	/**
	 * Annual is what the page opens on, because it is the price the plans are
	 * built around - the monthly figure exists so the yearly one has something
	 * to be cheaper than.
	 */
	let period = $state<Period>('annual');

	const isAdmin = $derived(permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE));

	const plans = $derived<Plan[]>([
		{
			id: 'scout',
			name: m.plans_scout_name(),
			tagline: m.plans_scout_tagline(),
			monthly: 0,
			annual: 0,
			oneTime: null,
			features: [
				{ label: m.plans_scout_f1(), included: true },
				{ label: m.plans_scout_f2(), included: true },
				{ label: m.plans_scout_f3(), included: true },
				{ label: m.plans_scout_f4(), included: false },
				{ label: m.plans_scout_f5(), included: false }
			]
		},
		{
			id: 'pilot',
			name: m.plans_pilot_name(),
			tagline: m.plans_pilot_tagline(),
			monthly: 4.99,
			annual: 49,
			oneTime: null,
			features: [
				{ label: m.plans_pilot_f1(), included: true },
				{ label: m.plans_pilot_f2(), included: true },
				{ label: m.plans_pilot_f3(), included: true },
				{ label: m.plans_pilot_f4(), included: true },
				{ label: m.plans_pilot_f5(), included: true },
				{ label: m.plans_pilot_f6(), included: true }
			]
		},
		{
			id: 'ace',
			name: m.plans_ace_name(),
			tagline: m.plans_ace_tagline(),
			monthly: 9.99,
			annual: 99,
			oneTime: null,
			features: [
				{ label: m.plans_ace_f1(), included: true },
				{ label: m.plans_ace_f2(), included: true },
				{ label: m.plans_ace_f3(), included: true },
				{ label: m.plans_ace_f4(), included: true },
				{ label: m.plans_ace_f5(), included: true },
				{ label: m.plans_ace_f6(), included: true }
			],
			badge: m.plans_badge_popular(),
			highlight: true
		},
		{
			id: 'lifetime',
			name: m.plans_lifetime_name(),
			tagline: m.plans_lifetime_tagline(),
			monthly: null,
			annual: null,
			oneTime: 199,
			features: [
				{ label: m.plans_lifetime_f1(), included: true },
				{ label: m.plans_lifetime_f2(), included: true },
				{ label: m.plans_lifetime_f3(), included: true },
				{ label: m.plans_lifetime_f4(), included: true }
			],
			badge: m.plans_badge_lifetime()
		}
	]);

	function price(amount: number, fractions = 2) {
		return new Intl.NumberFormat(getLocale(), {
			style: 'currency',
			currency: 'EUR',
			minimumFractionDigits: fractions,
			maximumFractionDigits: fractions
		}).format(amount);
	}

	/** What the yearly price works out to a month, so the two are comparable. */
	function monthlyEquivalent(annual: number) {
		return m.plans_monthly_equivalent({ amount: price(annual / 12) });
	}

	const periods: { id: Period; label: string }[] = $derived([
		{ id: 'monthly', label: m.plans_period_monthly() },
		{ id: 'annual', label: m.plans_period_annual() }
	]);
</script>

<div class="flex flex-col gap-6">
	<PageTitle title={m.plans_title()} subtitle={m.plans_subtitle()} />

	{#if !isAdmin}
		<Card><p class="text-sm text-muted-foreground">{m.plans_restricted()}</p></Card>
	{:else}
		<Card>
			<p class="text-sm text-muted-foreground">{m.plans_preview_note()}</p>
		</Card>

		<!-- The period switch, and the reason to pick the year, next to each other:
			 a discount named away from the control it applies to is one nobody reads. -->
		<div class="flex flex-wrap items-center gap-3">
			<div
				role="radiogroup"
				aria-label={m.plans_period_monthly()}
				class="inline-flex rounded-lg border border-border p-1"
			>
				{#each periods as option (option.id)}
					<button
						type="button"
						role="radio"
						aria-checked={period === option.id}
						class="rounded-md px-3 py-1.5 text-sm font-medium {period === option.id
							? 'bg-primary text-primary-foreground'
							: 'text-muted-foreground hover:text-foreground'}"
						onclick={() => (period = option.id)}
					>
						{option.label}
					</button>
				{/each}
			</div>
			{#if period === 'annual'}
				<Badge variant="success">{m.plans_annual_saving()}</Badge>
			{/if}
		</div>

		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
			{#each plans as plan (plan.id)}
				<!-- items-stretch by default, so the cards in a row end level whatever
					 the length of their feature lists. -->
				<div
					class="flex flex-col gap-4 rounded-lg border bg-card p-4 {plan.highlight
						? 'border-primary ring-1 ring-primary'
						: 'border-border'}"
				>
					<div class="flex flex-col gap-2">
						<div class="flex flex-wrap items-center gap-2">
							<h2 class="font-semibold">{plan.name}</h2>
							{#if plan.badge}
								<Badge variant={plan.highlight ? 'primary' : 'outline'}>{plan.badge}</Badge>
							{/if}
						</div>
						<!-- A floor under the tagline so the prices line up across the row
							 rather than each starting under a paragraph of its own length. -->
						<p class="text-sm text-muted-foreground sm:min-h-15">{plan.tagline}</p>
					</div>

					<div class="flex min-h-14 flex-col gap-1">
						<span class="flex flex-wrap items-baseline gap-1">
							<span class="text-2xl font-semibold tabular-nums">
								{#if plan.oneTime !== null}
									{price(plan.oneTime, 0)}
								{:else if period === 'monthly'}
									{plan.monthly ? price(plan.monthly) : m.plans_free()}
								{:else}
									{plan.annual ? price(plan.annual, 0) : m.plans_free()}
								{/if}
							</span>
							{#if plan.oneTime !== null}
								<span class="text-sm text-muted-foreground">{m.plans_one_time()}</span>
							{:else if period === 'monthly' && plan.monthly}
								<span class="text-sm text-muted-foreground">{m.plans_per_month()}</span>
							{:else if period === 'annual' && plan.annual}
								<span class="text-sm text-muted-foreground">{m.plans_per_year()}</span>
							{/if}
						</span>
						{#if period === 'annual' && plan.annual}
							<span class="text-xs text-muted-foreground">{monthlyEquivalent(plan.annual)}</span>
						{/if}
					</div>

					<ul class="flex flex-1 flex-col gap-2 text-sm">
						{#each plan.features as feature (feature.label)}
							<li class="flex items-start gap-2">
								{#if feature.included}
									<Check class="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
									<span class="sr-only">{m.plans_included()}</span>
								{:else}
									<Minus class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
									<span class="sr-only">{m.plans_excluded()}</span>
								{/if}
								<span class={feature.included ? undefined : 'text-muted-foreground line-through'}>
									{feature.label}
								</span>
							</li>
						{/each}
					</ul>

					<!-- Nothing to submit to: there is no checkout behind this page yet. -->
					<Button variant={plan.highlight ? 'primary' : 'outline'} fullWidth disabled>
						{m.plans_cta()}
					</Button>
				</div>
			{/each}
		</div>
	{/if}
</div>
