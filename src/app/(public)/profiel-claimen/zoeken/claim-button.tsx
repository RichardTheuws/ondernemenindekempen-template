"use client";

import { useActionState, useState } from "react";
import { submitClaimAction } from "./actions";

export function ClaimButton({
	entityType,
	entityId,
}: {
	entityType: string;
	entityId: number;
}) {
	const [state, formAction, isPending] = useActionState(submitClaimAction, null);
	const [expanded, setExpanded] = useState(false);
	const [managementType, setManagementType] = useState<"owner" | "manager" | null>(null);

	if (!expanded) {
		return (
			<div>
				{state?.error && <p className="mb-1 text-xs text-red-600">{state.error}</p>}
				<button
					type="button"
					onClick={() => setExpanded(true)}
					className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-800"
				>
					In beheer nemen
				</button>
			</div>
		);
	}

	if (managementType === null) {
		return (
			<div className="flex flex-col gap-1.5">
				{state?.error && <p className="text-xs text-red-600">{state.error}</p>}
				<button
					type="button"
					onClick={() => setManagementType("owner")}
					className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-800"
				>
					Eigen bedrijf
				</button>
				<button
					type="button"
					onClick={() => setManagementType("manager")}
					className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
				>
					Klant beheren
				</button>
				<button
					type="button"
					onClick={() => setExpanded(false)}
					className="text-xs text-gray-400 hover:text-gray-600"
				>
					Annuleren
				</button>
			</div>
		);
	}

	if (managementType === "owner") {
		return (
			<form action={formAction}>
				<input type="hidden" name="entityType" value={entityType} />
				<input type="hidden" name="entityId" value={entityId} />
				<input type="hidden" name="managementType" value="owner" />
				{state?.error && <p className="mb-1 text-xs text-red-600">{state.error}</p>}
				<div className="flex items-center gap-2">
					<button
						type="submit"
						disabled={isPending}
						className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
					>
						{isPending ? "Bezig..." : "Beheren als eigenaar"}
					</button>
					<button
						type="button"
						onClick={() => {
							setManagementType(null);
						}}
						className="text-xs text-gray-400 hover:text-gray-600"
					>
						Terug
					</button>
				</div>
			</form>
		);
	}

	// managementType === "manager"
	return (
		<form action={formAction}>
			<input type="hidden" name="entityType" value={entityType} />
			<input type="hidden" name="entityId" value={entityId} />
			<input type="hidden" name="managementType" value="manager" />
			{state?.error && <p className="mb-1 text-xs text-red-600">{state.error}</p>}
			<div className="flex flex-col gap-2">
				<label className="text-xs text-gray-600">
					E-mail contactpersoon bij dit bedrijf:
					<input
						type="email"
						name="clientEmail"
						required
						placeholder="klant@voorbeeld.nl"
						className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-xs placeholder-gray-400 focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
					/>
				</label>
				<div className="flex items-center gap-2">
					<button
						type="submit"
						disabled={isPending}
						className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
					>
						{isPending ? "Bezig..." : "Beheren als bureau"}
					</button>
					<button
						type="button"
						onClick={() => {
							setManagementType(null);
						}}
						className="text-xs text-gray-400 hover:text-gray-600"
					>
						Terug
					</button>
				</div>
			</div>
		</form>
	);
}
