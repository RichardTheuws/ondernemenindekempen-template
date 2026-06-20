const EMAIL_DEBOUNCE_MS = 15 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

const emailDebounceMap = new Map<number, number>();

// Periodically drop stale entries so the map can't grow unbounded.
// .unref() laat Node afsluiten wanneer dit de enige pending timer is
// (anders blokkeert vitest en vergelijkbare runners).
if (process.env.NODE_ENV !== "test") {
	const timer = setInterval(() => {
		const cutoff = Date.now() - EMAIL_DEBOUNCE_MS;
		for (const [key, timestamp] of emailDebounceMap) {
			if (timestamp < cutoff) {
				emailDebounceMap.delete(key);
			}
		}
	}, CLEANUP_INTERVAL_MS);
	timer.unref?.();
}

/**
 * Debounce EMAIL-notificaties naar gebruikers per conversation.
 * Telegram-notificaties naar admin worden bewust NIET gedebounced:
 * admin moet alle berichten zien, ook bij rapid-fire conversaties.
 */
export function shouldSendEmailToUser(conversationId: number): boolean {
	const lastSent = emailDebounceMap.get(conversationId);
	const now = Date.now();
	if (lastSent && now - lastSent < EMAIL_DEBOUNCE_MS) {
		return false;
	}
	emailDebounceMap.set(conversationId, now);
	return true;
}

export function __resetEmailDebounceForTests(): void {
	emailDebounceMap.clear();
}
