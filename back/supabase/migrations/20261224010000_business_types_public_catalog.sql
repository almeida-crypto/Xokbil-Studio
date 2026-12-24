-- Tipos de negocio (taller o tienda), productos para reventa, costos por prenda y catálogo público.
-- Es compatible con la web publicada: los parámetros nuevos tienen valor por omisión.

-- 1) Tipo de negocio -------------------------------------------------------------------------
alter table public.workshops
  add column kind text not null default 'maker' check (kind in ('maker', 'reseller'));

drop function public.create_workshop(text);
drop function workshop_private.create_workshop(text);

create function workshop_private.create_workshop(p_name text, p_kind text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  clean_name text := btrim(coalesce(p_name, ''));
  base_slug text;
  candidate text;
  created_count integer;
  new_workshop uuid;
  attempt integer := 0;
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Inicia sesión para registrar tu negocio.';
  end if;
  if char_length(clean_name) < 2 or char_length(clean_name) > 100 then
    raise exception using errcode = '22023', message = 'Escribe un nombre de 2 a 100 caracteres.';
  end if;
  if p_kind is null or p_kind not in ('maker', 'reseller') then
    raise exception using errcode = '22023', message = 'Elige si tu negocio fabrica o revende guayaberas.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('xokbil_create_workshop:' || actor::text, 0));

  select count(*) into created_count
  from workshop_private.workshop_creations
  where created_by = actor;

  if created_count >= 3 then
    raise exception using errcode = '22023', message = 'Cada cuenta puede crear como máximo 3 negocios.';
  end if;

  base_slug := translate(
    lower(clean_name),
    'áéíóúüñàèìòùâêîôûäëïöüç',
    'aeiouunaeiouaeiouaeiouc'
  );
  base_slug := regexp_replace(base_slug, '[^a-z0-9]+', '-', 'g');
  base_slug := btrim(left(btrim(base_slug, '-'), 48), '-');
  if base_slug = '' then
    base_slug := 'taller';
  end if;

  loop
    attempt := attempt + 1;
    if attempt = 1 then
      candidate := base_slug;
    else
      candidate := base_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
    end if;

    begin
      insert into public.workshops (slug, name, kind)
      values (candidate, clean_name, p_kind)
      returning id into new_workshop;
      exit;
    exception when unique_violation then
      if attempt >= 10 then
        raise exception using errcode = '22023', message = 'No pudimos generar un identificador único. Intenta con otro nombre.';
      end if;
    end;
  end loop;

  insert into workshop_private.workshop_creations (workshop_id, created_by)
  values (new_workshop, actor);

  insert into public.workshop_members (workshop_id, user_id, role)
  values (new_workshop, actor, 'admin');

  return new_workshop;
end;
$$;

create function public.create_workshop(p_name text, p_kind text default 'maker')
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select workshop_private.create_workshop(p_name, p_kind);
$$;

revoke all on function workshop_private.create_workshop(text, text), public.create_workshop(text, text)
  from public, anon, authenticated;
grant execute on function workshop_private.create_workshop(text, text), public.create_workshop(text, text)
  to authenticated;

-- 2) Productos: tela del inventario o tela descrita a mano, datos de catálogo y foto ----------
alter table public.finished_garments
  alter column fabric_id drop not null,
  add column fabric_name text check (char_length(btrim(fabric_name)) between 1 and 60),
  add column color_hex text check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  add column title text check (char_length(btrim(title)) between 1 and 80),
  add column description text not null default '' check (char_length(description) <= 600),
  add column published boolean not null default false,
  add constraint finished_garments_fabric_source check (fabric_id is not null or fabric_name is not null),
  add constraint finished_garments_photo_owner check (
    photo_path is null
    or photo_path ~ ('^' || workshop_id::text || '/' || id::text || '/[0-9a-f-]{36}\.(png|jpg|webp)$')
  );

create index finished_garments_published_idx on public.finished_garments (workshop_id) where published;

