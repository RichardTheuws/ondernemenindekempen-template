"use server";

import { requireAdmin } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function createPressContact(formData: FormData) {
	await requireAdmin();
	const now = Math.floor(Date.now() / 1000);
	sqlite
		.prepare(
			`INSERT INTO press_contacts (organization, contact_name, type, email, phone, website, coverage_area, tier, notes, status, created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
		)
		.run(
			formData.get("organization"),
			formData.get("contact_name") || null,
			formData.get("type"),
			formData.get("email") || null,
			formData.get("phone") || null,
			formData.get("website") || null,
			formData.get("coverage_area") || null,
			Number(formData.get("tier")) || 3,
			formData.get("notes") || null,
			now,
			now,
		);
	revalidatePath("/admin/pers");
}

export async function updatePressContact(formData: FormData) {
	await requireAdmin();
	const id = Number(formData.get("id"));
	const now = Math.floor(Date.now() / 1000);
	sqlite
		.prepare(
			"UPDATE press_contacts SET organization = ?, contact_name = ?, type = ?, email = ?, phone = ?, website = ?, coverage_area = ?, tier = ?, notes = ?, status = ?, updated_at = ? WHERE id = ?",
		)
		.run(
			formData.get("organization"),
			formData.get("contact_name") || null,
			formData.get("type"),
			formData.get("email") || null,
			formData.get("phone") || null,
			formData.get("website") || null,
			formData.get("coverage_area") || null,
			Number(formData.get("tier")) || 3,
			formData.get("notes") || null,
			formData.get("status") || "active",
			now,
			id,
		);
	revalidatePath("/admin/pers");
}

export async function deletePressContact(formData: FormData) {
	await requireAdmin();
	const id = Number(formData.get("id"));
	sqlite.prepare("DELETE FROM press_sends WHERE press_contact_id = ?").run(id);
	sqlite.prepare("DELETE FROM press_contacts WHERE id = ?").run(id);
	revalidatePath("/admin/pers");
}

export async function updateSendStatus(formData: FormData) {
	await requireAdmin();
	const id = Number(formData.get("id"));
	const status = formData.get("status") as string;
	const responseNotes = formData.get("response_notes") as string | null;
	const publishedUrl = formData.get("published_url") as string | null;

	const updates: string[] = ["status = ?"];
	const params: (string | number | null)[] = [status];

	if (responseNotes !== null) {
		updates.push("response_notes = ?");
		params.push(responseNotes || null);
	}
	if (publishedUrl !== null) {
		updates.push("published_url = ?");
		params.push(publishedUrl || null);
	}
	params.push(id);

	sqlite.prepare(`UPDATE press_sends SET ${updates.join(", ")} WHERE id = ?`).run(...params);
	const releaseId = (
		sqlite.prepare("SELECT press_release_id FROM press_sends WHERE id = ?").get(id) as {
			press_release_id: number;
		}
	)?.press_release_id;
	if (releaseId) revalidatePath(`/admin/pers/releases/${releaseId}`);
	revalidatePath("/admin/pers");
}
