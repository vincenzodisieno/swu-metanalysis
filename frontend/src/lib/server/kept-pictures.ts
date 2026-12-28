/**
 * The pictures drawn lately, and the queue they are drawn in.
 *
 * One at a time: six drawn together took six hundred megabytes when it was tried, and the
 * container has five hundred for the whole site. In a queue the last one waits a few seconds.
 */
export async function keptPicture(name: string, draw: () => Promise<Buffer>): Promise<Buffer> {
	const drawn = await inTurn(async () => pictures.get(name) ?? (await draw()));
	remember(name, drawn);
	return drawn;
}

function inTurn<T>(work: () => Promise<T>): Promise<T> {
	const turn = queue.then(work);
	queue = turn.catch(() => undefined);
	return turn;
}

let queue: Promise<unknown> = Promise.resolve();

const pictures = new Map<string, Buffer>();

function remember(name: string, picture: Buffer) {
	pictures.delete(name);
	pictures.set(name, picture);
	if (pictures.size > KEPT) pictures.delete(pictures.keys().next().value as string);
}

const KEPT = 30;
