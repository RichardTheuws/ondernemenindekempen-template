"use client";

import {
	type CharacterMessage,
	SESSION_SHOWN_KEY,
	messageForPath,
	pathToContextKey,
} from "@/lib/roadmap/character";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

interface CharacterProps {
	/**
	 * Override the initial message — useful for testing and for pages that
	 * want to force a specific context. If omitted we derive from the path.
	 */
	initialMessage?: CharacterMessage;
}

/**
 * Floating Kempen-styled guide. Sits bottom-right with an optional speech
 * balloon CTA that points to the survey (or a contextual link).
 *
 * Show frequency: at most ONCE per browser session. We track this in
 * sessionStorage (key SESSION_SHOWN_KEY) so a fresh tab is a fresh chance to
 * be greeted, but within the same tab the visitor is not re-prompted no
 * matter how many pages they visit. A new sitewide dismiss is also recorded
 * server-side for analytics, but the per-session client check is the
 * authoritative gate.
 *
 * The component self-guards:
 * - Hidden on /admin/*, /survey/*, and /profiel/* (conflict with bottom nav).
 * - Hidden when the user has already seen / dismissed within this session.
 * - Honours `prefers-reduced-motion` — balloon fades in immediately, no idle
 *   bounce.
 *
 * Gate this component on `NEXT_PUBLIC_CHARACTER_ENABLED === "1"` at the
 * layout level — if the flag is off, this file is not mounted.
 */
export default function Character({ initialMessage }: CharacterProps) {
	const pathname = usePathname() ?? "/";
	const contextKey = pathToContextKey(pathname);

	const [balloonVisible, setBalloonVisible] = useState(false);
	const [dismissed, setDismissed] = useState(false);
	const message: CharacterMessage = initialMessage ?? messageForPath(pathname);
	const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

	// Check reduced-motion preference and per-session shown flag on mount.
	useEffect(() => {
		if (typeof window === "undefined") return;
		const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
		setPrefersReducedMotion(mql.matches);

		// Per-session gate — has the character already been shown in this tab?
		try {
			if (window.sessionStorage.getItem(SESSION_SHOWN_KEY) === "1") {
				setDismissed(true);
			}
		} catch {
			// sessionStorage may throw in private mode — treat as "not shown".
		}
	}, []);

	// Show balloon after a short delay (or immediately when reduced-motion).
	// Mark this session as "shown" the moment the balloon appears so even an
	// abrupt navigation away does not re-trigger it elsewhere.
	useEffect(() => {
		if (dismissed) return;
		const markShown = () => {
			try {
				window.sessionStorage.setItem(SESSION_SHOWN_KEY, "1");
			} catch {
				// Ignored — private mode or storage quota.
			}
		};
		if (prefersReducedMotion) {
			setBalloonVisible(true);
			markShown();
			return;
		}
		const id = window.setTimeout(() => {
			setBalloonVisible(true);
			markShown();
		}, 800);
		return () => window.clearTimeout(id);
	}, [dismissed, prefersReducedMotion]);

	const handleDismiss = useCallback(() => {
		setBalloonVisible(false);
		setDismissed(true);
		if (typeof window !== "undefined") {
			try {
				window.sessionStorage.setItem(SESSION_SHOWN_KEY, "1");
			} catch {
				// Ignored.
			}
		}
		// Fire-and-forget — server-side analytics of dismiss rate.
		fetch("/api/character/dismiss", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ path: pathname, contextKey }),
		}).catch(() => {
			// Ignored.
		});
	}, [contextKey, pathname]);

	// Close on Escape when balloon is visible.
	useEffect(() => {
		if (!balloonVisible) return;
		function onKey(e: KeyboardEvent) {
			if (e.key === "Escape") handleDismiss();
		}
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [balloonVisible, handleDismiss]);

	// Broadcast visibility so FeedbackButton can hide itself while the
	// character balloon is open (overlap-prevention in bottom-right corner).
	useEffect(() => {
		if (typeof window === "undefined") return;
		if (balloonVisible) {
			window.dispatchEvent(new CustomEvent("oidk:character-visible"));
			return () => {
				window.dispatchEvent(new CustomEvent("oidk:character-hidden"));
			};
		}
	}, [balloonVisible]);

	// Hide entirely on certain paths — e.g. admin / survey / profiel dashboard.
	if (pathname.startsWith("/admin")) return null;
	if (pathname.startsWith("/survey")) return null;
	if (pathname.startsWith("/profiel")) return null;

	if (dismissed) return null;

	const imageSrc = `/uploads/character-concepts/${message.imageSlug}.webp`;

	return (
		<div
			className="oidk-character pointer-events-none fixed right-4 bottom-20 z-40 flex flex-col items-end gap-2 md:bottom-4"
			aria-hidden={!balloonVisible}
		>
			{/* Scoped idle animation — disabled for reduced-motion users */}
			<style
				dangerouslySetInnerHTML={{
					__html: `.oidk-character .char-img { animation: oidk-char-idle 2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .oidk-character .char-img { animation: none; } }
@keyframes oidk-char-idle { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.02); } }`,
				}}
			/>

			{/* Speech balloon — stacks above character on mobile, left of on desktop */}
			{balloonVisible ? (
				<output
					aria-live="polite"
					className="pointer-events-auto relative max-w-[280px] rounded-2xl border border-gray-200 bg-[#FDF8F3]/95 px-4 py-3 text-sm text-[#1A202C] shadow-lg backdrop-blur"
				>
					<button
						type="button"
						onClick={handleDismiss}
						aria-label="Sluit bericht"
						className="-top-2 -right-2 absolute flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 shadow hover:text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#0C7ABF]"
					>
						<svg
							aria-hidden="true"
							className="h-3.5 w-3.5"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth={2.5}
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<path d="M18 6 6 18M6 6l12 12" />
						</svg>
					</button>
					<p className="pr-4 leading-snug">{message.text}</p>
					<div className="mt-2">
						<Link
							href={message.ctaHref}
							className="inline-flex items-center gap-1 rounded-full bg-[#0C7ABF] px-3 py-1.5 font-medium text-white text-xs hover:bg-[#0a6aa3] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0C7ABF] focus-visible:ring-offset-2"
						>
							{message.ctaLabel}
						</Link>
					</div>
					{/* Tail — only visible on desktop where balloon sits to the left */}
					<svg
						aria-hidden="true"
						className="-right-2 absolute bottom-4 hidden h-4 w-4 md:block"
						viewBox="0 0 16 16"
						fill="#FDF8F3"
					>
						<polygon points="0,0 16,8 0,16" />
					</svg>
				</output>
			) : null}

			{/* Character image */}
			<div className="pointer-events-auto">
				<Image
					src={imageSrc}
					alt="Vriendelijke Kempische gids in schilderstijl"
					width={120}
					height={120}
					priority={false}
					loading="lazy"
					className="char-img h-20 w-20 select-none md:h-28 md:w-28"
					draggable={false}
				/>
			</div>
		</div>
	);
}
