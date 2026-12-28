/** Fetches a picture as the file a reader would keep. */
export async function pictureFile(address: string, name: string): Promise<File> {
	const response = await fetch(address);
	if (!response.ok) throw new Error(`${address} answered ${response.status}`);
	return new File([await response.blob()], name, { type: 'image/jpeg' });
}

/**
 * Hands pictures over in the way that takes the fewest steps: a phone offers its share
 * sheet, where Instagram is, and anything else saves them in order.
 */
export async function handOver(files: File[]): Promise<void> {
	if (isPhone() && navigator.canShare?.({ files })) {
		await navigator.share({ files }).catch(() => undefined);
		return;
	}
	for (const file of files) save(file);
}

function save(file: File) {
	const url = URL.createObjectURL(file);
	const link = document.createElement('a');
	link.href = url;
	link.download = file.name;
	link.click();
	URL.revokeObjectURL(url);
}

const isPhone = () => window.matchMedia('(pointer: coarse)').matches;
