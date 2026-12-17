import { randomInt } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';

const MIN_PAUSE_MS = 3_000;
const MAX_PAUSE_MS = 8_000;

export async function pauseBetweenPages(): Promise<void> {
    await setTimeout(randomInt(MIN_PAUSE_MS, MAX_PAUSE_MS));
}
