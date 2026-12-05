-- Remove only the former road/building collision check, preserving authentication and prices.
begin;
do $migration$
declare definition text; old_guard text := $guard$    if p_action->>'type' = 'build' and exists(select 1 from jsonb_array_elements(v_objects) obj where v_id = any(public.city_footprint(obj->>'itemId', (obj->>'cell')::integer))) then raise exception 'Нельзя строить дорогу через постройку.'; end if;$guard$;
begin
  definition := pg_get_functiondef('public.mutate_student_city(jsonb,text,text)'::regprocedure);
  if position(old_guard in definition) = 0 then
    old_guard := $compact$if p_action->>'type'='build' and exists(select 1 from jsonb_array_elements(v_objects) obj where v_id=any(public.city_footprint(obj->>'itemId',(obj->>'cell')::integer))) then raise exception 'Нельзя строить дорогу через постройку.'; end if;$compact$;
  end if;
  if position(old_guard in definition) > 0 then
    execute replace(definition, old_guard, '');
  elsif position('Нельзя строить дорогу через постройку.' in definition) > 0 then
    raise exception 'Unexpected road function version; migration not applied.';
  end if;
end;
$migration$;
commit;
