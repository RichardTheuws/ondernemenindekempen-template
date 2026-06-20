import UnreadBadge from "@/components/unread-badge";
import { validateProfileSession } from "@/lib/profile-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfileNavLink } from "./profile-nav-link";

const navItems = [
	{
		href: "/profiel",
		label: "Dashboard",
		icon: (
			<svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
				<path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
			</svg>
		),
	},
	{
		href: "/profiel/bewerken",
		label: "Bewerken",
		icon: (
			<svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
				<path d="M2.695 14.763l-1.262 3.154a.5.5 0 00.65.65l3.155-1.262a4 4 0 001.343-.885L17.5 5.5a2.121 2.121 0 00-3-3L3.58 13.42a4 4 0 00-.885 1.343z" />
			</svg>
		),
	},
	{
		href: "/profiel/nieuws/nieuw",
		label: "Nieuws",
		icon: (
			<svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
				<path
					fillRule="evenodd"
					d="M2 3.5A1.5 1.5 0 013.5 2h9A1.5 1.5 0 0114 3.5v11.75A2.75 2.75 0 0016.75 18h-12A2.75 2.75 0 012 15.25V3.5zm3.75 7a.75.75 0 000 1.5h4.5a.75.75 0 000-1.5h-4.5zm0 3a.75.75 0 000 1.5h4.5a.75.75 0 000-1.5h-4.5zM5 5.75A.75.75 0 015.75 5h4.5a.75.75 0 01.75.75v2.5a.75.75 0 01-.75.75h-4.5A.75.75 0 015 8.25v-2.5z"
					clipRule="evenodd"
				/>
				<path d="M16.5 6.5h-1v8.75a1.25 1.25 0 102.5 0V8a1.5 1.5 0 00-1.5-1.5z" />
			</svg>
		),
	},
	{
		href: "/profiel/evenementen/nieuw",
		label: "Evenementen",
		icon: (
			<svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
				<path
					fillRule="evenodd"
					d="M5.75 2a.75.75 0 01.75.75V4h7V2.75a.75.75 0 011.5 0V4h.25A2.75 2.75 0 0118 6.75v8.5A2.75 2.75 0 0115.25 18H4.75A2.75 2.75 0 012 15.25v-8.5A2.75 2.75 0 014.75 4H5V2.75A.75.75 0 015.75 2zm-1 5.5c-.69 0-1.25.56-1.25 1.25v6.5c0 .69.56 1.25 1.25 1.25h10.5c.69 0 1.25-.56 1.25-1.25v-6.5c0-.69-.56-1.25-1.25-1.25H4.75z"
					clipRule="evenodd"
				/>
			</svg>
		),
	},
	{
		href: "/vraag-en-aanbod/mijn",
		label: "Mijn V&A",
		icon: (
			<svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
				<path
					fillRule="evenodd"
					d="M4 3a2 2 0 00-2 2v1.161l8.441 4.221a1.25 1.25 0 001.118 0L20 6.162V5a2 2 0 00-2-2H4z"
					clipRule="evenodd"
				/>
				<path d="M20 8.839l-7.842 3.922a2.75 2.75 0 01-2.316 0L2 8.839V14a2 2 0 002 2h14a2 2 0 002-2V8.839z" />
			</svg>
		),
	},
	{
		href: "/profiel/berichten",
		label: "Berichten",
		icon: (
			<svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
				<path
					fillRule="evenodd"
					d="M3.43 2.524A41.29 41.29 0 0110 2c2.236 0 4.43.18 6.57.524 1.437.231 2.43 1.49 2.43 2.902v5.148c0 1.413-.993 2.67-2.43 2.902a41.202 41.202 0 01-5.183.501.78.78 0 00-.528.224l-3.579 3.58A.75.75 0 016 17.25v-3.443a41.033 41.033 0 01-2.57-.33C2.993 13.244 2 11.986 2 10.574V5.426c0-1.413.993-2.67 2.43-2.902z"
					clipRule="evenodd"
				/>
			</svg>
		),
	},
	{
		href: "/profiel/instellingen",
		label: "Instellingen",
		icon: (
			<svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
				<path
					fillRule="evenodd"
					d="M7.84 1.804A1 1 0 018.82 1h2.36a1 1 0 01.98.804l.331 1.652a6.993 6.993 0 011.929 1.115l1.598-.54a1 1 0 011.186.447l1.18 2.044a1 1 0 01-.205 1.251l-1.267 1.113a7.047 7.047 0 010 2.228l1.267 1.113a1 1 0 01.206 1.25l-1.18 2.045a1 1 0 01-1.187.447l-1.598-.54a6.993 6.993 0 01-1.929 1.115l-.33 1.652a1 1 0 01-.98.804H8.82a1 1 0 01-.98-.804l-.331-1.652a6.993 6.993 0 01-1.929-1.115l-1.598.54a1 1 0 01-1.186-.447l-1.18-2.044a1 1 0 01.205-1.251l1.267-1.114a7.05 7.05 0 010-2.227L1.821 7.773a1 1 0 01-.206-1.25l1.18-2.045a1 1 0 011.187-.447l1.598.54A6.993 6.993 0 017.51 3.456l.33-1.652zM10 13a3 3 0 100-6 3 3 0 000 6z"
					clipRule="evenodd"
				/>
			</svg>
		),
	},
];

export default async function ProfileLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	const user = await validateProfileSession();

	if (!user) {
		redirect("/profiel/login");
	}

	return (
		<div className="min-h-screen bg-gray-50">
			<header className="border-b border-gray-200 bg-white">
				<div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6 lg:px-8">
					<div className="flex items-center gap-6">
						<Link href="/profiel" className="text-base font-bold text-gray-900">
							Mijn Profiel
						</Link>
						<nav className="hidden items-center gap-4 sm:flex">
							{navItems.map((item) => (
								<span key={item.href} className="relative">
									<Link href={item.href} className="text-sm text-gray-600 hover:text-gray-900">
										{item.label}
									</Link>
									{item.href === "/profiel/berichten" && <UnreadBadge />}
								</span>
							))}
						</nav>
					</div>
					<div className="flex items-center gap-4">
						<span className="hidden text-sm text-gray-500 sm:inline">{user.name}</span>
						<Link
							href="/admin"
							className="hidden text-sm text-gray-500 hover:text-gray-900 sm:inline"
						>
							Admin
						</Link>
						<Link href="/" className="hidden text-sm text-gray-500 hover:text-gray-900 sm:inline">
							Naar site
						</Link>
						<form action="/profiel/logout" method="POST">
							<button type="submit" className="text-sm text-gray-500 hover:text-gray-900">
								Uitloggen
							</button>
						</form>
					</div>
				</div>
				{/* Mobile nav — pill-shaped scrollable buttons */}
				<nav
					className="flex gap-2 overflow-x-auto border-t border-gray-100 px-4 pt-2 pb-3 sm:hidden"
					style={{ WebkitOverflowScrolling: "touch" }}
				>
					{navItems.map((item) => (
						<span key={item.href} className="relative">
							<ProfileNavLink href={item.href} icon={item.icon}>
								{item.label}
							</ProfileNavLink>
							{item.href === "/profiel/berichten" && <UnreadBadge />}
						</span>
					))}
				</nav>
			</header>

			<main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</main>
		</div>
	);
}
