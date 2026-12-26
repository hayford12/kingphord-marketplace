// Applies each file in db/ once, in order.
import postgres from 'postgres';
import { readdirSync, readFileSync } from 'node:fs';
const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice() {} });
await sql`create table if not exists migration (name text primary key, applied_at timestamptz not null default now())`;
const done = new Set((await sql`select name from migration`).map(r => r.name));
for (const f of readdirSync(new URL('../db/', import.meta.url)).filter(f => f.endsWith('.sql')).sort()) {
  if (done.has(f)) continue;
  await sql.begin(async tx => {
    await tx.unsafe(readFileSync(new URL('../db/' + f, import.meta.url), 'utf8'));
    await tx`insert into migration (name) values (${f})`;
  });
  console.log('applied', f);
}
await sql.end();
