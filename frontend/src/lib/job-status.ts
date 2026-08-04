import Check from '@lucide/svelte/icons/check';
import Clock from '@lucide/svelte/icons/clock';
import LoaderCircle from '@lucide/svelte/icons/loader-circle';
import X from '@lucide/svelte/icons/x';
import type { JobRunStatus } from '$shared/job_runs';
import type { BadgeVariant } from '$lib/components/common/Badge.svelte';

/**
 * How a job run's status is presented. Extracted because the list and the
 * detail page both render it, and once the badge carries an icon as well as a
 * color, keeping two copies in sync stops being realistic.
 *
 * Labels stay in the pages: they are Paraglide calls and have to be evaluated
 * where the locale is reactive.
 */
export const JOB_STATUS_VARIANT = {
	queued: 'secondary',
	running: 'warning',
	completed: 'success',
	failed: 'destructive'
} satisfies Record<JobRunStatus, BadgeVariant>;

export const JOB_STATUS_ICON = {
	queued: Clock,
	running: LoaderCircle,
	completed: Check,
	failed: X
} satisfies Record<JobRunStatus, typeof Check>;

/** Only the running spinner turns; the rest are static glyphs. */
export const JOB_STATUS_ICON_CLASS = {
	queued: 'size-3',
	running: 'size-3 animate-spin',
	completed: 'size-3',
	failed: 'size-3'
} satisfies Record<JobRunStatus, string>;
