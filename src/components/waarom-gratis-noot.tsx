import Link from "next/link";

/**
 * Compacte twijfel-ontwapenaar bij conversie-CTA's (claim/aanmelden/abonneren).
 * Dood de "wat is de catch?"-reflex op het frictie-moment en linkt naar het
 * canonieke "Waarom is dit gratis?"-blok op /over-ons (PRD activatie, why-free).
 */
export default function WaaromGratisNoot({ className = "" }: { className?: string }) {
	return (
		<p className={`text-xs text-gray-500 ${className}`}>
			Geen kosten, geen kleine lettertjes, en je gegevens worden nooit verkocht.{" "}
			<Link href="/over-ons#waarom-gratis" className="font-medium text-[#0A6BA8] hover:underline">
				Waarom is dit gratis?
			</Link>
		</p>
	);
}
