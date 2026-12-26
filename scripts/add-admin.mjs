// The first admin has to come from outside the app: node scripts/add-admin.mjs +233241234567 "Name"
import postgres from 'postgres';
const [phone, name] = process.argv.slice(2);
if (!/^\+233\d{9}$/.test(phone ?? '') || !name) { console.error('Usage: node scripts/add-admin.mjs +233XXXXXXXXX "Name"'); process.exit(1); }
const sql = postgres(process.env.DATABASE_URL, { max: 1 });
await sql`insert into member (phone, name, role) values (${phone}, ${name}, 'admin')`;
await sql.end();
console.log(`${name} can now sign in with ${phone}.`);
