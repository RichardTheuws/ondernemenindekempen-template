"use client";

import SubscribeMenu from "@/components/community/SubscribeMenu";
import type { DigestFrequency, NotificationLevel } from "@/lib/community/types";

interface SubscriptionManagerProps {
	targetType: "category" | "thread";
	targetId: number;
	initial: {
		notificationLevel: NotificationLevel;
		digestFrequency: DigestFrequency;
	};
}

/**
 * Dunne client-wrapper rond SubscribeMenu, zodat de Server Component-page
 * geen 'use client' nodig heeft. Zichtbaar in /community/mijn-abonnementen.
 */
export default function SubscriptionManager({
	targetType,
	targetId,
	initial,
}: SubscriptionManagerProps) {
	return <SubscribeMenu targetType={targetType} targetId={targetId} initial={initial} />;
}