-- El costo es información de Administración, por eso no vive en finished_garments.
create table public.finished_garment_costs (
  workshop_id uuid not null,
  item_id uuid not null,
  cost_cents integer not null check (cost_cents >= 0),
  updated_at timestamptz not null default now(),
  primary key (workshop_id, item_id),
  foreign key (workshop_id, item_id) references public.finished_garments(workshop_id, id)
);
alter table public.finished_garment_costs enable row level security;
revoke all on public.finished_garment_costs from public, anon, authenticated;
grant select on public.finished_garment_costs to authenticated;
grant select, insert, update, delete on public.finished_garment_costs to service_role;
create policy finished_garment_costs_read_admin on public.finished_garment_costs for select to authenticated
  using (workshop_id in (select workshop_private.workshop_ids(array['admin'])));

create function workshop_private.save_product(p_workshop uuid, p_item uuid, p_product jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  fabric uuid;
  design uuid;
  fabric_text text := nullif(btrim(p_product->>'fabricName'), '');
begin
  perform workshop_private.fase3_autor(p_workshop, array['admin']);
  if p_item is null or jsonb_typeof(p_product) is distinct from 'object'
     or p_product - array['code','garment','size','fabricId','fabricName','colorHex','collar','sleeve','designId',
       'embroideryNote','unitCents','title','description','published'] <> '{}'::jsonb then
    raise exception using errcode = '22023', message = 'Completa los datos de la prenda.';
  end if;
  if nullif(btrim(p_product->>'code'), '') is null or char_length(btrim(p_product->>'code')) > 40 then
    raise exception using errcode = '22023', message = 'Escribe un código de hasta 40 caracteres.';
  end if;
  if coalesce(p_product->>'unitCents', '') !~ '^[0-9]{1,10}$' then
    raise exception using errcode = '22023', message = 'Ingresa un precio válido.';
  end if;
  fabric := nullif(p_product->>'fabricId', '')::uuid;
  design := nullif(p_product->>'designId', '')::uuid;
  if fabric is null and fabric_text is null then
    raise exception using errcode = '22023', message = 'Escribe o elige la tela de la prenda.';
  end if;
  if coalesce((p_product->>'published')::boolean, false) and (p_product->>'unitCents')::bigint = 0 then
    raise exception using errcode = '22023', message = 'Ponle precio a la prenda antes de publicarla.';
  end if;

  insert into public.finished_garments as g (
    workshop_id, id, code, garment, size, fabric_id, fabric_name, color_hex, collar, sleeve, design_id,
    embroidery_note, unit_price_cents, title, description, published
  ) values (
    p_workshop, p_item, btrim(p_product->>'code'), p_product->>'garment', p_product->>'size', fabric,
    case when fabric is null then fabric_text end, upper(nullif(btrim(p_product->>'colorHex'), '')),
    p_product->>'collar', p_product->>'sleeve', design, coalesce(btrim(p_product->>'embroideryNote'), ''),
    (p_product->>'unitCents')::integer, nullif(btrim(p_product->>'title'), ''),
    coalesce(btrim(p_product->>'description'), ''), coalesce((p_product->>'published')::boolean, false)
  )
  on conflict (workshop_id, id) do update set
    code = excluded.code, garment = excluded.garment, size = excluded.size, fabric_id = excluded.fabric_id,
    fabric_name = excluded.fabric_name, color_hex = excluded.color_hex, collar = excluded.collar,
    sleeve = excluded.sleeve, design_id = excluded.design_id, embroidery_note = excluded.embroidery_note,
    unit_price_cents = excluded.unit_price_cents, title = excluded.title, description = excluded.description,
    published = excluded.published;
  return p_item;
exception
  when unique_violation then
    raise exception using errcode = '22023', message = 'El código ya existe en tu negocio.';
  when foreign_key_violation then
    raise exception using errcode = '22023', message = 'Selecciona una tela y un bordado de tu negocio.';
  when check_violation or not_null_violation then
    raise exception using errcode = '22023', message = 'Revisa la prenda, talla, tela, cuello, manga, textos y precio.';
  when invalid_text_representation or numeric_value_out_of_range then
    raise exception using errcode = '22023', message = 'Revisa los datos de la prenda.';
end;
$$;

-- Cambia la foto y devuelve la ruta anterior para que la web borre ese archivo.
create function workshop_private.set_product_photo(p_workshop uuid, p_item uuid, p_path text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous text;
begin
  perform workshop_private.fase3_autor(p_workshop, array['admin']);
  select g.photo_path into previous from public.finished_garments g
    where g.workshop_id = p_workshop and g.id = p_item for update;
  if not found then
    raise exception using errcode = '22023', message = 'No se encontró la prenda.';
  end if;
  update public.finished_garments g set photo_path = nullif(btrim(p_path), '')
    where g.workshop_id = p_workshop and g.id = p_item;
  return previous;
exception when check_violation then
  raise exception using errcode = '22023', message = 'La foto no corresponde a esta prenda.';
end;
$$;

create function public.save_workshop_product(p_workshop uuid, p_item uuid, p_product jsonb)
returns uuid language sql security invoker set search_path = '' as $$
  select workshop_private.save_product(p_workshop, p_item, p_product);
$$;
create function public.set_workshop_product_photo(p_workshop uuid, p_item uuid, p_path text)
returns text language sql security invoker set search_path = '' as $$
  select workshop_private.set_product_photo(p_workshop, p_item, p_path);
$$;

-- Fotos de producto. El bucket es público porque son imágenes de catálogo; solo Administración escribe.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('products', 'products', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy product_photos_read_admin on storage.objects for select to authenticated
using (
  bucket_id = 'products'
  and (storage.foldername(objects.name))[1] in (select w::text from workshop_private.workshop_ids(array['admin']) w)
);
create policy product_photos_insert_admin on storage.objects for insert to authenticated
with check (
  bucket_id = 'products'
  and objects.name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpg|webp)$'
  and exists (
    select 1 from public.finished_garments g
    where g.workshop_id::text = (storage.foldername(objects.name))[1] and g.id::text = (storage.foldername(objects.name))[2]
      and g.workshop_id in (select workshop_private.workshop_ids(array['admin']))
  )
);
create policy product_photos_delete_admin on storage.objects for delete to authenticated
using (
  bucket_id = 'products'
  and (storage.foldername(objects.name))[1] in (select w::text from workshop_private.workshop_ids(array['admin']) w)
);

-- 3) Compras de prendas terminadas -------------------------------------------------------------
alter table public.finished_garment_movements drop constraint finished_garment_movements_kind_check;
alter table public.finished_garment_movements add constraint finished_garment_movements_kind_check
  check (kind in ('Producción terminada', 'Venta', 'Ajuste', 'Devolución', 'Compra'));
alter table public.finished_garment_movements add constraint finished_garment_movements_purchase_check
  check (kind <> 'Compra' or quantity_delta > 0);

alter table public.purchase_lines drop constraint purchase_lines_kind_check;
alter table public.purchase_lines add constraint purchase_lines_kind_check
  check (kind in ('fabrics', 'threads', 'garments'));
alter table public.purchase_lines
  add column garment_id uuid generated always as (case when kind = 'garments' then item_id end) stored;
alter table public.purchase_lines add constraint purchase_lines_garment_fkey
  foreign key (workshop_id, garment_id) references public.finished_garments(workshop_id, id);
create index purchase_lines_garment_idx on public.purchase_lines (workshop_id, garment_id) where garment_id is not null;

create or replace function workshop_private.register_purchase(
  p_workshop uuid,p_request uuid,p_supplier uuid,p_lines jsonb,p_note text
)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := workshop_private.fase3_autor(p_workshop,array['admin']);
  notes text := nullif(btrim(p_note),'');
  payload jsonb := jsonb_build_object('supplier',p_supplier,'lines',p_lines,'note',notes);
  replay text;
  new_folio text;
  line jsonb;
  kind_name text;
  item uuid;
  seen text[] := array[]::text[];
  qty numeric;
  unit_cents integer;
  stock_now numeric;
  material_name text;
  material_code text;
  total numeric := 0;
  entry record;
begin
  replay := workshop_private.f4_start_request(p_workshop,'purchase',p_request,actor,payload);
  if replay is not null then return replay; end if;
  if jsonb_typeof(p_lines) is distinct from 'array' then
    raise exception using errcode='22023', message='Agrega las líneas de compra.';
  end if;
  if jsonb_array_length(p_lines) not between 1 and 50 or (notes is not null and char_length(notes)>200) then
    raise exception using errcode='22023', message='Captura de 1 a 50 artículos y una nota de hasta 200 caracteres.';
  end if;
  if not exists (select 1 from public.suppliers s where s.workshop_id=p_workshop and s.id=p_supplier and s.active) then
    raise exception using errcode='22023', message='Selecciona un proveedor activo de tu negocio.';
  end if;
  for line in select e.value from jsonb_array_elements(p_lines) e loop
    if jsonb_typeof(line) is distinct from 'object' then raise exception using errcode='22023', message='Revisa la línea de compra.'; end if;
    if line-array['kind','itemId','quantity','unitCents']<>'{}'::jsonb
      or coalesce(line->>'kind','') not in ('fabrics','threads','garments')
      or jsonb_typeof(line->'itemId') is distinct from 'string'
      or jsonb_typeof(line->'quantity') is distinct from 'number'
      or jsonb_typeof(line->'unitCents') is distinct from 'number'
      or coalesce(line->>'unitCents','') !~ '^[0-9]+$' then
      raise exception using errcode='22023', message='Revisa el artículo, la cantidad y el costo unitario.';
    end if;
    item := (line->>'itemId')::uuid;
    kind_name := line->>'kind';
    qty := (line->>'quantity')::numeric;
    if qty<=0 or qty>999999999.999 or qty<>round(qty,3)
       or (kind_name<>'fabrics' and (qty<>trunc(qty) or qty>999999)) then
      raise exception using errcode='22023', message='Usa hasta tres decimales en metros o una cantidad entera de carretes o prendas.';
    end if;
    if (kind_name||':'||item::text)=any(seen) then
      raise exception using errcode='22023', message='Agrupa cada artículo en una única línea de compra.';
    end if;
    seen := array_append(seen,kind_name||':'||item::text);
  end loop;
  -- Bloqueo ordenado antes de aplicar los cambios.
  for line in select e.value from jsonb_array_elements(p_lines) e order by e.value->>'kind',(e.value->>'itemId')::uuid loop
    item := (line->>'itemId')::uuid;
    kind_name := line->>'kind';
    qty := (line->>'quantity')::numeric;
    unit_cents := (line->>'unitCents')::integer;
    if kind_name='fabrics' then
      select f.stock_meters into stock_now from public.fabrics f where f.workshop_id=p_workshop and f.id=item for update;
    elsif kind_name='threads' then
      select t.stock_spools into stock_now from public.threads t where t.workshop_id=p_workshop and t.id=item for update;
    else
      select g.stock into stock_now from public.finished_garments g where g.workshop_id=p_workshop and g.id=item for update;
    end if;
    if not found then raise exception using errcode='22023', message='Hay un artículo que no pertenece a tu negocio.'; end if;
    if (kind_name='fabrics' and stock_now+qty>999999999.999)
       or (kind_name='threads' and stock_now+qty>999999)
       or (kind_name='garments' and stock_now+qty>2147483647) then
      raise exception using errcode='22023', message='La compra supera la existencia máxima del artículo.';
    end if;
    total := total+round(qty*unit_cents);
  end loop;
  if total>9007199254740991 then raise exception using errcode='22023', message='El total de compra supera el importe permitido.'; end if;
  new_folio := workshop_private.f4_folio(p_workshop,'C');
  insert into public.purchases(workshop_id,id,folio,supplier_id,note,total_cents,created_by)
    values(p_workshop,p_request,new_folio,p_supplier,notes,total::bigint,actor);
  for entry in
    select e.value as data,e.pos from jsonb_array_elements(p_lines) with ordinality e(value,pos)
      order by e.value->>'kind',(e.value->>'itemId')::uuid
  loop
    line := entry.data;
    kind_name := line->>'kind';
    item := (line->>'itemId')::uuid;
    qty := (line->>'quantity')::numeric;
    unit_cents := (line->>'unitCents')::integer;
    if kind_name='garments' then
      select g.stock,coalesce(g.title,g.garment)||' · Talla '||g.size,g.code
        into strict stock_now,material_name,material_code
        from public.finished_garments g where g.workshop_id=p_workshop and g.id=item;
      update public.finished_garments g set stock=(stock_now+qty)::integer where g.workshop_id=p_workshop and g.id=item;
      insert into public.finished_garment_movements(workshop_id,item_id,kind,quantity_delta,stock_before,stock_after,note,created_by)
        values(p_workshop,item,'Compra',qty::integer,stock_now::integer,(stock_now+qty)::integer,'Compra '||new_folio,actor);
      insert into public.finished_garment_costs(workshop_id,item_id,cost_cents) values(p_workshop,item,unit_cents)
        on conflict(workshop_id,item_id) do update set cost_cents=excluded.cost_cents,updated_at=now();
    else
      if kind_name='fabrics' then
        select f.stock_meters,f.name,f.code into strict stock_now,material_name,material_code from public.fabrics f
          where f.workshop_id=p_workshop and f.id=item;
      else
        select t.stock_spools,t.name,t.code into strict stock_now,material_name,material_code from public.threads t
          where t.workshop_id=p_workshop and t.id=item;
      end if;
      -- Reutiliza el mismo ajuste de inventario del proyecto, incluido actor, correo y fecha.
      perform workshop_private.correct_stock(p_workshop,kind_name,item,material_name,stock_now,
        material_name,stock_now+qty,'Compra recibida','Compra '||new_folio);
      if kind_name='fabrics' then
        update public.fabrics f set cost_per_meter_cents=unit_cents where f.workshop_id=p_workshop and f.id=item;
      end if;
    end if;
    insert into public.purchase_lines(workshop_id,purchase_id,position,kind,item_id,item_code,item_name,quantity,unit_cost_cents)
      values(p_workshop,p_request,entry.pos,kind_name,item,material_code,material_name,qty,unit_cents);
  end loop;
  perform workshop_private.f4_finish_request(p_workshop,'purchase',p_request,actor,payload,new_folio);
  return new_folio;
exception when invalid_text_representation or numeric_value_out_of_range then
  raise exception using errcode='22023', message='Revisa las cantidades, los identificadores y los costos de compra.';
end;
$$;

-- 4) Perfil público de la tienda ---------------------------------------------------------------
create table public.shop_profiles (
  workshop_id uuid primary key references public.workshops(id),
  published boolean not null default false,
  headline text not null default '' check (char_length(headline) <= 160),
  city text not null default '' check (char_length(city) <= 60),
  address text not null default '' check (char_length(address) <= 160),
  hours text not null default '' check (char_length(hours) <= 120),
  whatsapp text check (whatsapp ~ '^[0-9]{10}$'),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now(),
  check (not published or btrim(city) <> '')
);
alter table public.shop_profiles enable row level security;
revoke all on public.shop_profiles from public, anon, authenticated;
grant select on public.shop_profiles to authenticated;
grant select, insert, update, delete on public.shop_profiles to service_role;
create policy shop_profiles_read_members on public.shop_profiles for select to authenticated
  using (workshop_id in (select workshop_private.workshop_ids(array['admin', 'counter', 'production'])));

