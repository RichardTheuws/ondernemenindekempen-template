import type { Metadata } from "next";
import Link from "next/link";
import { BacklinkForm } from "../form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Nieuwe backlink — Admin",
};

export default function NewBacklinkPage() {
	return (
		<div className="space-y-6">
			<div className="flex items-center gap-3 text-sm">
				<Link href="/admin/outreach" className="text-gray-500 hover:text-gray-700">
					Outreach
				</Link>
				<span className="text-gray-300">/</span>
				<Link href="/admin/outreach/backlinks" className="text-gray-500 hover:text-gray-700">
					Backlinks
				</Link>
				<span className="text-gray-300">/</span>
				<span className="font-medium text-gray-900">Nieuw</span>
			</div>

			<BacklinkForm
				id={null}
				initial={{
					kind: "gastpost",
					campaign: "",
					sourceDraftId: "",
					platformName: "",
					backlinkUrl: "",
					targetUrl: "https://www.ondernemenindekempen.nl",
					anchorText: "",
					relAttribute: "unknown",
					placedAt: new Date().toISOString().slice(0, 10),
					status: "pending",
					performanceNotes: "",
					notes: "",
				}}
			/>
		</div>
	);
}
