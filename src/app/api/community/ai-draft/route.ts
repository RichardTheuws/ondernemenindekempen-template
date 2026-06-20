import { requireProfileSession } from "@/lib/community/auth";
import { CommunityError } from "@/lib/community/errors";
import { assertCommunityEnabled } from "@/lib/community/feature-flag";
import {
	applyRateLimit,
	assertValidOrigin,
	parseJson,
	toErrorResponse,
} from "@/lib/community/handler-utils";
/**
 * POST /api/community/ai-draft — genereer 3 opening-draft-voorstellen.
 *
 * Sprint 4a: **stub-implementatie** — echte Claude Haiku-integratie volgt in
 * Sprint 5 (PRD §10 Q5). Deze endpoint gebruikt een eenvoudig template om de
 * UI al te laten werken. Rate-limit is wel al actief (5/dag/user).
 *
 * Request shape:
 *   { categoryName: string, title?: string, brief?: string }
 *
 * Response shape:
 *   { suggestions: string[3] } — elk ~120 woorden, NL, neutraal register.
 *
 * Waarom nu al een stub?
 *   - UI kan meteen tegen echt endpoint testen.
 *   - Rate-limit leren kennen in productie.
 *   - Sprint 5 vervangt alleen de `generateTemplate`-functie (1-locatie-wissel).
 */
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const DRAFTS_PER_DAY = 5;

interface DraftRequest {
	categoryName?: string;
	title?: string;
	brief?: string;
}

export async function POST(request: Request) {
	try {
		assertValidOrigin(request);
		await assertCommunityEnabled();
		const user = await requireProfileSession();

		applyRateLimit({
			key: `ai_draft:${user.id}`,
			limit: DRAFTS_PER_DAY,
			windowMs: 24 * 60 * 60 * 1000,
			code: "E_FORUM_RATE_LIMIT",
		});

		const body = await parseJson<DraftRequest>(request);
		const brief = (body.brief ?? "").trim();
		if (brief.length < 5) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: {
					brief: "Geef een korte beschrijving van waar je over wilt schrijven (min. 5 tekens).",
				},
			});
		}
		const categoryName = (body.categoryName ?? "deze community").trim();
		const title = (body.title ?? "").trim();

		const suggestions = generateTemplate(categoryName, title, brief);
		return NextResponse.json({ suggestions });
	} catch (err) {
		return toErrorResponse(err);
	}
}

/**
 * Stub-generator. Sprint 5 vervangt dit door een Claude Haiku-call met
 * fixed-price contract (~€0.001/draft). De template-aanpak hier is bewust
 * saai en voorspelbaar — de user begrijpt meteen dat het een startpunt is.
 */
function generateTemplate(categoryName: string, title: string, brief: string): string[] {
	const prefix = title ? `Over "${title}": ` : "";
	return [
		`${prefix}${brief}. Ik merk dat veel ondernemers in ${categoryName} hier tegenaan lopen. Herkent iemand dit? Hoe ga jij hiermee om?`,
		`${prefix}Ik wil graag sparren over: ${brief}. Wat werkt voor jullie in de praktijk? Ik hoor graag concrete voorbeelden en valkuilen die je bent tegengekomen.`,
		`Vraag aan de ${categoryName}-community: ${brief}. Ik ben benieuwd naar jullie ervaringen — geen definitieve antwoorden nodig, een aanzet is al fijn.`,
	];
}
