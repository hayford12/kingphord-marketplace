create extension if not exists btree_gist;

-- A salon, or one person working alone ('solo'). Both take bookings the same way.
create table business (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  kind text not null check (kind in ('salon','solo')),
  name text not null check (length(trim(name)) between 1 and 80),
  area text not null,
  address text not null default '',
  phone text not null default '',
  paused boolean not null default false,
  -- seven entries, Sunday first: [opens, closes] in minutes past midnight, or null when closed
  hours jsonb not null check (jsonb_typeof(hours) = 'array' and jsonb_array_length(hours) = 7),
  notice_hours int not null default 2 check (notice_hours between 0 and 168),
  ahead_days int not null default 30 check (ahead_days between 1 and 90),
  cancel_hours int not null default 4 check (cancel_hours between 0 and 168),
  -- only for 'solo'
  works_at text not null default 'place' check (works_at in ('client','place','both')),
  travel_gap int not null default 0 check (travel_gap between 0 and 240),
  travel_fee int not null default 0 check (travel_fee >= 0),
  travel_areas text not null default '',
  about text not null default '',
  -- when the admin saw this professional's Ghana Card and spoke to a past client
  checked_at timestamptz,
  photo text not null default '',
  created_at timestamptz not null default now(),
  check (kind = 'solo' or works_at = 'place')
);

create table service (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references business on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  category text not null,
  price int not null check (price > 0),           -- whole Ghana cedis
  minutes int not null check (minutes between 5 and 720),
  note text not null default '',
  active boolean not null default true,
  position int not null default 0
);
create index on service (business_id);

create table staff (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references business on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  job text not null default '',
  photo text not null default '',
  days int[] not null default '{1,2,3,4,5,6}',     -- 0 is Sunday
  from_min int not null default 540,
  to_min int not null default 1080,
  active boolean not null default true,
  position int not null default 0,
  check (from_min >= 0 and to_min <= 1440 and from_min < to_min)
);
create index on staff (business_id);

create table staff_service (
  staff_id uuid not null references staff on delete cascade,
  service_id uuid not null references service on delete cascade,
  primary key (staff_id, service_id)
);

create table booking (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,                      -- the secret in the client's booking link
  ip text not null default '',
  device text,                                     -- the browser that made it, for "My bookings"
  business_id uuid not null references business,
  service_id uuid references service on delete set null,
  staff_id uuid not null references staff,
  -- copied at booking time, so later edits never change what the client agreed to
  service_name text not null,
  price int not null,
  minutes int not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  travels boolean not null default false,
  address text not null default '',
  landmark text not null default '',
  client_name text not null,
  client_phone text not null default '',
  status text not null default 'booked' check (status in ('booked','done','missed','cancelled')),
  source text not null default 'client' check (source in ('client','desk')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- the last line of defence against double booking, whatever the app code does
  constraint booking_no_overlap exclude using gist
    (staff_id with =, tstzrange(starts_at, ends_at) with &&) where (status <> 'cancelled')
);
create index on booking (business_id, starts_at);
create index on booking (device);
create index on booking (client_phone);
create index on booking (ip, created_at);

create table time_off (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references staff on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text not null default '',
  check (ends_at > starts_at)
);
create index on time_off (staff_id, starts_at);

-- People who sign in. Clients never do.
create table member (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  name text not null,
  role text not null check (role in ('admin','owner','staff')),
  business_id uuid references business on delete cascade,
  staff_id uuid references staff on delete set null,
  created_at timestamptz not null default now(),
  check ((role = 'admin') = (business_id is null))
);

create table login_code (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  ip text not null default '',
  code_hash text not null,
  attempts int not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index on login_code (phone, created_at);
create index on login_code (ip, created_at);

create table session (
  token_hash text primary key,
  member_id uuid not null references member on delete cascade,
  expires_at timestamptz not null
);

-- Every SMS is written here in the same transaction as the booking, then sent.
create table sms (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references booking on delete cascade,
  kind text not null check (kind in ('confirm','moved','cancelled','reminder')),
  phone text not null,
  body text not null,
  send_after timestamptz not null default now(),
  sent_at timestamptz,
  dropped_at timestamptz,
  tries int not null default 0,
  error text
);
create index on sms (send_after) where sent_at is null and dropped_at is null;
