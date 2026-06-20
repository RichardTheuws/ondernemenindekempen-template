const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

// Clean up expired entries every 60 seconds
setInterval(() => {
	const now = Date.now();
	for (const [key, value] of rateLimitMap) {
		if (now > value.resetAt) {
			rateLimitMap.delete(key);
		}
	}
}, 60_000);

export function rateLimit(
	ip: string,
	limit: number,
	windowMs: number,
): { success: boolean; remaining: number } {
	const now = Date.now();
	const entry = rateLimitMap.get(ip);

	if (!entry || now > entry.resetAt) {
		rateLimitMap.set(ip, { count: 1, resetAt: now + windowMs });
		return { success: true, remaining: limit - 1 };
	}

	if (entry.count >= limit) {
		return { success: false, remaining: 0 };
	}

	entry.count++;
	return { success: true, remaining: limit - entry.count };
}