create function workshop_private.set_shop_profile(
  p_workshop uuid, p_published boolean, p_headline text, p_city text, p_address text, p_hours text, p_whatsapp text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := workshop_private.fase3_autor(p_workshop, array['admin']);
begin
  if coalesce(p_published, false) and nullif(btrim(p_city), '') is null then
    raise exception using errcode = '22023', message = 'Escribe la ciudad para publicar tu catálogo.';
  end if;
  insert into public.shop_profiles (workshop_id, published, headline, city, address, hours, whatsapp, updated_by, updated_at)
  values (p_workshop, coalesce(p_published, false), btrim(coalesce(p_headline, '')), btrim(coalesce(p_city, '')),
    btrim(coalesce(p_address, '')), btrim(coalesce(p_hours, '')), nullif(btrim(p_whatsapp), ''), actor, now())
  on conflict (workshop_id) do update set
    published = excluded.published, headline = excluded.headline, city = excluded.city, address = excluded.address,
    hours = excluded.hours, whatsapp = excluded.whatsapp, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
exception when check_violation then
  raise exception using errcode = '22023', message = 'Revisa el WhatsApp de 10 dígitos y el largo de los textos.';
end;
$$;

create function public.set_workshop_shop_profile(
  p_workshop uuid, p_published boolean, p_headline text, p_city text, p_address text, p_hours text, p_whatsapp text
)
returns void language sql security invoker set search_path = '' as $$
  select workshop_private.set_shop_profile(p_workshop, p_published, p_headline, p_city, p_address, p_hours, p_whatsapp);
$$;

-- 5) Lectura pública ---------------------------------------------------------------------------
-- Son las únicas funciones que puede llamar alguien sin cuenta. Solo devuelven negocios y prendas publicados,
-- y dicen si hay existencia sin revelar cuántas piezas quedan, el costo ni datos internos.
create function workshop_private.public_shops()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(shop.data order by shop.name), '[]'::jsonb)
  from (
    select w.name, jsonb_build_object(
      'slug', w.slug, 'name', w.name, 'kind', w.kind, 'headline', s.headline, 'city', s.city,
      'productCount', (select count(*) from public.finished_garments g where g.workshop_id = w.id and g.published),
      'photoPath', (select g.photo_path from public.finished_garments g
        where g.workshop_id = w.id and g.published and g.photo_path is not null order by g.created_at desc limit 1)
    ) as data
    from public.workshops w join public.shop_profiles s on s.workshop_id = w.id
    where s.published
    order by w.name
    limit 200
  ) shop;
