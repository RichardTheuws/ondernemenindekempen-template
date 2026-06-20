import { validateSession } from "@/lib/auth";
import { validateProfileSession } from "@/lib/profile-auth";

export async function GET() {
	const [admin, profile] = await Promise.all([
		validateSession().catch(() => null),
		validateProfileSession().catch(() => null),
	]);

	return Response.json({
		isAdmin: !!admin,
		isProfileUser: !!profile,
		profileName: profile?.name ?? null,
	});
}
