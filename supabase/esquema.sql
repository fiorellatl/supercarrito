-- Listaza: lo que hay que crear en Supabase (SQL Editor → pegar → Run).
-- Una fila por persona con sus listas guardadas. Cada quien lee y escribe solo
-- la suya: la clave pública del navegador no alcanza para ver las de otros.

create table if not exists public.listas_de_usuario (
  usuario uuid primary key default auth.uid() references auth.users on delete cascade,
  listas jsonb not null default '[]'::jsonb,
  actualizada timestamptz not null default now()
);

alter table public.listas_de_usuario enable row level security;

drop policy if exists "cada quien ve sus listas" on public.listas_de_usuario;
create policy "cada quien ve sus listas" on public.listas_de_usuario
  for select using (auth.uid() = usuario);

drop policy if exists "cada quien crea sus listas" on public.listas_de_usuario;
create policy "cada quien crea sus listas" on public.listas_de_usuario
  for insert with check (auth.uid() = usuario);

drop policy if exists "cada quien cambia sus listas" on public.listas_de_usuario;
create policy "cada quien cambia sus listas" on public.listas_de_usuario
  for update using (auth.uid() = usuario) with check (auth.uid() = usuario);

-- Además, en el panel de Supabase:
-- 1. (Cuando haya dominio y Resend) Authentication → SMTP: el de Resend, y
--    luego NEXT_PUBLIC_CUENTA_CORREO=1 en netlify.toml. Sin SMTP propio Supabase
--    no deja editar plantillas y solo manda correos al equipo del proyecto.
--    Authentication → Emails → «Confirm signup» y «Magic Link»: el cuerpo de las dos debe incluir {{ .Token }}
--    (el código de 6 dígitos), por ejemplo: «Tu código de Listaza es {{ .Token }}».
--    Para mandar más de unos pocos correos por hora, conectar un SMTP (Resend).
-- 2. Authentication → Sign In / Providers → Google: activado, con el Client ID y
--    el Secret de Google Cloud (pantalla de consentimiento «Listaza»). Luego, en
--    netlify.toml, NEXT_PUBLIC_CUENTA_GOOGLE=1 para mostrar el botón.
-- 3. Authentication → URL Configuration: Site URL https://listaza.netlify.app y,
--    en Redirect URLs, https://listaza.netlify.app y https://deploy-preview-*--listaza.netlify.app
-- 4. NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_KEY (la «publishable key»)
--    van en netlify.toml. Sin ellas, Listaza funciona igual y no ofrece cuenta.
