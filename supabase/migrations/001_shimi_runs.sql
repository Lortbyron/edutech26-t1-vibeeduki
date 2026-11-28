-- SHIMI lean persistence (contract §Persistencia, "alternativa de menor riesgo": una fila JSONB por run, con versión).
-- Acceso solo con service role desde el servidor: RLS activado y sin políticas → anon/authenticated no ven nada.
create table if not exists public.shimi_runs (
  run_id text primary key,
  version integer not null,
  status text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.shimi_idem (
  idempotency_key text primary key,
  run_id text not null references public.shimi_runs(run_id),
  created_at timestamptz not null default now()
);
alter table public.shimi_runs enable row level security;
alter table public.shimi_idem enable row level security;
create index if not exists shimi_idem_run_id_idx on public.shimi_idem(run_id);
revoke all on public.shimi_runs, public.shimi_idem from anon, authenticated;
