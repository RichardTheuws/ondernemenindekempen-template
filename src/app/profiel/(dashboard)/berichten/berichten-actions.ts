"use server";

import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import { revalidatePath } from "next/cache";

export async function deleteConversation(conversationId: number) {
	const user = await validateProfileSession();
	if (!user) throw new Error("Niet geautoriseerd");

	// Verify user is a participant
	const conv = sqlite
		.prepare(
			"SELECT id FROM conversations WHERE id = ? AND (participant_one = ? OR participant_two = ?)",
		)
		.get(conversationId, user.id, user.id) as { id: number } | undefined;
	if (!conv) throw new Error("Gesprek niet gevonden");

	// Delete conversation — CASCADE removes all conversation_messages
	sqlite.prepare("DELETE FROM conversations WHERE id = ?").run(conversationId);

	revalidatePath("/profiel/berichten");
}
