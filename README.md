# Kingphord Unisex Marketplace

A web app for booking salons and independent hair professionals in Accra. Clients book from any phone without signing in, and pay at the visit. Salons, their staff, independent professionals and the admin sign in with a phone number and an SMS code.

## Run it on your computer

You need Node.js 22 and Postgres 14 or newer.

```
npm install
cp .env.example .env.local      # then fill in DATABASE_URL and APP_SECRET
set -a; . ./.env.local; set +a  # the database commands read these too
npm run db:migrate              # creates the tables
npm run db:seed                 # adds a made-up salon and professional
npm run dev                     # http://localhost:3000
```

Without `ARKESEL_API_KEY`, SMS messages, including sign-in codes, are printed in the terminal. With the sample data you can sign in as the salon owner (030 555 0100), Abena, who works there (024 555 0110), Adwoa, who works alone (055 555 0142), or the admin (020 555 0199).

## Test it

```
createdb kingphord_test
TEST_DATABASE_URL=postgres://localhost/kingphord_test npm test
```

The tests empty that database first. They include 20 people asking for the same time at once.

## Put it online

1. Create a Postgres database and set every value in `.env.example` on the host. `APP_URL` must be the real `https://` address.
2. Run `npm run db:migrate`. Don't run `db:seed`.
3. Add the first admin: `node scripts/add-admin.mjs +233XXXXXXXXX "Name"`.
4. Register the sender name with Arkesel and set `ARKESEL_API_KEY`. Nobody can sign in until SMS works.
The app sends reminders and retries failed messages by itself every minute while it runs. On a host that puts it to sleep, call `/api/cron` every five minutes with the header `Authorization: Bearer <CRON_SECRET>` instead.

Set `IP_HEADER` to the header your host fills in with the visitor's address. The limits on codes and bookings per connection rely on it.

## The test version on Render

`render.yaml` describes a free test version with made-up salons (`DEMO=1`): no SMS is sent, and sign-in codes for the sample people are filled in on screen. It turns off by itself once `ARKESEL_API_KEY` is set. Render deletes a free database after 30 days, and a free app sleeps when nobody uses it, so move both to paid plans, with an empty database and without `DEMO`, before real clients use it.

## Where things are

- `lib/slots.ts`: which times are free. `lib/salon.ts`: booking, moving and cancelling.
- `app/s`, `app/b`, `app/my-bookings`: client screens. `app/desk`: salons and professionals. `app/admin`: admin.
- `db`: the database, as numbered SQL files. Add a new file for each change, and never edit one that has been applied.

## How double booking is prevented

Every booking locks the professional's row, checks the time again, then saves. A database rule (`booking_no_overlap`) also refuses overlapping visits, whatever the app does.

## Not in this version

Online payment, booking for several people at once, reviews, and uploading photos.
