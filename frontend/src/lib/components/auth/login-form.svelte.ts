import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { authService } from '$lib/services/auth.service';
import { authState } from '$lib/auth.svelte';
import { m } from '$lib/paraglide/messages';

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

type Field = 'email' | 'password';
type ValidationData = Partial<Record<Field, { error: boolean; message: string }>>;

/**
 * Form state for the login screen: fields, per-field validation (only
 * shown once a field has been touched), and submit(). One instance per
 * <form> - call createLoginForm() from the component, don't share it.
 */
export function createLoginForm() {
	let email = $state('');
	let password = $state('');
	let touched = $state<Record<Field, boolean>>({ email: false, password: false });
	let submitting = $state(false);
	let formError = $state<string | null>(null);

	const validationData = $derived.by<ValidationData>(() => {
		const data: ValidationData = {};
		if (!EMAIL_PATTERN.test(email)) {
			data.email = { error: true, message: m.auth_email_invalid() };
		}
		if (password.length < 1) {
			data.password = { error: true, message: m.auth_password_required() };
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
		touched = { email: true, password: true };
		formError = null;
		if (!isValid) return;

		submitting = true;
		const [result, error] = await authService.login({ email, password });
		submitting = false;

		if (error) {
			const response = error.response as { errors?: { message: string }[] } | undefined;
			formError = response?.errors?.[0]?.message ?? m.common_error_generic();
			return;
		}

		authState.setSession(result.data.token, {
			...result.data.user,
			permissions: result.data.permissions
		});
		await goto(resolve('/dashboard'));
	}

	return {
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
		get isValid() {
			return isValid;
		},
		get submitting() {
			return submitting;
		},
		get formError() {
			return formError;
		},
		emailError: () => fieldError('email'),
		passwordError: () => fieldError('password'),
		touch,
		submit
	};
}
