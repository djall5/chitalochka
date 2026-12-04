-- Run after desert-game.sql. City and desert share the same server-locked wallet.
begin;

-- Authoritative prices and occupied cells; browser-supplied prices are never accepted.
create or replace function public.city_catalog()
returns table(item_id text, price integer, width integer, height integer)
language sql immutable set search_path = pg_catalog, pg_temp
as $$ values
    ('cottage', 60, 3, 2),
    ('townhouse', 90, 3, 2),
    ('library', 120, 4, 3),
    ('playground', 80, 4, 3),
    ('police', 130, 4, 3),
    ('fire', 130, 4, 3),
    ('school', 150, 5, 3),
    ('bakery', 90, 3, 2),
    ('tree', 20, 2, 2),
    ('birch', 25, 2, 2),
    ('fir', 25, 2, 2),
    ('bush', 15, 2, 1),
    ('lilac', 20, 2, 2),
    ('berryBush', 25, 2, 1),
    ('flowerBox', 20, 3, 1),
    ('roseGarden', 25, 2, 2),
    ('flowers', 15, 2, 1),
    ('bench', 15, 2, 1),
    ('lamp', 20, 1, 1),
    ('fountain', 70, 3, 3); $$;
create or replace function public.city_footprint(p_item text, p_cell integer)
returns integer[] language sql stable set search_path = pg_catalog, pg_temp
as $$
  select array_agg(p_cell + y * 40 + x order by y,x)
  from public.city_catalog() c cross join generate_series(0,c.width-1) x cross join generate_series(0,c.height-1) y
  where c.item_id = p_item and p_cell >= 0 and p_cell < 480
    and p_cell % 40 + c.width <= 40 and p_cell / 40 + c.height <= 12;
$$;
revoke all on function public.city_catalog() from public, anon, authenticated;
revoke all on function public.city_footprint(text,integer) from public, anon, authenticated;

create or replace function public.read_student_city(p_student_id text default null, p_token_hash text default null)
returns jsonb language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare v_result jsonb;
begin
  v_result := public.read_student_desert(p_student_id, p_token_hash);
  return jsonb_build_object('city', coalesce(v_result->'desert'->'city', '{"roads":[]}'::jsonb),
    'available', greatest(0, (v_result->>'earned')::integer - coalesce((v_result->'desert'->>'spent')::integer, 0)));
end;
$$;

create or replace function public.mutate_student_city(p_action jsonb, p_student_id text default null, p_token_hash text default null)
returns jsonb language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_teacher uuid; v_student text; v_result jsonb; v_state jsonb; v_roads jsonb;
  v_cell jsonb; v_id integer; v_cost integer := 0; v_spent integer;
  v_objects jsonb; v_object jsonb; v_item text; v_object_id text; v_footprint integer[];
