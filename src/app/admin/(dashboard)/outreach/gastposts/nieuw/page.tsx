import type { Metadata } from "next";
import Link from "next/link";
import { GastpostForm } from "../form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Nieuwe gastpost — Admin",
};

export default function NewGastpostPage() {
	return (
		<div className="space-y-6">
			<div className="flex items-center gap-3 text-sm">
				<Link href="/admin/outreach" className="text-gray-500 hover:text-gray-700">
					Outreach
				</Link>
				<span className="text-gray-300">/</span>
				<Link href="/admin/outreach/gastposts" className="text-gray-500 hover:text-gray-700">
					Gastposts
				</Link>
				<span className="text-gray-300">/</span>
				<span className="font-medium text-gray-900">Nieuw</span>
			</div>

			<GastpostForm
				id={null}
				revisionsCount={0}
				initial={{
					platformName: "",
					platformUrl: "",
					editorName: "",
					editorEmail: "",
					submissionUrl: "",
					articleTitle: "",
					articleExcerpt: "",
					articleBody: "",
					targetWordCount: "",
					anchorTextPlanned: "",
					status: "idea",
					pitchedAt: "",
					acceptedAt: "",
					publishedAt: "",
					publishedUrl: "",
					resultingBacklinkId: "",
					notes: "",
				}}
			/>
		</div>
	);
}