$$;

create function workshop_private.public_shop(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'slug', w.slug, 'name', w.name, 'kind', w.kind, 'headline', s.headline, 'city', s.city,
    'address', s.address, 'hours', s.hours, 'whatsapp', s.whatsapp,
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'code', g.code, 'title', g.title, 'description', g.description, 'garment', g.garment, 'size', g.size,
        'fabricName', coalesce(f.name, g.fabric_name), 'colorHex', coalesce(g.color_hex, f.color_hex),
        'collar', g.collar, 'sleeve', g.sleeve, 'designName', d.name, 'embroideryNote', g.embroidery_note,
        'unitPriceCents', g.unit_price_cents, 'photoPath', g.photo_path, 'available', g.stock > 0
      ) order by g.garment, g.code)
      from public.finished_garments g
      left join public.fabrics f on f.workshop_id = g.workshop_id and f.id = g.fabric_id
      left join public.embroidery_designs d on d.workshop_id = g.workshop_id and d.id = g.design_id
      where g.workshop_id = w.id and g.published
    ), '[]'::jsonb)
  )
  from public.workshops w join public.shop_profiles s on s.workshop_id = w.id
  where w.slug = p_slug and s.published;
$$;

create function public.public_shops()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select workshop_private.public_shops();
$$;
create function public.public_shop(p_slug text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select workshop_private.public_shop(p_slug);
$$;

revoke all on function
  workshop_private.save_product(uuid, uuid, jsonb), public.save_workshop_product(uuid, uuid, jsonb),
  workshop_private.set_product_photo(uuid, uuid, text), public.set_workshop_product_photo(uuid, uuid, text),
  workshop_private.set_shop_profile(uuid, boolean, text, text, text, text, text),
  public.set_workshop_shop_profile(uuid, boolean, text, text, text, text, text),
  workshop_private.public_shops(), public.public_shops(), workshop_private.public_shop(text), public.public_shop(text)
  from public, anon, authenticated;
grant execute on function
  workshop_private.save_product(uuid, uuid, jsonb), public.save_workshop_product(uuid, uuid, jsonb),
  workshop_private.set_product_photo(uuid, uuid, text), public.set_workshop_product_photo(uuid, uuid, text),
  workshop_private.set_shop_profile(uuid, boolean, text, text, text, text, text),
  public.set_workshop_shop_profile(uuid, boolean, text, text, text, text, text)
  to authenticated;

grant usage on schema workshop_private to anon;
grant execute on function
  workshop_private.public_shops(), public.public_shops(), workshop_private.public_shop(text), public.public_shop(text)
  to anon, authenticated;
