import type { Hours } from './slots';
export type Business = {
  id: string; slug: string; kind: 'salon' | 'solo'; name: string; area: string; address: string; phone: string; paused: boolean;
  hours: Hours; noticeHours: number; aheadDays: number; cancelHours: number; worksAt: 'client' | 'place' | 'both';
  travelGap: number; travelFee: number; travelAreas: string; about: string; photo: string; checkedAt: Date | null;
};
export type Service = { id: string; businessId: string; name: string; category: string; price: number; minutes: number; note: string; active: boolean };
export type Staff = {
  id: string; businessId: string; name: string; job: string; photo: string; days: number[]; fromMin: number; toMin: number; active: boolean; does: string[];
};
export type Booking = {
  id: string; token: string; businessId: string; serviceId: string | null; staffId: string; serviceName: string; price: number; minutes: number;
  startsAt: Date; endsAt: Date; travels: boolean; address: string; landmark: string; clientName: string; clientPhone: string;
  status: 'booked' | 'done' | 'missed' | 'cancelled'; source: 'client' | 'desk';
};
export type BookingRow = Booking & { staffName: string; staffPhoto: string; businessName: string; businessSlug: string; kind: Business['kind'] };
export type Member = { id: string; phone: string; name: string; role: 'admin' | 'owner' | 'staff'; businessId: string | null; staffId: string | null };
export const CATEGORIES = ['Cuts', 'Braids and locs', 'Wash and care', 'Nails and beauty', 'Other'];
