import { m } from '$lib/paraglide/messages';
import type { FormatChangeKind } from '$shared/format_changes';

/** What one change did to the format, in the reader's language. */
export function formatChangeLabel(kind: string): string {
	return KIND_LABELS[kind as FormatChangeKind]?.() ?? kind;
}

const KIND_LABELS: Record<FormatChangeKind, () => string> = {
	ban: m.changes_kind_ban,
	suspension: m.changes_kind_suspension,
	restore: m.changes_kind_restore,
	rotation: m.changes_kind_rotation,
	release: m.changes_kind_release
};
