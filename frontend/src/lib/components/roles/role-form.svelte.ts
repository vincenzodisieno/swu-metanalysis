import { goto } from '$app/navigation';
import { resolve } from '$lib/paths';
import { api } from '$lib/services/client';
import { toastState } from '$lib/toast.svelte';
import { m } from '$lib/paraglide/messages';

type Field = 'name' | 'slug';
type ValidationData = Partial<Record<Field, { error: boolean; message: string }>>;
type Option = { id: number; name: string };

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Form state for creating/editing a role - same shape as login-form.svelte.ts.
 * Pass an id to edit that role, omit it to create a new one. `permissions`
 * seeds the assigned-permissions autocomplete when editing.
 */
export function createRoleForm(
	initial: { id?: number; name?: string; slug?: string; permissions?: Option[] } = {}
) {
	let name = $state(initial.name ?? '');
	let slug = $state(initial.slug ?? '');
	let permissions = $state<Option[]>(initial.permissions ?? []);
	let touched = $state<Record<Field, boolean>>({ name: false, slug: false });
	let submitting = $state(false);
	let formError = $state<string | null>(null);

	const validationData = $derived.by<ValidationData>(() => {
		const data: ValidationData = {};
		if (name.trim().length === 0) {
			data.name = { error: true, message: m.roles_name_required() };
		}
		if (!SLUG_PATTERN.test(slug)) {
			data.slug = { error: true, message: m.roles_slug_invalid() };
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
		const permissionIds = permissions.map((permission) => permission.id);
		const [, error] = initial.id
			? await api
					.request('roles.roles.update', {
						params: { id: initial.id },
						body: { name, slug, permissionIds }
					})
					.safe()
			: await api.request('roles.roles.store', { body: { name, slug, permissionIds } }).safe();
		submitting = false;

		if (error) {
			const response = error.response as { errors?: { message: string }[] } | undefined;
			formError = response?.errors?.[0]?.message ?? m.common_error_generic();
			return;
		}

		toastState.success(initial.id ? m.toast_role_updated() : m.toast_role_created());
		await goto(resolve('/roles'));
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
		get permissions() {
			return permissions;
		},
		set permissions(value: Option[]) {
			permissions = value;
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
