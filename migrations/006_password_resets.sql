-- 006: "Forgot password" by email. Only a hash of each link's token is stored; links expire
-- after an hour and work once.
create table if not exists password_resets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at    timestamptz
);
create index if not exists password_resets_user_idx on password_resets (user_id, created_at desc);
