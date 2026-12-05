begin;
do $migration$
declare definition text; marker text := 'objs:=jsonb_set(objs,array[idx::text],obj);';
begin
 definition := pg_get_functiondef('public.customize_student_city_object(jsonb,text,text)'::regprocedure);
 if position('Неизвестный ракурс машины.' in definition)=0 then
  if position(marker in definition)=0 then raise exception 'Unexpected city customization function version.'; end if;
  execute replace(definition,marker,$injection$if p_action ? 'direction' and coalesce(p_action->>'direction','') not in ('side','front','back') then raise exception 'Неизвестный ракурс машины.'; end if;
obj:=obj||jsonb_build_object('direction',coalesce(p_action->>'direction',obj->>'direction','side'));
objs:=jsonb_set(objs,array[idx::text],obj);$injection$);
 end if;
end;
$migration$;
commit;
