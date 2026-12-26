/** Sends due reminders and retries every minute. Several copies of the app can do this at once safely. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || !process.env.DATABASE_URL) return;
  const { flush } = await import('./lib/sms');
  setInterval(() => flush(50).catch(e => console.error('Sending SMS failed', e)), 60_000).unref();
}
