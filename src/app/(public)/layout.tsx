import CharacterMount from "@/components/character-mount";
import Footer from "@/components/footer";
import Header from "@/components/header";
import MobileBottomNav from "@/components/mobile-bottom-nav";

export default function PublicLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<div className="flex min-h-screen flex-col">
			<a
				href="#main-content"
				className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-gray-900 focus:shadow-lg focus:rounded-md"
			>
				Ga naar hoofdinhoud
			</a>
			<Header />
			<main id="main-content" className="flex-1 pb-16 md:pb-0">
				{children}
			</main>
			<Footer />
			<MobileBottomNav />
			<CharacterMount />
		</div>
	);
}
