import { api } from '$lib/services/client';
import { m } from '$lib/paraglide/messages';

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

/** Mirrors the backend validator; a form that accepts more only fails later. */
const MIN_LENGTH = 8;
const MAX_LENGTH = 32;

type Field = 'fullName' | 'email' | 'password' | 'passwordConfirmation';

export function createSignupForm() {
	let fullName = $state('');
	let email = $state('');
	let password = $state('');
	let passwordConfirmation = $state('');
	let touched = $state<Record<Field, boolean>>({
		fullName: false,
		email: false,
		password: false,
		passwordConfirmation: false
	});
	let submitting = $state(false);
	let formError = $state<string | null>(null);
	/**
	 * The form is replaced by a "look in your inbox" panel rather than sending
	 * the reader on to the app: there is no session yet, and a redirect to a
	 * login they cannot pass would read as the signup having failed.
	 */
	let sent = $state(false);

	const errors = $derived.by<Partial<Record<Field, string>>>(() => {
		const data: Partial<Record<Field, string>> = {};
		if (!EMAIL_PATTERN.test(email)) data.email = m.auth_email_invalid();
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
		touched = { fullName: true, email: true, password: true, passwordConfirmation: true };
		formError = null;
		if (!isValid) return;

		submitting = true;
		const [, error] = await api
			.request('auth.auth.signup', {
				body: {
					// The column is nullable and an empty string is not a name.
					fullName: fullName.trim() || null,
					email,
					password,
					passwordConfirmation
				}
			})
			.safe();
		submitting = false;

		if (error) {
			const response = error.response as { errors?: { message: string }[] } | undefined;
			formError = response?.errors?.[0]?.message ?? m.common_error_generic();
			return;
		}

		sent = true;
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
		get passwordConfirmation() {
			return passwordConfirmation;
		},
		set passwordConfirmation(value: string) {
			passwordConfirmation = value;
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
		get sent() {
			return sent;
		},
		emailError: () => (touched.email ? errors.email : undefined),
		passwordError: () => (touched.password ? errors.password : undefined),
		passwordConfirmationError: () =>
			touched.passwordConfirmation ? errors.passwordConfirmation : undefined,
		touch: (field: Field) => {
			touched[field] = true;
		},
		submit
	};
}
