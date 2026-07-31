import { SvelteMap } from 'svelte/reactivity';

export type ToastVariant = 'success' | 'error' | 'info';

export interface Toast {
	id: number;
	message: string;
	variant: ToastVariant;
	duration: number;
	progress: number | null;
}

export type ToastPatch = Partial<Pick<Toast, 'message' | 'variant' | 'duration' | 'progress'>>;

function createToastState() {
	let toasts = $state<Toast[]>([]);
	let nextId = 0;
	const timers = new SvelteMap<number, ReturnType<typeof setTimeout>>();

	function dismiss(id: number) {
		toasts = toasts.filter((toast) => toast.id !== id);
		const timer = timers.get(id);
		if (timer) clearTimeout(timer);
		timers.delete(id);
	}

	function arm(id: number, duration: number) {
		const existing = timers.get(id);
		if (existing) clearTimeout(existing);
		if (duration > 0)
			timers.set(
				id,
				setTimeout(() => dismiss(id), duration)
			);
	}

	function add(
		message: string,
		variant: ToastVariant = 'info',
		duration = 4000,
		progress: number | null = null
	) {
		const id = nextId++;
		toasts = [...toasts, { id, message, variant, duration, progress }];
		arm(id, duration);
		return id;
	}

	function update(id: number, patch: ToastPatch) {
		toasts = toasts.map((toast) => (toast.id === id ? { ...toast, ...patch } : toast));
		if (patch.duration !== undefined) arm(id, patch.duration);
	}

	return {
		get toasts() {
			return toasts;
		},
		add,
		update,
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
