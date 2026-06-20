import { destroyProfileSession } from "@/lib/profile-auth";
import { redirect } from "next/navigation";

export async function POST() {
	await destroyProfileSession();
	redirect("/profiel/login");
}
