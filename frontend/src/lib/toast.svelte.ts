export type ToastVariant = 'success' | 'error' | 'info';

export interface Toast {
	id: number;
	message: string;
	variant: ToastVariant;
	duration: number;
}

function createToastState() {
	let toasts = $state<Toast[]>([]);
	let nextId = 0;

	function dismiss(id: number) {
		toasts = toasts.filter((toast) => toast.id !== id);
	}

	function add(message: string, variant: ToastVariant = 'info', duration = 4000) {
		const id = nextId++;
		toasts = [...toasts, { id, message, variant, duration }];
		if (duration > 0) {
			setTimeout(() => dismiss(id), duration);
		}
		return id;
	}

	return {
		get toasts() {
			return toasts;
		},
		add,
		success(message: string, duration?: number) {
			return add(message, 'success', duration);
		},
		error(message: string, duration?: number) {
			return add(message, 'error', duration);
		},
		dismiss
	};
}

export const toastState = createToastState();
