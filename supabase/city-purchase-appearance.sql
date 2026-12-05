begin;
do $migration$
declare definition text; marker text := 'objs:=objs||jsonb_build_array(obj);';
begin
 definition:=pg_get_functiondef('public.customize_student_city_object(jsonb,text,text)'::regprocedure);
 if position('Некорректное отражение.' in definition)=0 then
 if position(marker in definition)=0 then raise exception 'Unexpected city function version.'; end if;
 execute replace(definition,marker,$injection$if p_action ? 'scale' and (jsonb_typeof(p_action->'scale') is distinct from 'number' or (p_action->>'scale')::numeric < 0.5 or (p_action->>'scale')::numeric > 1.5) then raise exception 'Некорректный размер.'; end if;
if p_action ? 'mirrored' and jsonb_typeof(p_action->'mirrored') is distinct from 'boolean' then raise exception 'Некорректное отражение.'; end if;
if p_action ? 'direction' and coalesce(p_action->>'direction','') not in ('side','front','back') then raise exception 'Неизвестный ракурс.'; end if;
obj:=obj||jsonb_build_object('scale',coalesce((p_action->>'scale')::numeric,1),'mirrored',coalesce((p_action->>'mirrored')::boolean,false),'direction',coalesce(p_action->>'direction','side'));
objs:=objs||jsonb_build_array(obj);$injection$);
 end if;
end;
$migration$;
commit;
