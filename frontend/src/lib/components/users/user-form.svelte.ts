import { goto } from '$app/navigation';
import { resolve } from '$lib/paths';
import { api } from '$lib/services/client';
import { toastState } from '$lib/toast.svelte';
import { m } from '$lib/paraglide/messages';

type Field = 'fullName' | 'email' | 'password';
type ValidationData = Partial<Record<Field, { error: boolean; message: string }>>;
type Option = { id: number; name: string };

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

export function createUserForm(
	initial: {
		id?: number;
		fullName?: string | null;
		email?: string;
		role?: Option | null;
	} = {}
) {
	let fullName = $state(initial.fullName ?? '');
	let email = $state(initial.email ?? '');
	let password = $state('');
	let role = $state<Option | null>(initial.role ?? null);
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
		/*
		 * Empty is now valid on create as well as on edit: leaving it blank is the
		 * normal path, and the account goes out as an invitation the recipient
		 * sets their own password from. A short one is still rejected - that is a
		 * typo, not a choice.
		 */
		if (password.length > 0 && password.length < 8) {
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
		const roleId = role?.id ?? null;
		const [, error] = isEditing
			? await api
					.request('users.users.update', {
						params: { id: initial.id! },
						body: {
							fullName: fullName.trim().length > 0 ? fullName : null,
							email,
							roleId,
							...(password.length > 0 ? { password } : {})
						}
					})
					.safe()
			: await api
					.request('users.users.store', {
						body: {
							fullName: fullName.trim().length > 0 ? fullName : null,
							email,
							...(password.length > 0 ? { password } : {}),
							roleId
						}
					})
					.safe();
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
		get role() {
			return role;
		},
		set role(value: Option | null) {
			role = value;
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
