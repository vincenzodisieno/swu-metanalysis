<script lang="ts">
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import Layers from '@lucide/svelte/icons/layers';
	import Mail from '@lucide/svelte/icons/mail';
	import Star from '@lucide/svelte/icons/star';
	import { m } from '$lib/paraglide/messages';

	/** What an account is for, said before asking for one: everything else is open anyway. */
	const benefits = [
		{ icon: Star, text: m.signup_benefit_follow() },
		{ icon: Mail, text: m.signup_benefit_mail() },
		{ icon: ClipboardList, text: m.signup_benefit_lists() },
		{ icon: Layers, text: m.signup_benefit_collection() }
	];
</script>

<div class="flex flex-col gap-3 text-sm">
	<p class="font-medium">{m.signup_benefits_title()}</p>
	<ul class="flex flex-col gap-2.5 text-muted-foreground">
		{#each benefits as { icon: Icon, text } (text)}
			<li class="flex items-start gap-2.5">
				<Icon class="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
				<span>{text}</span>
			</li>
		{/each}
	</ul>
	<p class="text-muted-foreground">{m.signup_benefits_free()}</p>
</div>
