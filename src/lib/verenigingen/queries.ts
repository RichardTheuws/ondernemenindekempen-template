import { db } from "@/lib/db";
import {
	events,
	associationGemeenten,
	associations,
	businessAssociations,
	businesses,
} from "@/lib/db/schema";
import { and, asc, eq, isNull, ne, sql } from "drizzle-orm";
import type {
	AssociationMember,
	AssociationRecruitCard,
	AssociationSection,
	BusinessMembership,
} from "./types";

/** Eén actieve vereniging op slug (null als niet gevonden / gearchiveerd-check doet caller). */
export function getAssociationBySlug(slug: string) {
	return db.select().from(associations).where(eq(associations.slug, slug)).get();
}

/** Aankomende, gepubliceerde events van een vereniging — chronologisch. */
export function getAssociationUpcomingEvents(associationId: number, limit = 6) {
	const nowTs = Math.floor(Date.now() / 1000);
	return db
		.select()
		.from(events)
		.where(
			and(
				eq(events.entityType, "association"),
				eq(events.entityId, associationId),
				eq(events.status, "published"),
				sql`${events.startDate} >= ${nowTs}`,
			),
		)
		.orderBy(asc(events.startDate))
		.limit(limit)
		.all();
}

export interface UpcomingAssociationEvent {
	id: number;
	title: string;
	slug: string;
	startDate: Date;
	location: string | null;
	eventType: string | null;
	associationName: string;
	associationSlug: string;
}

/**
 * Aankomende, gepubliceerde events over álle actieve verenigingen heen —
 * voor de "Binnenkort in de regio"-strip op het overzicht. Chronologisch.
 */
export function getUpcomingAssociationEvents(limit = 5): UpcomingAssociationEvent[] {
	const nowTs = Math.floor(Date.now() / 1000);
	const rows = db
		.select({
			id: events.id,
			title: events.title,
			slug: events.slug,
			startDate: events.startDate,
			location: events.location,
			eventType: events.eventType,
			associationName: associations.name,
			associationSlug: associations.slug,
		})
		.from(events)
		.innerJoin(
			associations,
			and(eq(events.entityId, associations.id), eq(associations.status, "active")),
		)
		.where(
			and(
				eq(events.entityType, "association"),
				eq(events.status, "published"),
				sql`${events.startDate} >= ${nowTs}`,
			),
		)
		.orderBy(asc(events.startDate))
		.limit(limit)
		.all();
	return rows as UpcomingAssociationEvent[];
}

/**
 * Agenda-aggregaten voor het stat-blok op het overzicht: hoeveel verenigingen
 * een live agenda hebben en hoeveel aankomende activiteiten er in totaal zijn.
 */
export function getAssociationAgendaStats(): {
	associationsWithEvents: number;
	totalUpcomingEvents: number;
} {
	const nowTs = Math.floor(Date.now() / 1000);
	const row = db
		.select({
			associationsWithEvents: sql<number>`count(distinct ${events.entityId})`,
			totalUpcomingEvents: sql<number>`count(*)`,
		})
		.from(events)
		.innerJoin(
			associations,
			and(eq(events.entityId, associations.id), eq(associations.status, "active")),
		)
		.where(
			and(
				eq(events.entityType, "association"),
				eq(events.status, "published"),
				sql`${events.startDate} >= ${nowTs}`,
			),
		)
		.get();
	return {
		associationsWithEvents: row?.associationsWithEvents ?? 0,
		totalUpcomingEvents: row?.totalUpcomingEvents ?? 0,
	};
}

/**
 * Leden-in-de-gids van een vereniging (ledengraaf). Toont bevestigde leden
 * eerst, daarna zelf-opgegeven. Afgewezen + soft-deleted vallen weg, en alleen
 * actieve bedrijven tellen mee.
 */
