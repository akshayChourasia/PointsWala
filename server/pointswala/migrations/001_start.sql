-- One row per phone number. The same person can be a customer and own a shop.
create table people (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique check (phone ~ '^[6-9][0-9]{9}$'),
  name text not null default '',
  alerts_read_at timestamptz not null default to_timestamp(0),
  created_at timestamptz not null default now()
);

create table shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references people,
  name text not null,
  initials text not null,
  area text not null,
  walk_minutes int not null check (walk_minutes >= 0),
  category text not null check (category in ('grocery', 'cafe', 'pharmacy', 'salon', 'sweets', 'general')),
  tint text not null check (tint in ('indigo', 'pink', 'green', 'coral', 'amber', 'teal')),
  pin_salt bytea not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Removed staff stay, so old lines still say who added them. The owner has a row too.
create table staff (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops,
  name text not null,
  is_owner boolean not null default false,
  pin_mac bytea,
  -- Lets a counter phone check a PIN without signal. Never set for the owner.
  offline_check text check (not (is_owner and offline_check is not null)),
  created_at timestamptz not null default now(),
  removed_at timestamptz
);
create unique index staff_pin on staff (shop_id, pin_mac) where removed_at is null;
create unique index staff_name on staff (shop_id, lower(name)) where removed_at is null;
create unique index staff_owner on staff (shop_id) where is_owner;

-- A customer at a shop. Shops know a customer by this id, so two shops cannot match their lists by id.
create table wallets (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references people,
  shop_id uuid not null references shops,
  unique (person_id, shop_id),
  unique (id, shop_id)
);
create index wallets_shop on wallets (shop_id);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash bytea not null unique,
  person_id uuid not null references people,
  shop_id uuid references shops,
  -- The phone is left on the counter: only bills and discounts until the owner's PIN.
  locked boolean not null default false,
  operator_id uuid references staff,
  operator_at timestamptz,
  pin_fails int not null default 0,
  pin_fail_at timestamptz,
  pin_wait_until timestamptz,
  created_at timestamptz not null default now(),
  used_at timestamptz not null default now()
);

create table entries (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  wallet_id uuid not null,
  shop_id uuid not null,
  at timestamptz not null,
  created_at timestamptz not null,
  kind text not null check (kind in ('earn', 'redeem', 'adjust')),
  points int not null,
  bill int check (bill > 0),
  asked int,
  reason text,
  -- The line that this one takes back. A line can be taken back once.
  reverses uuid unique references entries,
  -- On the points earned from a bill with a discount: the discount's line.
  discount_id uuid unique references entries,
  by_name text not null,
  session_id uuid references sessions,
  -- Made on the phone, so a bill sent twice is added once.
  client_id text,
  foreign key (wallet_id, shop_id) references wallets (id, shop_id),
  unique (shop_id, client_id),
  check (kind = 'adjust' or (points > 0 and bill is not null)),
  check ((kind = 'redeem') = (asked is not null)),
  check ((kind = 'adjust') = (reason is not null and trim(reason) <> '')),
  check (reverses is null or kind = 'adjust'),
  check (discount_id is null or kind = 'earn')
);
create index entries_wallet on entries (wallet_id);
create index entries_shop on entries (shop_id, at);

create function ledger_is_final() returns trigger language plpgsql as $$
begin
  raise exception 'Ledger lines are never changed or removed. Add a correction instead.';
end $$;
create trigger ledger_is_final before update or delete on entries
  for each row execute function ledger_is_final();
create trigger ledger_is_final_truncate before truncate on entries
  for each statement execute function ledger_is_final();

create table redemptions (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references people,
  shop_id uuid not null references shops,
  wallet_id uuid not null,
  code text not null,
  asked int not null check (asked > 0),
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'expired', 'cancelled')),
  created_at timestamptz not null,
  expires_at timestamptz not null,
  bill int,
  applied int,
  earned int,
  foreign key (wallet_id, shop_id) references wallets (id, shop_id),
  check ((status = 'approved') = (bill is not null and applied is not null and earned is not null))
);
create unique index redemptions_one_waiting on redemptions (person_id) where status = 'waiting';
create unique index redemptions_waiting_code on redemptions (code) where status = 'waiting';
create index redemptions_code on redemptions (code, created_at);

create table issues (
  id uuid primary key default gen_random_uuid(),
  wallet_id uuid not null,
  shop_id uuid not null,
  type text not null check (type in ('missing', 'balance', 'redeem', 'other')),
  text text not null,
  created_at timestamptz not null,
  reply text,
  resolved_at timestamptz,
  foreign key (wallet_id, shop_id) references wallets (id, shop_id),
  check ((reply is null) = (resolved_at is null))
);
create index issues_wallet on issues (wallet_id);
create index issues_shop on issues (shop_id);

create table login_codes (
  id bigint generated always as identity primary key,
  phone text not null,
  code_mac bytea not null,
  ip text not null,
  tries int not null default 0,
  created_at timestamptz not null,
  used_at timestamptz
);
create index login_codes_phone on login_codes (phone, created_at);
create index login_codes_ip on login_codes (ip, created_at);
