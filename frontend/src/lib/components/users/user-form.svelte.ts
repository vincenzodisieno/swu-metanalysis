import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { usersService } from '$lib/services/users.service';
import { toastState } from '$lib/toast.svelte';
import { m } from '$lib/paraglide/messages';

type Field = 'fullName' | 'email' | 'password';
type ValidationData = Partial<Record<Field, { error: boolean; message: string }>>;
type Option = { id: number; name: string };

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

/**
 * Form state for creating/editing a user - same shape as role-form.svelte.ts.
 * Pass an id to edit that user (password becomes optional: leave blank to
 * keep the current one), omit it to create a new one. `roles` seeds the
 * assigned-roles autocomplete when editing.
 */
export function createUserForm(
	initial: { id?: number; fullName?: string | null; email?: string; roles?: Option[] } = {}
) {
	let fullName = $state(initial.fullName ?? '');
	let email = $state(initial.email ?? '');
	let password = $state('');
	let roles = $state<Option[]>(initial.roles ?? []);
	let touched = $state<Record<Field, boolean>>({
		fullName: false,
		email: false,
		password: false
	});
	let submitting = $state(false);
	let formError = $state<string | null>(null);

	const isEditing = initial.id !== undefined;

	const validationData = $derived.by<ValidationData>(() => {
		const data: ValidationData = {};
		if (!EMAIL_PATTERN.test(email)) {
			data.email = { error: true, message: m.users_email_invalid() };
		}
		if ((!isEditing || password.length > 0) && password.length < 8) {
			data.password = { error: true, message: m.users_password_required() };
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
		touched = { fullName: true, email: true, password: true };
		formError = null;
		if (!isValid) return;

		submitting = true;
		const roleIds = roles.map((role) => role.id);
		const [, error] = isEditing
			? await usersService.update(initial.id!, {
					fullName: fullName.trim().length > 0 ? fullName : null,
					email,
					roleIds,
					...(password.length > 0 ? { password } : {})
				})
			: await usersService.create({
					fullName: fullName.trim().length > 0 ? fullName : null,
					email,
					password,
					roleIds
				});
		submitting = false;

		if (error) {
			const response = error.response as { errors?: { message: string }[] } | undefined;
			formError = response?.errors?.[0]?.message ?? m.common_error_generic();
			return;
		}

		toastState.success(isEditing ? m.toast_user_updated() : m.toast_user_created());
		await goto(resolve('/users'));
	}

	return {
		get fullName() {
			return fullName;
		},
		set fullName(value: string) {
			fullName = value;
		},
		get email() {
			return email;
		},
		set email(value: string) {
			email = value;
		},
		get password() {
			return password;
		},
		set password(value: string) {
			password = value;
		},
		get roles() {
			return roles;
		},
		set roles(value: Option[]) {
			roles = value;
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
			return isEditing;
		},
		fullNameError: () => fieldError('fullName'),
		emailError: () => fieldError('email'),
		passwordError: () => fieldError('password'),
		touch,
		submit
	};
}