export function getAssociationMembers(associationId: number): AssociationMember[] {
	const rows = db
		.select({
			businessId: businesses.id,
			businessName: businesses.name,
			businessSlug: businesses.slug,
			logoUrl: businesses.logoUrl,
			status: businessAssociations.status,
		})
		.from(businessAssociations)
		.innerJoin(businesses, eq(businessAssociations.businessId, businesses.id))
		.where(
			and(
				eq(businessAssociations.associationId, associationId),
				isNull(businessAssociations.deletedAt),
				ne(businessAssociations.status, "rejected"),
				eq(businesses.status, "active"),
			),
		)
		.orderBy(
			sql`CASE WHEN ${businessAssociations.status} = 'confirmed' THEN 0 ELSE 1 END`,
			asc(businesses.name),
		)
		.all();
	return rows as AssociationMember[];
}

/**
 * Lidmaatschappen van een bedrijf (badge op de bedrijfspagina + beheer-UI).
 * Alleen actieve verenigingen, niet-afgewezen, niet soft-deleted. Bevestigd eerst.
 */
export function getBusinessMemberships(businessId: number): BusinessMembership[] {
	const rows = db
		.select({
			associationId: associations.id,
			associationName: associations.name,
			associationSlug: associations.slug,
			section: associations.section,
			status: businessAssociations.status,
		})
		.from(businessAssociations)
		.innerJoin(associations, eq(businessAssociations.associationId, associations.id))
		.where(
			and(
				eq(businessAssociations.businessId, businessId),
				isNull(businessAssociations.deletedAt),
				ne(businessAssociations.status, "rejected"),
				eq(associations.status, "active"),
			),
		)
		.orderBy(
			sql`CASE WHEN ${businessAssociations.status} = 'confirmed' THEN 0 ELSE 1 END`,
			asc(associations.name),
		)
		.all();
	return rows as BusinessMembership[];
}

/** Actieve verenigingen voor de keuze-dropdown in de beheer-UI (gesorteerd op naam). */
export function getSelectableAssociations(): Array<{
	id: number;
	name: string;
	section: AssociationSection;
}> {
	return db
		.select({ id: associations.id, name: associations.name, section: associations.section })
		.from(associations)
		.where(eq(associations.status, "active"))
		.orderBy(asc(associations.name))
		.all() as Array<{ id: number; name: string; section: AssociationSection }>;
}

/**
 * Verenigingen die in een gemeente actief zijn — voor het wervingsblok op
 * /regio/[gemeente] (F3). Gesorteerd op naam; memberCount per kaart. De caller
 * splitst op `isPrimary` (lokaal) vs niet (regionaal/landelijk).
 */
export function getRecruitAssociationsForGemeente(gemeenteSlug: string): AssociationRecruitCard[] {
	const rows = db
		.select({
			id: associations.id,
			slug: associations.slug,
			name: associations.name,
			section: associations.section,
			logoUrl: associations.logoUrl,
			isPrimary: associationGemeenten.isPrimary,
		})
		.from(associationGemeenten)
		.innerJoin(associations, eq(associationGemeenten.associationId, associations.id))
		.where(
			and(eq(associationGemeenten.gemeenteSlug, gemeenteSlug), eq(associations.status, "active")),
		)
		.orderBy(asc(associations.name))
		.all();
	return rows.map((r) => ({
		...r,
		section: r.section as AssociationSection,
		memberCount: getAssociationMemberCount(r.id),
	}));
}

/** Aantal zichtbare leden (bevestigd + zelf-opgegeven) van een vereniging. */
export function getAssociationMemberCount(associationId: number): number {
	const row = db
		.select({ c: sql<number>`count(*)` })
		.from(businessAssociations)
		.innerJoin(businesses, eq(businessAssociations.businessId, businesses.id))
		.where(
			and(
				eq(businessAssociations.associationId, associationId),
				isNull(businessAssociations.deletedAt),
				ne(businessAssociations.status, "rejected"),
				eq(businesses.status, "active"),
			),
		)
		.get();
	return row?.c ?? 0;
}
