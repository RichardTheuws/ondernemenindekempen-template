import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminMobileMenu } from "./admin-mobile-menu";
import { AdminNavGroups } from "./admin-nav-groups";

interface NavItem {
	href: string;
	label: string;
	badge?: number;
}

interface NavGroup {
	label: string;
	items: NavItem[];
}

export default async function AdminDashboardLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	const user = await validateSession();

	if (!user) {
		redirect("/admin/login");
	}

	const unreadEntityMessages = sqlite
		.prepare("SELECT COUNT(*) as c FROM messages WHERE direction = 'incoming' AND read_at IS NULL")
		.get() as { c: number };
	const unreadConversations = sqlite
		.prepare(
			`SELECT COUNT(*) as c FROM conversation_messages cm
			 JOIN conversations c ON cm.conversation_id = c.id
			 WHERE cm.sender_id != 0 AND cm.read_at IS NULL
			 AND (c.participant_one = 0 OR c.participant_two = 0)`,
		)
		.get() as { c: number };
	const openReports = sqlite
		.prepare("SELECT COUNT(*) as c FROM business_reports WHERE status = 'open'")
		.get() as { c: number };
	const openFeedback = sqlite
		.prepare("SELECT COUNT(*) as c FROM feedback WHERE status = 'open'")
		.get() as { c: number };

	const totalBerichtenBadge =
		unreadEntityMessages.c + unreadConversations.c + openReports.c + openFeedback.c;

	const directNav: NavItem[] = [
		{ href: "/admin", label: "Dashboard" },
		{ href: "/admin/berichten", label: "Berichten", badge: totalBerichtenBadge },
	];

	const navGroups: NavGroup[] = [
		{
			label: "Bedrijven",
			items: [
				{ href: "/admin/bedrijven", label: "Bedrijven" },
				{ href: "/admin/aanmeldingen", label: "Aanmeldingen" },
				{ href: "/admin/claims", label: "Claims" },
				{ href: "/admin/feeds", label: "Feeds" },
			],
		},
		{
			label: "Content",
			items: [
				{ href: "/admin/categorieen", label: "Categorieen" },
				{ href: "/admin/tags", label: "Tags" },
				{ href: "/admin/kennisbank", label: "Kennisbank" },
			],
		},
		{
			label: "Communicatie",
			items: [
				{ href: "/admin/abonnees", label: "Abonnees" },
				{ href: "/admin/nieuwsbrief", label: "Nieuwsbrief" },
				{ href: "/admin/pers", label: "Pers & Media" },
				{ href: "/admin/outreach", label: "Outreach" },
				{ href: "/admin/outreach/verenigingen", label: "→ Verenigingen" },
				{ href: "/admin/outreach/citations", label: "→ Citations" },
				{ href: "/admin/outreach/gastposts", label: "→ Gastposts" },
				{ href: "/admin/outreach/backlinks", label: "→ Backlinks" },
			],
		},
		{
			label: "Regio",
			items: [
				{ href: "/admin/verenigingen", label: "Verenigingen" },
				{ href: "/admin/gemeenten-beheer", label: "Gemeenten" },
			],
		},
		{
			label: "Systeem",
			items: [
				{ href: "/admin/statistieken", label: "Statistieken" },
				{ href: "/admin/instellingen", label: "Instellingen" },
			],
		},
	];

	return (
		<div className="min-h-screen bg-gray-50">
			<header className="border-b border-gray-200 bg-white">
				<div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
					<div className="flex items-center gap-6">
						<Link href="/admin" className="text-base font-bold text-gray-900">
							OIDK Admin
						</Link>
						<nav className="hidden items-center gap-4 lg:flex">
							{directNav.map((item) => (
								<Link
									key={item.href}
									href={item.href}
									className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
								>
									{item.label}
									{item.badge !== undefined && item.badge > 0 && (
										<span className="inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
											{item.badge}
										</span>
									)}
								</Link>
							))}
							<AdminNavGroups groups={navGroups} />
						</nav>
					</div>
					<div className="flex items-center gap-4">
						<span className="hidden text-sm text-gray-500 sm:inline">{user.username}</span>
						<a href="/" className="hidden text-sm text-gray-500 hover:text-gray-900 sm:inline">
							Site
						</a>
						<a
							href="/profiel"
							className="hidden text-sm text-gray-500 hover:text-gray-900 sm:inline"
						>
							Profiel
						</a>
						<form action="/admin/logout" method="POST">
							<button type="submit" className="text-sm text-gray-500 hover:text-gray-900">
								Uitloggen
							</button>
						</form>
						<AdminMobileMenu directItems={directNav} navGroups={navGroups} />
					</div>
				</div>
			</header>

			<div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</div>
		</div>
	);
}
