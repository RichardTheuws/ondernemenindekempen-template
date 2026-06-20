/**
 * Single source-of-truth voor het verenigingen-domein (PRD activatie).
 * Zowel API-handlers/server-actions als UI-componenten importeren hieruit
 * om contract-drift te voorkomen (shared.md §API ↔ UI contract).
 */

/** Spiegelt de `section`-enum uit schema/associations.ts. */
export const ASSOCIATION_SECTIONS = [
	"koepel",
	"regionaal",
	"lokaal-nl",
	"lokaal-be",
	"bni",
	"jong",
	"vrouwen",
	"service",
	"toerisme",
	"winkeliers",
] as const;
export type AssociationSection = (typeof ASSOCIATION_SECTIONS)[number];

/** Nederlandse labels per sectie (UI). */
export const SECTION_LABELS: Record<AssociationSection, string> = {
	koepel: "Regionale koepelorganisatie",
	regionaal: "Regionale business club",
	"lokaal-nl": "Lokale ondernemersvereniging",
	"lokaal-be": "Lokale ondernemersvereniging (België)",
	bni: "BNI-chapter",
	jong: "Jonge ondernemers",
	vrouwen: "Vrouwennetwerk",
	service: "Serviceclub",
	toerisme: "Toerisme & recreatie",
	winkeliers: "Winkeliersvereniging",
};

/** Secties die als "regionaal/landelijk" (niet lokaal) gelden in het wervingsblok. */
export const REGIONAL_SECTIONS: readonly AssociationSection[] = ["koepel", "regionaal"];

export type MembershipStatus = "self_declared" | "confirmed" | "rejected";
export type MembershipSource = "member_self" | "association" | "admin";

/** Lid zoals getoond op een verenigingspagina (ledenlijst). */
export interface AssociationMember {
	businessId: number;
	businessName: string;
	businessSlug: string;
	logoUrl: string | null;
	status: MembershipStatus;
}

/** Lidmaatschap zoals getoond als badge op een bedrijfspagina. */
export interface BusinessMembership {
	associationId: number;
	associationName: string;
	associationSlug: string;
	section: AssociationSection;
	status: MembershipStatus;
}

/** Verenigingskaart in het wervingsblok op een gemeentepagina. */
export interface AssociationRecruitCard {
	id: number;
	slug: string;
	name: string;
	section: AssociationSection;
	logoUrl: string | null;
	memberCount: number;
	isPrimary: boolean;
}
