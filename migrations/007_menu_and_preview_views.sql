-- 007: the café's menu, and how often a café preview link was opened.

-- Menu items a café shows to its customers (on its café page and inside their card).
-- Prices are in the café's currency, in minor units (cents / kuruş), like everywhere else.
create table if not exists menu_items (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references businesses (id) on delete cascade,
  section       text not null default '' check (char_length(section) <= 40),
  name          text not null check (char_length(name) between 1 and 80),
  description   text check (description is null or char_length(description) <= 200),
  price_minor   integer check (price_minor is null or (price_minor >= 0 and price_minor <= 100000000)),
  is_available  boolean not null default true,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists menu_items_business_idx on menu_items (business_id, sort_order);

-- Preview links: opens by the café owner (not by the admin, not by link-preview robots).
alter table businesses add column if not exists preview_views integer not null default 0;
alter table businesses add column if not exists preview_last_viewed_at timestamptz;
