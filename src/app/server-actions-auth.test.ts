// Elke server action is een open endpoint: wie het action-id kent, roept haar aan, ook zonder de pagina te openen.
// De middleware kijkt alleen naar de vorm van het cookie, dus elke action moet zelf de sessie controleren.
// Deze test leest alle "use server"-bestanden onder de admin en het profiel, en faalt als een geëxporteerde
// functie (of de lokale helper die ze aanroept) geen sessiecontrole doet. Aanleiding: pers, tags en categorieën
// deden dat niet (1.0.1).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const APP = path.join(__dirname);
const CONTROLE =
	/\b(requireAdmin|validateSession|validateProfileSession|requireProfileSession|requireModerator|requireTrustLevel)\s*\(/;
// Bewust open: inloggen, wachtwoord vergeten en zelf registreren werken juist zonder sessie.
const OPEN = [/\/login\/actions\.ts$/, /\/wachtwoord-vergeten\/actions\.ts$/];
const ONDER = [path.join("admin"), path.join("profiel")];

function bestanden(map: string): string[] {
	return fs.readdirSync(map, { withFileTypes: true }).flatMap((e) => {
		const p = path.join(map, e.name);
		if (e.isDirectory()) return bestanden(p);
		return /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
	});
}

/** Functienaam → body, voor alle functies (geëxporteerd of niet) in een bestand. */
function functies(bron: string): Map<string, { body: string; export: boolean }> {
	const uit = new Map<string, { body: string; export: boolean }>();
	const re = /(export\s+)?(?:async\s+)?function\s+(\w+)/g;
	const starts: [string, number, boolean][] = [];
	for (let m = re.exec(bron); m; m = re.exec(bron)) starts.push([m[2], m.index, !!m[1]]);
	starts.forEach(([naam, i, exp], k) => {
		uit.set(naam, {
			body: bron.slice(i, k + 1 < starts.length ? starts[k + 1][1] : bron.length),
			export: exp,
		});
	});
	return uit;
}

function gecontroleerd(
	naam: string,
	fns: Map<string, { body: string }>,
	gezien = new Set<string>(),
): boolean {
	const f = fns.get(naam);
	if (!f || gezien.has(naam)) return false;
	gezien.add(naam);
	const body = f.body.replace(/^[^{]*/, "");
	if (CONTROLE.test(body)) return true;
	return [...fns.keys()].some(
		(ander) =>
			ander !== naam &&
			new RegExp(`\\b${ander}\\s*\\(`).test(body) &&
			gecontroleerd(ander, fns, gezien),
	);
}

describe("server actions controleren de sessie", () => {
	const acties = ONDER.flatMap((d) => bestanden(path.join(APP, d)))
		.filter((p) => /^["']use server["']/m.test(fs.readFileSync(p, "utf8")))
		.filter((p) => !OPEN.some((re) => re.test(p)));

	it("vindt de actions (anders test deze test niets)", () => {
		expect(acties.length).toBeGreaterThan(20);
	});

	for (const p of acties) {
		it(path.relative(APP, p), () => {
			const fns = functies(fs.readFileSync(p, "utf8"));
			const zonder = [...fns]
				.filter(([, f]) => f.export)
				.map(([n]) => n)
				.filter((n) => !gecontroleerd(n, fns));
			expect(zonder, "geëxporteerd zonder sessiecontrole").toEqual([]);
		});
	}
});