begin
  if p_token_hash is not null then
    select teacher_id, student_id into v_teacher, v_student from public.student_portal_links where token_hash = p_token_hash;
  elsif auth.uid() is not null then
    v_teacher := auth.uid(); v_student := p_student_id;
  end if;
  if v_teacher is null or v_student is null then raise exception 'Нет доступа к городу.'; end if;
  -- Same lock order as mutate_student_desert: workspace first, world second.
  perform 1 from public.teacher_workspaces where user_id = v_teacher for update;
  v_result := public.read_student_desert(v_student, p_token_hash);
  insert into public.student_deserts(teacher_id, student_id, state)
    values(v_teacher, v_student, v_result->'desert') on conflict do nothing;
  select state into v_state from public.student_deserts where teacher_id = v_teacher and student_id = v_student for update;
  v_spent := coalesce((v_state->>'spent')::integer, 0);
  v_roads := coalesce(v_state->'city'->'roads', '[]'::jsonb);
  v_objects := coalesce(v_state->'city'->'objects', '[]'::jsonb);
  if p_action->>'type' is null or p_action->>'type' not in ('build','remove','place','removeObject') then raise exception 'Неизвестное действие.'; end if;
  if p_action->>'type' in ('place','removeObject') then
    v_object_id := p_action->>'id';
    if v_object_id is null or v_object_id !~ '^[a-zA-Z0-9-]{1,80}$' then raise exception 'Некорректная покупка.'; end if;
    select value into v_object from jsonb_array_elements(v_objects) where value->>'id' = v_object_id;
    if p_action->>'type' = 'removeObject' then
      if v_object is not null then
        v_cost := -(v_object->>'paid')::integer;
        select coalesce(jsonb_agg(value), '[]'::jsonb) into v_objects from jsonb_array_elements(v_objects) where value->>'id' <> v_object_id;
      end if;
    else
      v_item := p_action->>'itemId';
      if jsonb_typeof(p_action->'cell') is distinct from 'number' or coalesce(p_action->>'cell','') !~ '^[0-9]{1,3}$' then raise exception 'Некорректный участок.'; end if;
      v_id := (p_action->>'cell')::integer;
      if v_object is not null then
        if v_object->>'itemId' is distinct from v_item or (v_object->>'cell')::integer <> v_id then raise exception 'Покупка уже обработана.'; end if;
      else
        select price into v_cost from public.city_catalog() where item_id = v_item;
        if v_cost is null then raise exception 'Неизвестный предмет.'; end if;
        v_footprint := public.city_footprint(v_item, v_id);
        if v_footprint is null then raise exception 'Постройка должна целиком помещаться на поле.'; end if;
        if exists(select 1 from jsonb_array_elements(v_roads) r where (r::text)::integer = any(v_footprint))
          or exists(select 1 from jsonb_array_elements(v_objects) obj where public.city_footprint(obj->>'itemId',(obj->>'cell')::integer) && v_footprint)
          then raise exception 'Это место занято дорогой или другой постройкой.'; end if;
        v_objects := v_objects || jsonb_build_array(jsonb_build_object('id',v_object_id,'itemId',v_item,'cell',v_id,'paid',v_cost));
      end if;
    end if;
  else
  if jsonb_typeof(p_action->'cells') is distinct from 'array' then raise exception 'Некорректная дорога.'; end if;
  if jsonb_array_length(p_action->'cells') > 480 then raise exception 'Слишком длинная дорога.'; end if;
  for v_cell in select distinct value from jsonb_array_elements(p_action->'cells') loop
    if jsonb_typeof(v_cell) <> 'number' or v_cell::text !~ '^[0-9]{1,3}$' then raise exception 'Некорректный участок.'; end if;
    v_id := v_cell::text::integer;
    if v_id < 0 or v_id >= 480 then raise exception 'Участок за пределами города.'; end if;
    if p_action->>'type' = 'build' and exists(select 1 from jsonb_array_elements(v_objects) obj where v_id = any(public.city_footprint(obj->>'itemId', (obj->>'cell')::integer))) then raise exception 'Нельзя строить дорогу через постройку.'; end if;
    if p_action->>'type' = 'build' and not v_roads @> jsonb_build_array(v_id) then
      v_roads := v_roads || jsonb_build_array(v_id); v_cost := v_cost + 5;
    elsif p_action->>'type' = 'remove' and v_roads @> jsonb_build_array(v_id) then
      select coalesce(jsonb_agg(value), '[]'::jsonb) into v_roads from jsonb_array_elements(v_roads) where value <> to_jsonb(v_id);
      v_cost := v_cost - 5;
    end if;
  end loop;
  end if;
  if (v_result->>'earned')::integer - v_spent < v_cost and v_cost > 0 then raise exception 'Не хватает баллов для строительства.'; end if;
  if v_spent + v_cost < 0 then raise exception 'Некорректный баланс. Обновите город.'; end if;
  v_state := v_state || jsonb_build_object('spent', v_spent + v_cost,
    'city', coalesce(v_state->'city', '{}'::jsonb) || jsonb_build_object('roads', v_roads, 'objects', v_objects));
  update public.student_deserts set state = v_state, updated_at = now() where teacher_id = v_teacher and student_id = v_student;
  return jsonb_build_object('city', v_state->'city', 'available', greatest(0, (v_result->>'earned')::integer - v_spent - v_cost));
end;
$$;
revoke all on function public.read_student_city(text,text) from public, anon;
revoke all on function public.mutate_student_city(jsonb,text,text) from public, anon;
grant execute on function public.read_student_city(text,text) to anon, authenticated;
grant execute on function public.mutate_student_city(jsonb,text,text) to anon, authenticated;
commit;
