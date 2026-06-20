import { sqlite } from "@/lib/db";
import { ComposeForm } from "./compose-form";

export default function NieuweNieuwsbriefPage() {
	const subscriberCount = sqlite
		.prepare("SELECT COUNT(*) as count FROM subscribers WHERE status = 'active'")
		.get() as { count: number };

	return (
		<div className="space-y-6">
			<h1 className="text-2xl font-bold text-gray-900">Nieuwe nieuwsbrief</h1>
			<ComposeForm subscriberCount={subscriberCount.count} />
		</div>
	);
}
