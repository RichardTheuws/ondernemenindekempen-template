/**
 * Create a WhatsApp deep link with pre-filled message.
 * Normalizes NL/BE phone numbers and encodes the message.
 */
export function createWhatsAppLink(phone: string, message: string): string {
	const normalized = normalizeForWhatsApp(phone);
	if (!normalized) return "";

	// WhatsApp URL has ~2000 char limit; truncate message to be safe
	const truncated = message.length > 1500 ? `${message.slice(0, 1497)}...` : message;

	return `https://wa.me/${normalized}?text=${encodeURIComponent(truncated)}`;
}

/**
 * Create a WhatsApp link without pre-filled message (just open chat).
 */
export function createWhatsAppChatLink(phone: string): string {
	const normalized = normalizeForWhatsApp(phone);
	if (!normalized) return "";
	return `https://wa.me/${normalized}`;
}

/**
 * Normalize phone number for WhatsApp (digits only, with country code, no +).
 * wa.me expects format: 31612345678 (no + prefix)
 */
function normalizeForWhatsApp(phone: string): string | null {
	if (!phone) return null;

	const cleaned = phone.replace(/[\s\-().+]/g, "");

	// Already has country code (31 or 32 prefix, 10+ digits)
	if (/^31\d{9}$/.test(cleaned)) return cleaned;
	if (/^32\d{8,9}$/.test(cleaned)) return cleaned;

	// Dutch local: 06xxxxxxxx → 316xxxxxxxx
	if (/^06\d{8}$/.test(cleaned)) return `31${cleaned.slice(1)}`;
	if (/^07\d{8}$/.test(cleaned)) return `31${cleaned.slice(1)}`;
	if (/^0\d{9}$/.test(cleaned)) return `31${cleaned.slice(1)}`;

	// Belgian local: 04xxxxxxxx → 324xxxxxxxx
	if (/^04\d{8}$/.test(cleaned)) return `32${cleaned.slice(1)}`;
	if (/^0\d{8}$/.test(cleaned)) return `32${cleaned.slice(1)}`;

	// With 00 prefix: 0031xxx or 0032xxx
	if (/^0031\d{9}$/.test(cleaned)) return cleaned.slice(2);
	if (/^0032\d{8,9}$/.test(cleaned)) return cleaned.slice(2);

	// If already looks like international (10+ digits starting with country code)
	if (/^\d{10,15}$/.test(cleaned)) return cleaned;

	return null;
}

/**
 * Check if a phone number can be used for WhatsApp.
 */
export function isWhatsAppCapable(phone: string | null | undefined): boolean {
	if (!phone) return false;
	return normalizeForWhatsApp(phone) !== null;
}
