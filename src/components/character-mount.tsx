import Character from "./character";

/**
 * Server component wrapper that reads the build-time feature flag and only
 * renders the character when it is enabled. Keeps the flag logic server-side
 * so no extra JS is shipped when the flag is off.
 */
export default function CharacterMount() {
	if (process.env.NEXT_PUBLIC_CHARACTER_ENABLED !== "1") return null;
	return <Character />;
}
