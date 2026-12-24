begin;

-- Tipos de negocio, productos para reventa, compras de prendas y catálogo público. Termina en rollback.
insert into auth.users(id, email) values
  ('b1000000-0000-4000-8000-000000000001', 'tienda-b1@example.invalid'),
  ('b1000000-0000-4000-8000-000000000002', 'taller-b1@example.invalid'),
  ('b1000000-0000-4000-8000-000000000003', 'mostrador-b1@example.invalid');

create function pg_temp.assert_b1(p_ok boolean, p_message text) returns void language plpgsql as $$
begin
  if p_ok is distinct from true then raise exception '%', p_message; end if;
end;
$$;
create function pg_temp.expect_b1(p_command text, p_state text) returns void language plpgsql security invoker as $$
begin
  begin
    execute p_command;
  exception when others then
    if sqlstate <> p_state then raise; end if;
    return;
  end;
  raise exception 'Se esperaba el código % en %', p_state, p_command;
end;
$$;
create function pg_temp.product_b1(p_changes jsonb default '{}') returns jsonb language sql as $$
  select '{"code":"REV-40","title":"Guayabera presidencial","description":"Lino con alforzas","garment":"Guayabera tradicional",
    "size":"40","fabricId":null,"fabricName":"Lino blanco","colorHex":"#ffffff","collar":"Camisero","sleeve":"Larga",
    "designId":null,"embroideryNote":"","unitCents":95000,"published":true}'::jsonb || p_changes;
$$;
create temp table ids_b1(key text primary key, id uuid, slug text) on commit drop;
grant all on ids_b1 to anon, authenticated;
grant execute on function pg_temp.assert_b1(boolean, text), pg_temp.expect_b1(text, text), pg_temp.product_b1(jsonb)
  to anon, authenticated;

-- 1) Alta de una tienda y de un taller. El tipo por omisión sigue siendo taller.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', true);
insert into ids_b1(key, id) values ('tienda', public.create_workshop('Tienda B1 Mérida', 'reseller'));
select pg_temp.expect_b1($q$select public.create_workshop('Otro', 'mayorista')$q$, '22023');
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000002', true);
insert into ids_b1(key, id) values ('taller', public.create_workshop('Taller B1 Tekit'));
select pg_temp.assert_b1((select kind from public.workshops where id = (select id from ids_b1 where key = 'taller')) = 'maker',
  'Sin tipo, el negocio debe ser taller');

reset role;
update ids_b1 i set slug = w.slug from public.workshops w where w.id = i.id;
insert into public.workshop_members(workshop_id, user_id, role)
  select id, 'b1000000-0000-4000-8000-000000000003', 'counter' from ids_b1 where key = 'tienda';

-- 2) Productos: tela escrita, edición, validaciones y aislamiento.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', true);
do $$
declare
  shop uuid := (select id from ids_b1 where key = 'tienda');
  maker uuid := (select id from ids_b1 where key = 'taller');
  item uuid := 'b1100000-0000-4000-8000-000000000001';
  folio text;
  supplier uuid;
begin
  perform public.save_workshop_product(shop, item, pg_temp.product_b1());
  perform public.save_workshop_product(shop, item, pg_temp.product_b1('{"unitCents":99000}'));
  perform pg_temp.assert_b1((select count(*) = 1 and max(unit_price_cents) = 99000 and max(color_hex) = '#FFFFFF' and max(stock) = 0
    from public.finished_garments where workshop_id = shop), 'Editar debe conservar una sola prenda');
  perform pg_temp.expect_b1(format('select public.save_workshop_product(%L, gen_random_uuid(), pg_temp.product_b1())', shop), '22023');
  perform pg_temp.expect_b1(format('select public.save_workshop_product(%L, gen_random_uuid(), pg_temp.product_b1(%L))', shop,
    '{"code":"X","fabricName":""}'), '22023');
  perform pg_temp.expect_b1(format('select public.save_workshop_product(%L, gen_random_uuid(), pg_temp.product_b1(%L))', shop,
    '{"code":"X","unitCents":0}'), '22023');
  perform pg_temp.expect_b1(format('select public.save_workshop_product(%L, gen_random_uuid(), pg_temp.product_b1(%L))', shop,
    '{"code":"X","stock":50}'), '22023');
  perform pg_temp.expect_b1(format('select public.save_workshop_product(%L, gen_random_uuid(), pg_temp.product_b1())', maker), '42501');
  perform pg_temp.expect_b1(format('update public.finished_garments set stock = 99 where workshop_id = %L', shop), '42501');
  -- La foto debe estar en la carpeta de la misma prenda.
  perform pg_temp.expect_b1(format('select public.set_workshop_product_photo(%L, %L, %L)', shop, item,
    maker || '/' || item || '/b1100000-0000-4000-8000-0000000000ff.jpg'), '22023');
  perform public.set_workshop_product_photo(shop, item, shop || '/' || item || '/b1100000-0000-4000-8000-0000000000ff.jpg');

  -- 3) Comprar prendas suma existencia, deja movimiento y guarda el costo. Reintentar no duplica.
  supplier := public.save_workshop_supplier(shop, gen_random_uuid(), null, 'Taller de Tekit', null, null, null, true)::uuid;
  folio := public.register_workshop_purchase(shop, 'b1200000-0000-4000-8000-000000000001', supplier,
    jsonb_build_array(jsonb_build_object('kind', 'garments', 'itemId', item, 'quantity', 5, 'unitCents', 60000)), null);
  perform pg_temp.assert_b1(folio = public.register_workshop_purchase(shop, 'b1200000-0000-4000-8000-000000000001', supplier,
    jsonb_build_array(jsonb_build_object('kind', 'garments', 'itemId', item, 'quantity', 5, 'unitCents', 60000)), null),
    'El reintento debe devolver el mismo folio');
  perform pg_temp.assert_b1((select stock = 5 from public.finished_garments where workshop_id = shop and id = item), 'La compra debe sumar 5');
  perform pg_temp.assert_b1((select count(*) = 1 and max(kind) = 'Compra' from public.finished_garment_movements where item_id = item),
    'La compra debe dejar un movimiento');
  perform pg_temp.assert_b1((select cost_cents = 60000 from public.finished_garment_costs where item_id = item), 'Falta el costo');
  perform pg_temp.assert_b1((select total_cents = 300000 from public.purchases where workshop_id = shop), 'Total de compra incorrecto');
  perform pg_temp.assert_b1((public.workshop_report(shop, current_date - 2, current_date + 2)->>'purchasesCents')::bigint = 300000,
    'El reporte debe incluir la compra de prendas');
  perform pg_temp.expect_b1(format('select public.register_workshop_purchase(%L, gen_random_uuid(), %L, %L::jsonb, null)', shop, supplier,
    jsonb_build_array(jsonb_build_object('kind', 'garments', 'itemId', item, 'quantity', 1.5, 'unitCents', 1))), '22023');
