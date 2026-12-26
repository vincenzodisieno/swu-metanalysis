import Bug from '@lucide/svelte/icons/bug';
import Lightbulb from '@lucide/svelte/icons/lightbulb';
import { m } from '$lib/paraglide/messages';
import type { Component } from 'svelte';
import type { BadgeVariant } from '$lib/components/common/Badge.svelte';
import type { FeedbackKind, FeedbackState } from '$shared/feedback';

/** How a report is named and drawn, the same on the form, the public list and the inbox. */
export const KINDS: Record<FeedbackKind, { label: () => string; icon: Component }> = {
	bug: { label: m.feedback_kind_bug, icon: Bug },
	idea: { label: m.feedback_kind_idea, icon: Lightbulb }
};

export const STATES: Record<FeedbackState, { label: () => string; badge: BadgeVariant }> = {
	new: { label: m.feedback_state_new, badge: 'outline' },
	planned: { label: m.feedback_state_planned, badge: 'warning' },
	done: { label: m.feedback_state_done, badge: 'success' },
	declined: { label: m.feedback_state_declined, badge: 'secondary' }
};
