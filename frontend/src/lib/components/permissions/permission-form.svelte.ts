import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { permissionsService } from '$lib/services/permissions.service';
import { toastState } from '$lib/toast.svelte';
import { m } from '$lib/paraglide/messages';

type Field = 'name' | 'slug';
type ValidationData = Partial<Record<Field, { error: boolean; message: string }>>;

const SLUG_PATTERN = /^[a-z0-9]+(\.[a-z0-9]+)*$/;

/**
 * Form state for creating/editing a permission - same shape as role-form.svelte.ts.
 * Pass an id to edit that permission, omit it to create a new one.
 */
export function createPermissionForm(initial: { id?: number; name?: string; slug?: string } = {}) {
	let name = $state(initial.name ?? '');
	let slug = $state(initial.slug ?? '');
	let touched = $state<Record<Field, boolean>>({ name: false, slug: false });
	let submitting = $state(false);
	let formError = $state<string | null>(null);

	const validationData = $derived.by<ValidationData>(() => {
		const data: ValidationData = {};
		if (name.trim().length === 0) {
			data.name = { error: true, message: m.permissions_name_required() };
		}
		if (!SLUG_PATTERN.test(slug)) {
			data.slug = { error: true, message: m.permissions_slug_invalid() };
		}
		return data;
	});

	const isValid = $derived(Object.keys(validationData).length === 0);

	function touch(field: Field) {
		touched[field] = true;
	}

	function fieldError(field: Field) {
		return touched[field] ? validationData[field]?.message : undefined;
	}

	async function submit() {
		touched = { name: true, slug: true };
		formError = null;
		if (!isValid) return;

		submitting = true;
		const [, error] = initial.id
			? await permissionsService.update(initial.id, { name, slug })
			: await permissionsService.create({ name, slug });
		submitting = false;

		if (error) {
			const response = error.response as { errors?: { message: string }[] } | undefined;
			formError = response?.errors?.[0]?.message ?? m.common_error_generic();
			return;
		}

		toastState.success(initial.id ? m.toast_permission_updated() : m.toast_permission_created());
		await goto(resolve('/permissions'));
	}

	return {
		get name() {
			return name;
		},
		set name(value: string) {
			name = value;
		},
		get slug() {
			return slug;
		},
		set slug(value: string) {
			slug = value;
		},
		get isValid() {
			return isValid;
		},
		get submitting() {
			return submitting;
		},
		get formError() {
			return formError;
		},
		get isEditing() {
			return initial.id !== undefined;
		},
		nameError: () => fieldError('name'),
		slugError: () => fieldError('slug'),
		touch,
		submit
	};
}
