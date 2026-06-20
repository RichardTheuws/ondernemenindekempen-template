import NotificationMatrix from "./matrix-client";

export const dynamic = "force-dynamic";

export const metadata = {
	title: "Notificatievoorkeuren | Ondernemen in de Kempen",
};

export default async function NotificationsPage() {
	return (
		<section aria-labelledby="notif-title">
			<h1 id="notif-title" className="mb-2 text-2xl font-bold text-gray-900">
				Notificatievoorkeuren
			</h1>
			<p className="mb-6 text-sm text-gray-600">
				Bepaal per event-type via welk kanaal je wilt bereikt worden. Wijzigingen worden direct
				opgeslagen.
			</p>
			<NotificationMatrix />
		</section>
	);
}
