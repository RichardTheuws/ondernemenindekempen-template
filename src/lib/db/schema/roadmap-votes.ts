import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { roadmapItems } from "./roadmap-items";

/**
 * Cookie-less vote ledger. `voterHash` is sha256(ip + ua + SURVEY_SALT),
 * same trick as page_views.session_hash but with a dedicated salt so roadmap
 * activity cannot be cross-joined with analytics. 1 vote per (item, hash) is
 * enforced at the DB level via a unique index.
 *
 * `voterEmailHash` is OPTIONAL and only set when the voter also submitted a
 * survey with the same email — lets us recognise the same human across devices
 * without storing plaintext email here.
 *
 * v1 only supports `up` votes; `down` is reserved for a future iteration.
 */
export const roadmapVotes = sqliteTable(
	"roadmap_votes",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		roadmapItemId: integer("roadmap_item_id")
			.notNull()
			.references(() => roadmapItems.id, { onDelete: "cascade" }),
		voteType: text("vote_type", { enum: ["up", "down"] })
			.notNull()
			.default("up"),
		voterHash: text("voter_hash").notNull(),
		voterEmailHash: text("voter_email_hash"),
		createdAt: integer("created_at", { mode: "timestamp" })
			.notNull()
			.$defaultFn(() => new Date()),
	},
	(table) => ({
		// One vote per anonymous device per item.
		uniqueVoterPerItem: uniqueIndex("idx_roadmap_votes_item_voter").on(
			table.roadmapItemId,
			table.voterHash,
		),
	}),
);
