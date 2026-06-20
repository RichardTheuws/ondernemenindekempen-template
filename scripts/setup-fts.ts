import Database from "better-sqlite3";

const databaseUrl = process.env.DATABASE_URL ?? "./data/oidk.db";
const sqlite = new Database(databaseUrl);

console.log("Setting up FTS5 full-text search...");

// Drop existing FTS table if it exists
sqlite.exec("DROP TABLE IF EXISTS businesses_fts;");

// Create FTS5 virtual table
sqlite.exec(`
  CREATE VIRTUAL TABLE businesses_fts USING fts5(
    name,
    short_description,
    long_description,
    tag_names,
    content='',
    tokenize='unicode61 remove_diacritics 2'
  );
`);

// Populate FTS table from businesses + their tags
const rows = sqlite
	.prepare(`
    SELECT
      b.id,
      b.name,
      COALESCE(b.short_description, '') as short_description,
      COALESCE(b.long_description, '') as long_description,
      COALESCE(b.city, '') || ' ' || COALESCE(cat_agg.names, '') || ' ' || COALESCE(tag_agg.names, '') as tag_names
    FROM businesses b
    LEFT JOIN (
      SELECT bc.business_id, GROUP_CONCAT(c.name, ' ') as names
      FROM business_categories bc
      JOIN categories c ON bc.category_id = c.id
      GROUP BY bc.business_id
    ) cat_agg ON b.id = cat_agg.business_id
    LEFT JOIN (
      SELECT bt.business_id, GROUP_CONCAT(t.name, ' ') as names
      FROM business_tags bt
      JOIN tags t ON bt.tag_id = t.id
      GROUP BY bt.business_id
    ) tag_agg ON b.id = tag_agg.business_id
    WHERE b.status = 'active'
  `)
	.all() as Array<{
	id: number;
	name: string;
	short_description: string;
	long_description: string;
	tag_names: string;
}>;

const insertStmt = sqlite.prepare(
	"INSERT INTO businesses_fts(rowid, name, short_description, long_description, tag_names) VALUES (?, ?, ?, ?, ?)",
);

const insertAll = sqlite.transaction(() => {
	for (const row of rows) {
		insertStmt.run(row.id, row.name, row.short_description, row.long_description, row.tag_names);
	}
});

insertAll();

console.log(`Indexed ${rows.length} businesses in FTS5`);
sqlite.close();
console.log("FTS5 setup complete!");
