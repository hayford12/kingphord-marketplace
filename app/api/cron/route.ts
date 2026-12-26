// Sends reminders and anything that failed the first time. Call it every five minutes.
import { digest, same } from '@/lib/secret';
import { flush } from '@/lib/sms';
export async function GET(req: Request) {
  const s = process.env.CRON_SECRET;
  if (!s || !same(digest(req.headers.get('authorization') ?? ''), digest(`Bearer ${s}`))) return new Response('No', { status: 401 });
  return Response.json(await flush(100));
}