end;
$$;

-- 4) Mostrador ve la prenda pero no el costo, y no edita ni publica.
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000003', true);
do $$
declare shop uuid := (select id from ids_b1 where key = 'tienda');
begin
  perform pg_temp.assert_b1((select count(*) from public.finished_garments where workshop_id = shop) = 1, 'Mostrador debe ver la prenda');
  perform pg_temp.assert_b1((select count(*) from public.finished_garment_costs) = 0, 'Mostrador no debe ver costos');
  perform pg_temp.expect_b1(format('select public.save_workshop_product(%L, gen_random_uuid(), pg_temp.product_b1())', shop), '42501');
  perform pg_temp.expect_b1(format('select public.set_workshop_shop_profile(%L, true, '''', ''Mérida'', '''', '''', null)', shop), '42501');
end;
$$;

-- 5) Sin publicar no se ve; al publicar, el anónimo ve solo lo público.
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select pg_temp.assert_b1(public.public_shop((select slug from ids_b1 where key = 'tienda')) is null, 'La tienda sin publicar no debe verse');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', true);
do $$
declare shop uuid := (select id from ids_b1 where key = 'tienda');
begin
  perform pg_temp.expect_b1(format('select public.set_workshop_shop_profile(%L, true, '''', '' '', '''', '''', null)', shop), '22023');
  perform pg_temp.expect_b1(format('select public.set_workshop_shop_profile(%L, true, '''', ''Mérida'', '''', '''', ''999'')', shop), '22023');
  perform public.set_workshop_shop_profile(shop, true, 'Guayaberas de Tekit en el centro', 'Mérida', 'Calle 60', 'Lun a sáb', '9991234567');
  perform public.save_workshop_product(shop, gen_random_uuid(), pg_temp.product_b1('{"code":"OCULTA","published":false}'));
end;
$$;

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
declare
  page jsonb := public.public_shop((select slug from ids_b1 where key = 'tienda'));
  product jsonb := page->'products'->0;
begin
  perform pg_temp.assert_b1(jsonb_array_length(page->'products') = 1, 'Solo debe verse la prenda publicada');
  perform pg_temp.assert_b1((product->>'available')::boolean and product->>'fabricName' = 'Lino blanco', 'Datos públicos incompletos');
  perform pg_temp.assert_b1(not (product ?| array['stock', 'cost', 'costCents', 'workshopId']), 'No debe revelar existencia ni costo');
  perform pg_temp.assert_b1(public.public_shops() @> jsonb_build_array(jsonb_build_object('name', 'Tienda B1 Mérida', 'productCount', 1)),
    'La tienda debe aparecer en la lista');
  perform pg_temp.assert_b1(not (public.public_shops() @> '[{"name":"Taller B1 Tekit"}]'), 'El taller sin publicar no debe aparecer');
  perform pg_temp.expect_b1('select count(*) from public.finished_garments', '42501');
  perform pg_temp.expect_b1('select count(*) from public.shop_profiles', '42501');
  perform pg_temp.expect_b1('select count(*) from public.workshops', '42501');
  perform pg_temp.expect_b1('select public.create_workshop(''Anónimo'', ''maker'')', '42501');
end;
$$;

-- 6) Lo único que ejecuta una persona sin cuenta son las tres lecturas públicas.
reset role;
select pg_temp.assert_b1((
  select array_agg(distinct p.proname::text order by p.proname::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'workshop_private') and p.prorettype <> 'trigger'::regtype
    and has_function_privilege('anon', p.oid, 'execute')
) <@ array['public_shop', 'public_shop_materials', 'public_shops'], 'Hay funciones de más abiertas a anónimos');

rollback;
