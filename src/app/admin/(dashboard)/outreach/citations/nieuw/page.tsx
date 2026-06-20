import type { Metadata } from "next";
import Link from "next/link";
import { CitationForm } from "../form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Nieuwe citation — Admin",
};

export default function NewCitationPage() {
	return (
		<div className="space-y-6">
			<div className="flex items-center gap-3 text-sm">
				<Link href="/admin/outreach" className="text-gray-500 hover:text-gray-700">
					Outreach
				</Link>
				<span className="text-gray-300">/</span>
				<Link href="/admin/outreach/citations" className="text-gray-500 hover:text-gray-700">
					Citations
				</Link>
				<span className="text-gray-300">/</span>
				<span className="font-medium text-gray-900">Nieuw</span>
			</div>

			<CitationForm
				id={null}
				initial={{
					platformName: "",
					platformUrl: "",
					submissionUrl: "",
					submissionMethod: "form",
					submittedData: "",
					status: "todo",
					submittedAt: "",
					acceptedAt: "",
					liveAt: "",
					resultingBacklinkId: "",
					notes: "",
				}}
			/>
		</div>
	);
}
