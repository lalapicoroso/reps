-- Reps · 02/12/2026
-- Pegalo en Supabase → SQL Editor → Run. Se puede correr más de una vez sin problema.

-- 1) Notas técnicas de cada ejercicio
alter table ejercicios add column if not exists notas text;

-- 2) Peso y medidas del alumno (un registro por día)
create table if not exists medidas (
  id         bigint generated always as identity primary key,
  alumno_id  bigint not null references alumnos(id) on delete cascade,
  fecha      date   not null default current_date,
  peso       numeric(5,1),
  cintura    numeric(5,1),
  cadera     numeric(5,1),
  brazos     numeric(5,1),
  muslos     numeric(5,1),
  created_at timestamptz not null default now(),
  unique (alumno_id, fecha)
);

alter table medidas enable row level security;

-- Mismo criterio que el resto de las tablas: solo entra quien inició sesión
drop policy if exists "medidas: usuarios con sesión" on medidas;
create policy "medidas: usuarios con sesión" on medidas
  for all to authenticated using (true) with check (true);
