"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface AdminDeleteButtonProps {
	entityType: "business" | "news" | "event";
	entityId: number;
	redirectTo?: string;
}

export default function AdminDeleteButton({
	entityType,
	entityId,
	redirectTo,
}: AdminDeleteButtonProps) {
	const router = useRouter();
	const [isAdmin, setIsAdmin] = useState(false);
	const [confirming, setConfirming] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [deleted, setDeleted] = useState(false);

	useEffect(() => {
		fetch("/api/auth/status")
			.then((r) => r.json())
			.then((data) => setIsAdmin(data.isAdmin === true))
			.catch(() => setIsAdmin(false));
	}, []);

	if (!isAdmin) return null;

	async function handleDelete() {
		setDeleting(true);
		try {
			const res = await fetch("/api/admin/delete", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ entityType, entityId }),
			});
			if (res.ok) {
				setDeleted(true);
				setTimeout(() => {
					if (redirectTo) {
						router.push(redirectTo);
					} else {
						router.refresh();
					}
				}, 1000);
			} else {
				const data = await res.json();
				alert(data.error ?? "Verwijderen mislukt");
				setDeleting(false);
				setConfirming(false);
			}
		} catch {
			alert("Verwijderen mislukt");
			setDeleting(false);
			setConfirming(false);
		}
	}

	if (deleted) {
		return (
			<span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">
				Verwijderd!
			</span>
		);
	}

	if (confirming) {
		return (
			<span className="inline-flex items-center gap-2">
				<span className="text-xs text-red-600">Verwijderen?</span>
				<button
					type="button"
					disabled={deleting}
					onClick={handleDelete}
					className="rounded-md bg-red-600 px-2 py-0.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
				>
					{deleting ? "Bezig..." : "Ja, verwijder"}
				</button>
				<button
					type="button"
					onClick={() => setConfirming(false)}
					className="rounded-md border border-gray-300 px-2 py-0.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
				>
					Annuleren
				</button>
			</span>
		);
	}

	return (
		<button
			type="button"
			onClick={() => setConfirming(true)}
			className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
			title="Verwijderen (admin)"
		>
			<svg
				className="h-3.5 w-3.5"
				fill="none"
				viewBox="0 0 24 24"
				strokeWidth={1.5}
				stroke="currentColor"
				aria-hidden="true"
			>
				<path
					strokeLinecap="round"
					strokeLinejoin="round"
					d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
				/>
			</svg>
			Verwijderen
		</button>
	);
}
