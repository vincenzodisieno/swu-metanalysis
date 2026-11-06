import { goto } from '$app/navigation';
import { resolve } from '$lib/paths';
import { api } from '$lib/services/client';
import { authState } from '$lib/auth.svelte';
import { m } from '$lib/paraglide/messages';

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

/** What the backend answers with when the address was never confirmed. */
const NOT_VERIFIED = 'E_EMAIL_NOT_VERIFIED';

type Field = 'email' | 'password';
type ValidationData = Partial<Record<Field, { error: boolean; message: string }>>;

/**
 * `next` is where the reader was going when a guard sent them here; null when
 * they simply came to sign in. Home rather than the old dashboard address,
 * which is now the home page itself.
 */
export function createLoginForm(next: string | null = null) {
	let email = $state('');
	let password = $state('');
	let touched = $state<Record<Field, boolean>>({ email: false, password: false });
	let submitting = $state(false);
	let formError = $state<string | null>(null);
	/**
	 * The password was right and the address was never confirmed, which is the
	 * one login failure with something to offer other than "try again".
	 */
	let needsVerification = $state(false);
	let resending = $state(false);
	let resent = $state(false);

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
		needsVerification = false;
		resent = false;
		if (!isValid) return;

		submitting = true;
		const [result, error] = await api
			.request('auth.auth.login', { body: { email, password } })
			.safe();
		submitting = false;

		if (error) {
			const response = error.response as
				{ errors?: { message: string; code?: string }[] } | undefined;
			if (response?.errors?.[0]?.code === NOT_VERIFIED) {
				needsVerification = true;
				return;
			}
			formError = response?.errors?.[0]?.message ?? m.common_error_generic();
			return;
		}

		await authState.setSession({
			...result.data.user,
			permissions: result.data.permissions
		});
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- `next` is a path read back off the URL, not a route this app declares, so there is nothing for resolve() to look up; the login page accepts only same-origin paths into it
		await goto(next ?? resolve('/'));
	}

	/** Answers the same way whatever the server did; see UserManager.resendVerification. */
	async function resendVerification() {
		resending = true;
		await api.request('auth.auth.resend_verification', { body: { email } }).safe();
		resending = false;
		resent = true;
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
		get needsVerification() {
			return needsVerification;
		},
		get resending() {
			return resending;
		},
		get resent() {
			return resent;
		},
		resendVerification,
		emailError: () => fieldError('email'),
		passwordError: () => fieldError('password'),
		touch,
		submit
	};
}
