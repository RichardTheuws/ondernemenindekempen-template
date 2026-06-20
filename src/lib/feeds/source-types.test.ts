import { describe, expect, it } from "vitest";
import { SOURCE_TYPES, SOURCE_TYPE_LABELS, classifySource } from "./source-types";

describe("classifySource", () => {
	it("maps entity_type=gemeente directly", () => {
		expect(classifySource("gemeente", "Gemeente Bladel")).toBe("gemeente");
		// Entity type wins over name hints
		expect(classifySource("gemeente", "Provincie Noord-Brabant")).toBe("gemeente");
	});

	it("maps entity_type=association to vereniging", () => {
		expect(classifySource("association", "Metal Business Club")).toBe("vereniging");
	});

	it("recognises government sources by name when entity_type is null", () => {
		expect(classifySource(null, "Provincie Noord-Brabant")).toBe("overheid");
		expect(classifySource(null, "Rijksoverheid Persberichten")).toBe("overheid");
		expect(classifySource(null, "KVK Nieuws")).toBe("overheid");
	});

	it("recognises regional sources by name", () => {
		expect(classifySource(null, "Omroep Brabant")).toBe("regionaal");
		expect(classifySource("business", "Brainport Eindhoven")).toBe("regionaal");
	});

	it("recognises sectoral sources by name", () => {
		expect(classifySource(null, "Bouw & Techniek Magazine")).toBe("sectoraal");
		expect(classifySource(null, "Horeca Update")).toBe("sectoraal");
	});

	it("falls back to algemeen when nothing matches", () => {
		expect(classifySource(null, "Random Newsletter")).toBe("algemeen");
		expect(classifySource("business", "Bakkerij Jansen")).toBe("algemeen");
		expect(classifySource(null, null)).toBe("algemeen");
		expect(classifySource(undefined, undefined)).toBe("algemeen");
	});

	it("classifies NOS Economie as algemeen (general feed without entity_type)", () => {
		// 22 nieuwe algemene feeds in v1.17.0 hebben entity_type = null en
		// passen niet bij overheid/regionaal/sectoraal hints — vallen terug
		// op algemeen via de /nieuws categorie-filter.
		expect(classifySource(null, "NOS Economie")).toBe("algemeen");
	});

	it("exposes a label for every type", () => {
		for (const type of SOURCE_TYPES) {
			expect(SOURCE_TYPE_LABELS[type]).toBeTruthy();
		}
	});
});
