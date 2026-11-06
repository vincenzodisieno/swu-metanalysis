import { goto } from '$app/navigation';
import { resolve } from '$lib/paths';
import { api } from '$lib/services/client';
import { authState } from '$lib/auth.svelte';
import { m } from '$lib/paraglide/messages';

/** Mirrors the backend validator; a form that accepts more only fails later. */
const MIN_LENGTH = 8;
const MAX_LENGTH = 32;

type Field = 'password' | 'passwordConfirmation';

export function createSetPasswordForm(token: string) {
	let password = $state('');
	let passwordConfirmation = $state('');
	let touched = $state<Record<Field, boolean>>({ password: false, passwordConfirmation: false });
	let submitting = $state(false);
	let formError = $state<string | null>(null);

	/**
	 * The link is checked before the form is drawn.
	 *
	 * A spent or expired link otherwise only announces itself after the user has
	 * chosen a password and pressed save, which reads as "my password was
	 * rejected" rather than "this link is old".
	 */
	let checking = $state(true);
	let valid = $state(false);
	let email = $state<string | null>(null);

	async function check() {
		checking = true;
		const [result, error] = await api
			.request('auth.auth.check_reset_token', { params: { token } })
			.safe();
		checking = false;
		if (error) {
			valid = false;
			return;
		}
		valid = result.data.valid;
		email = result.data.email;
	}

	const errors = $derived.by<Partial<Record<Field, string>>>(() => {
		const data: Partial<Record<Field, string>> = {};
		if (password.length < MIN_LENGTH || password.length > MAX_LENGTH) {
			data.password = m.auth_password_length({ min: MIN_LENGTH, max: MAX_LENGTH });
		}
		if (passwordConfirmation !== password) {
			data.passwordConfirmation = m.auth_password_mismatch();
		}
		return data;
	});

	const isValid = $derived(Object.keys(errors).length === 0);

	async function submit() {
		touched = { password: true, passwordConfirmation: true };
		formError = null;
		if (!isValid) return;

		submitting = true;
		const [result, error] = await api
			.request('auth.auth.reset_password', {
				body: { token, password, passwordConfirmation }
			})
			.safe();
		submitting = false;

		if (error) {
			const response = error.response as { errors?: { message: string }[] } | undefined;
			formError = response?.errors?.[0]?.message ?? m.auth_link_invalid();
			return;
		}

		// The reset already issued a session cookie, so there is nothing left to
		// prove at a login form.
		await authState.setSession({ ...result.data.user, permissions: result.data.permissions });
		await goto(resolve('/meta'));
	}

	return {
		get password() {
			return password;
		},
		set password(value: string) {
			password = value;
		},
		get passwordConfirmation() {
			return passwordConfirmation;
		},
		set passwordConfirmation(value: string) {
			passwordConfirmation = value;
		},
		get checking() {
			return checking;
		},
		get valid() {
			return valid;
		},
		get email() {
			return email;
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
		passwordError: () => (touched.password ? errors.password : undefined),
		confirmationError: () =>
			touched.passwordConfirmation ? errors.passwordConfirmation : undefined,
		touch: (field: Field) => {
			touched[field] = true;
		},
		check,
		submit
	};
}
