import type { Metadata } from "next";

export const metadata: Metadata = {
	robots: { index: false, follow: false, nocache: true },
};

export default function PreviewLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<div className="min-h-screen bg-gray-50">
			<div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-center text-xs text-amber-900">
				<strong>Preview</strong> · niet gepubliceerd, niet indexeerbaar · alleen zichtbaar voor
				ontvangers van de preview-link
			</div>
			{children}
		</div>
	);
}
