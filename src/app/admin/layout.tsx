import type { Metadata } from "next";

export const metadata: Metadata = {
	title: {
		default: "Admin | Ondernemen in de Kempen",
		template: "%s | Admin OIDK",
	},
	robots: { index: false, follow: false },
};

export default function AdminRootLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return <>{children}</>;
}
