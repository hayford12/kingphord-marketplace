import { redirect } from 'next/navigation';
import { homeOf, needDesk } from '@/lib/auth';
import { businessById } from '@/lib/salon';
export default async function Desk() { const m = await needDesk(); redirect(homeOf(m, (await businessById(m.businessId))?.kind === 'solo')); }
