import Link from "next/link";

type Variant = "article" | "news" | "contact" | "footer" | "compact";

interface AIDisclosureProps {
	variant?: Variant;
	className?: string;
}

function SparkleIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z"
			/>
		</svg>
	);
}

/**
 * Inline AI transparency disclosure — shown in multiple places on the site.
 * Always links to /over-ai for the full explanation.
 *
 * Variants:
 * - article: under knowledge-base and news articles
 * - contact: above contact / message forms
 * - footer: compact row inside the global footer
 * - compact: minimal inline link for tight spaces
 */
export default function AIDisclosure({ variant = "article", className = "" }: AIDisclosureProps) {
	if (variant === "footer") {
		return (
			<p className={`flex items-center justify-center gap-2 text-xs text-gray-400 ${className}`}>
				<SparkleIcon className="h-3.5 w-3.5" />
				<span>
					Deze site wordt deels met AI gebouwd en onderhouden.{" "}
					<Link href="/over-ai" className="underline underline-offset-2 hover:text-white">
						Zo werkt dat
					</Link>
					.
				</span>
			</p>
		);
	}

	if (variant === "compact") {
		return (
			<p className={`flex items-center gap-1.5 text-xs text-gray-500 ${className}`}>
				<SparkleIcon className="h-3.5 w-3.5" />
				<span>
					Opgesteld met AI-hulp.{" "}
					<Link
						href="/over-ai"
						className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
					>
						Meer
					</Link>
				</span>
			</p>
		);
	}

	if (variant === "contact") {
		return (
			<div
				className={`rounded-lg border border-gray-200 bg-[#FDF8F3] p-4 text-sm text-gray-700 ${className}`}
			>
				<div className="flex gap-3">
					<SparkleIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#0C7ABF]" />
					<div>
						<p className="font-medium text-gray-900">Transparant over AI</p>
						<p className="mt-1 text-gray-600">
							Richard leest elk bericht persoonlijk. Bij het formuleren van een antwoord kan AI
							meehelpen, maar elk antwoord dat je van ons ontvangt is gecontroleerd door een mens.{" "}
							<Link
								href="/over-ai"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								Hoe we met AI werken
							</Link>
							.
						</p>
					</div>
				</div>
			</div>
		);
	}

	if (variant === "news") {
		return (
			<div
				className={`mt-8 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600 ${className}`}
			>
				<div className="flex items-start gap-2.5">
					<SparkleIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#0C7ABF]" />
					<p>
						Bij het samenvatten, redigeren en presenteren van nieuws op deze site gebruiken wij
						AI-hulp. Zie{" "}
						<Link
							href="/over-ai"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							hoe we AI op deze site gebruiken
						</Link>
						.
					</p>
				</div>
			</div>
		);
	}

	// variant === "article"
	return (
		<div
			className={`mt-8 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600 ${className}`}
		>
			<div className="flex items-start gap-2.5">
				<SparkleIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#0C7ABF]" />
				<p>
					Dit artikel is opgesteld met AI-assistentie. Claude controleert feiten tegen de bronnen
					die we aanwijzen — maar er blijft een restrisico op onjuistheden. Zie je iets wat niet
					klopt?{" "}
					<Link
						href="/over-ai"
						className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
					>
						Lees hoe we AI op deze site gebruiken
					</Link>
					.
				</p>
			</div>
		</div>
	);
}
