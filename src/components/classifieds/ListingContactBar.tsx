"use client";

import type { ClassifiedsListing } from "@/lib/classifieds/types";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";

interface ListingContactBarProps {
	listing: Pick<
		ClassifiedsListing,
		"id" | "slug" | "title" | "status" | "validUntil" | "contactPreferences" | "authorId"
	>;
	viewerIsLoggedIn: boolean;
	/** Current user's ID, if logged in. Used to hide contact-knop voor eigen listing. */
	viewerId?: number | null;
}

/**
 * Sticky bottom-bar op de detail-page met contact-knop + share-link.
 *
 * Auth-gate per Richard Q2 (brief 00 §10): V&A publiek leesbaar, contact
 * alleen voor ingelogde users. Niet-ingelogd → "Log in om contact op te
 * nemen".
 *
 * Modal-vrije variant: klik op "Neem contact op" opent een eenvoudig
 * textarea-form inline (verdubbelt niet naar een dialog-modal om code-mass
 * klein te houden). Success → redirect naar `/profiel/berichten/[id]`.
 */
export default function ListingContactBar({
	listing,
	viewerIsLoggedIn,
	viewerId = null,
}: ListingContactBarProps) {
	const isAuthor = viewerId !== null && viewerId === listing.authorId;
	const isExpired = listing.validUntil < Math.floor(Date.now() / 1000);
	const isUnreachable = listing.status !== "published" || isExpired;

	const [open, setOpen] = useState(false);
	const [message, setMessage] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const textareaRef = useRef<HTMLTextAreaElement>(null);

	const handleShare = useCallback(() => {
		if (typeof navigator === "undefined") return;
		const url = `${window.location.origin}/vraag-en-aanbod/${listing.slug}`;
		if (navigator.share) {
			navigator.share({ title: listing.title, url }).catch(() => copyFallback(url));
			return;
		}
		copyFallback(url);
	}, [listing.slug, listing.title]);

	const handleSubmit = useCallback(
		async (e: React.FormEvent) => {
			e.preventDefault();
			setError(null);
			if (message.trim().length < 20) {
				setError("Schrijf minstens 20 tekens zodat de ondernemer weet waarover je contact zoekt.");
				return;
			}
			setSubmitting(true);
			try {
				const res = await fetch(`/api/vraag-en-aanbod/${listing.slug}/contact`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ message: message.trim() }),
				});
				const data = (await res.json().catch(() => null)) as
					| { ok: true; conversationUrl: string }
					| { ok: false; error: { message: string } }
					| null;
				if (!res.ok || !data || !("ok" in data) || !data.ok) {
					const msg =
						data && "ok" in data && data.ok === false
							? data.error.message
							: "Versturen mislukt. Probeer opnieuw.";
					setError(msg);
					return;
				}
				window.location.href = data.conversationUrl;
			} catch {
				setError("Versturen mislukt. Controleer je verbinding.");
			} finally {
				setSubmitting(false);
			}
		},
		[listing.slug, message],
	);

	// Not logged in — toon auth-gate.
	if (!viewerIsLoggedIn) {
		return (
			<div className="sticky bottom-0 left-0 right-0 z-10 mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-white p-4 shadow-lg">
				<p className="text-sm text-gray-700">Interesse? Log in met je geclaimde profiel.</p>
				<div className="flex items-center gap-2">
					<button
						type="button"
						onClick={handleShare}
						className="rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-[#FDF8F3]"
					>
						Deel link
					</button>
					<Link
						href={`/profiel/login?return=/vraag-en-aanbod/${listing.slug}`}
						className="rounded-full bg-[#0C7ABF] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#0A68A3] hover:shadow-md"
					>
						Log in om contact op te nemen
					</Link>
				</div>
			</div>
		);
	}

	// Own listing — geen contact-knop.
	if (isAuthor) {
		return (
			<div className="sticky bottom-0 left-0 right-0 z-10 mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-white p-4 shadow-lg">
				<p className="text-sm text-gray-700">Dit is jouw plaatsing.</p>
				<div className="flex items-center gap-2">
					<button
						type="button"
						onClick={handleShare}
						className="rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-[#FDF8F3]"
					>
						Deel link
					</button>
					<Link
						href="/vraag-en-aanbod/mijn"
						className="rounded-full bg-[#0C7ABF] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#0A68A3] hover:shadow-md"
					>
						Beheer je plaatsingen
					</Link>
				</div>
			</div>
		);
	}

	// Listing closed / expired / hidden — disabled CTA.
	if (isUnreachable) {
		return (
			<div className="sticky bottom-0 left-0 right-0 z-10 mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-white p-4 shadow-lg">
				<p className="text-sm text-gray-600">Deze plaatsing is niet meer actief.</p>
				<button
					type="button"
					onClick={handleShare}
					className="rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-[#FDF8F3]"
				>
					Deel link
				</button>
			</div>
		);
	}

	return (
		<div className="sticky bottom-0 left-0 right-0 z-10 mt-8 border-t border-gray-200 bg-white p-4 shadow-lg">
			{open ? (
				<form onSubmit={handleSubmit} className="space-y-3">
					<label htmlFor="contact-message" className="block text-sm font-medium text-gray-700">
						Je bericht aan de ondernemer
					</label>
					<textarea
						ref={textareaRef}
						id="contact-message"
						value={message}
						onChange={(e) => setMessage(e.target.value)}
						rows={4}
						maxLength={2000}
						placeholder="Hoi, ik reageer op deze aanbieding omdat..."
						className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
					/>
					<p className="text-xs text-gray-500">{message.length}/2000</p>
					{error ? (
						<div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
							{error}
						</div>
					) : null}
					<div className="flex items-center justify-end gap-2">
						<button
							type="button"
							onClick={() => setOpen(false)}
							className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
						>
							Annuleer
						</button>
						<button
							type="submit"
							disabled={submitting}
							className="rounded-full bg-[#0C7ABF] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#0A68A3] hover:shadow-md disabled:opacity-50"
						>
							{submitting ? "Versturen…" : "Verstuur bericht"}
						</button>
					</div>
				</form>
			) : (
				<div className="flex flex-wrap items-center justify-between gap-3">
					<p className="text-sm text-gray-700">Interesse in deze plaatsing?</p>
					<div className="flex items-center gap-2">
						<button
							type="button"
							onClick={handleShare}
							className="rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-[#FDF8F3]"
						>
							Deel link
						</button>
						<button
							type="button"
							onClick={() => {
								setOpen(true);
								setTimeout(() => textareaRef.current?.focus(), 30);
							}}
							className="rounded-full bg-[#0C7ABF] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#0A68A3] hover:shadow-md"
						>
							Neem contact op
						</button>
					</div>
				</div>
			)}
		</div>
	);
}

/**
 * Fallback copy-to-clipboard when Web Share API isn't supported.
 * Safari Desktop + Chrome-Desktop beide ondersteunen clipboard.writeText.
 */
function copyFallback(url: string): void {
	try {
		navigator.clipboard?.writeText(url);
	} catch {
		// Silent — we don't want to break the UI when clipboard is blocked.
	}
}
