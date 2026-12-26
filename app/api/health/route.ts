import { sql } from '@/lib/db';
export async function GET() { await sql`select 1`; return new Response('ok'); }
