import SurveyWizard from "@/components/survey-wizard";
import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import type { Survey } from "@/lib/roadmap/survey-types";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

// Page leest cookies() + headers() (via fetchSurvey) en mag dus niet
// statisch geprerendert worden — anders DYNAMIC_SERVER_USAGE → catch in
// fetchSurvey → notFound() → 404 op eerste fresh request.
export const dynamic = "force-dynamic";

const description =
	"Help de koers van Ondernemen in de Kempen bepalen — 9 korte vragen, rond de 2 minuten, anoniem tenzij je zelf een e-mailadres achterlaat.";

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}): Promise<Metadata> {
	const { slug } = await params;
	return {
		title: "Vragenlijst — jouw stem telt",
		description,
		alternates: { canonical: `/survey/${slug}` },
		robots: { index: false, follow: false },
		openGraph: {
			title: "Vragenlijst — Ondernemen in de Kempen",
			description,
			url: `${SITE_URL}/survey/${slug}`,
			type: "website",
			siteName: "Ondernemen in de Kempen",
			locale: "nl_NL",
		},
	};
}

type ApiOption =
	| string
	| { key?: string; label?: string; text?: string; value?: string; help?: string };

// API returns `options` as one of:
//   - array of strings (single_choice / multi_choice / ranking)
//   - array of {key,label,...} objects (richer single/multi choice)
//   - object {min, max, minLabel, maxLabel} for likert
//   - object {maxChars: N} for open_text
//   - null for email and similar typeless questions
type ApiOptions = ApiOption[] | Record<string, unknown> | null;

interface ApiQuestion {
	id: number;
	position: number;
	type: string;
	text: string;
	required: boolean;
	options: ApiOptions;
	helpText: string | null;
	maxChoices?: number;
	likertLabels?: string[];
	maxChars?: number;
	emailValidated?: boolean;
}

function normaliseOptions(
	raw: ApiOptions,
): Array<{ key: string; label: string; help?: string }> | undefined {
	if (!Array.isArray(raw)) return undefined;
	return raw.map((opt, idx) => {
		if (typeof opt === "string") {
			return { key: `opt${idx}`, label: opt };
		}
		const label = opt.label ?? opt.text ?? opt.value ?? `Optie ${idx + 1}`;
		const key = opt.key ?? opt.value ?? `opt${idx}`;
		return opt.help ? { key, label, help: opt.help } : { key, label };
	});
}

function extractLikertLabels(raw: ApiOptions): string[] | undefined {
	if (!raw || Array.isArray(raw) || typeof raw !== "object") return undefined;
	const min = typeof raw.min === "number" ? raw.min : 1;
	const max = typeof raw.max === "number" ? raw.max : 5;
	const minLabel = typeof raw.minLabel === "string" ? raw.minLabel : "";
	const maxLabel = typeof raw.maxLabel === "string" ? raw.maxLabel : "";
	const labels: string[] = [];
	for (let i = min; i <= max; i++) {
		if (i === min) labels.push(minLabel || String(i));
		else if (i === max) labels.push(maxLabel || String(i));
		else labels.push(String(i));
	}
	return labels;
}

function extractMaxChars(raw: ApiOptions): number | undefined {
	if (!raw || Array.isArray(raw) || typeof raw !== "object") return undefined;
	return typeof raw.maxChars === "number" ? raw.maxChars : undefined;
}

function extractMaxChoices(raw: ApiOptions): number | undefined {
	if (!raw || Array.isArray(raw) || typeof raw !== "object") return undefined;
	return typeof raw.maxChoices === "number" ? raw.maxChoices : undefined;
}

interface ApiSurveyResponse {
	survey: {
		slug: string;
		title: string;
		description: string;
	};
	questions: ApiQuestion[];
}

/**
 * Map the API's question row shape onto our UI shape. Unknown/invalid types
 * are skipped rather than throwing — defensive in case the API evolves.
 */
function mapSurvey(api: ApiSurveyResponse): Survey {
	const validTypes = new Set([
		"single_choice",
		"multi_choice",
		"ranking",
		"likert",
		"open_text",
		"email",
	]);
	const questions = api.questions
		.filter((q) => validTypes.has(q.type))
		.map((q) => ({
			key: `q${q.id}`,
			type: q.type as Survey["questions"][number]["type"],
			title: q.text,
			description: q.helpText ?? undefined,
			required: q.required,
			options: normaliseOptions(q.options),
			maxChoices: q.maxChoices ?? extractMaxChoices(q.options),
			likertLabels: q.likertLabels ?? extractLikertLabels(q.options),
			maxChars: q.maxChars ?? extractMaxChars(q.options),
			emailValidated: q.emailValidated,
		}));

	return {
		slug: api.survey.slug,
		title: api.survey.title,
		introduction: api.survey.description,
		questions,
	};
}

async function fetchSurvey(slug: string): Promise<Survey | null> {
	try {
		const h = await headers();
		const host = h.get("host") ?? "www.ondernemenindekempen.nl";
		const proto = host.startsWith("localhost") ? "http" : "https";
		const res = await fetch(`${proto}://${host}/api/surveys/${encodeURIComponent(slug)}`, {
			cache: "no-store",
		});
		if (!res.ok) {
			console.warn(`[survey] fetch failed for ${slug}: HTTP ${res.status}`);
			return null;
		}
		const data = (await res.json()) as ApiSurveyResponse;
		return mapSurvey(data);
	} catch (err) {
		console.error(`[survey] fetch/map threw for ${slug}:`, err);
		return null;
	}
}

export default async function SurveySlugPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	await trackPageView(`/survey/${slug}`);

	// Has the visitor already submitted this survey in this browser? We use a
	// soft cookie ("oidk_survey_done") — this is a UX nudge, not a hard block.
	const cookieStore = await cookies();
	const completed = cookieStore.get("oidk_survey_done")?.value === slug;

	const survey = await fetchSurvey(slug);

	if (!survey) {
		// Survey routes are soft-404 when the API returns nothing; fall back to
		// notFound() so Next renders the Dutch 404 page.
		notFound();
	}

	return (
		<div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
			<div className="flex items-center gap-2 text-gray-500 text-sm">
				<span aria-hidden="true">🗒️</span>
				<span>Anoniem, {survey.questions.length} vragen</span>
			</div>
			<h1 className="mt-2 font-bold text-3xl text-[#1A202C] tracking-tight">{survey.title}</h1>
			<p className="mt-3 text-gray-700">{survey.introduction}</p>

			{completed ? (
				<div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-800 text-sm">
					<p className="font-medium">Je hebt deze vragenlijst al ingevuld — bedankt!</p>
					<p className="mt-1">
						Je kunt hem nog een keer invullen als je dat wilt, maar we tellen dezelfde antwoorden
						maar één keer mee.{" "}
						<Link href="/roadmap" className="underline underline-offset-2">
							Bekijk de roadmap
						</Link>
						.
					</p>
				</div>
			) : null}

			<div className="mt-8">
				<SurveyWizard survey={survey} />
			</div>
		</div>
	);
}
