delete from public.case_templates where id in ('marriage_family','labor_dispute','contract_dispute');

insert into public.case_templates (id, name, description, fields, version, active)
values
  ('婚姻家事', '婚姻家事', '婚姻、子女、财产等事实整理', '[{"id":"brief","label":"一句话说明你的问题","type":"textarea","required":true},{"id":"keyFacts","label":"关键经过","type":"textarea","required":true},{"id":"desiredOutcome","label":"你希望解决什么","type":"textarea","required":true}]'::jsonb, 1, true),
  ('劳动纠纷', '劳动纠纷', '劳动关系、工资、解除等事实整理', '[{"id":"brief","label":"一句话说明你的问题","type":"textarea","required":true},{"id":"keyFacts","label":"入职、争议和沟通过程","type":"textarea","required":true},{"id":"desiredOutcome","label":"你希望解决什么","type":"textarea","required":true}]'::jsonb, 1, true),
  ('合同纠纷', '合同纠纷', '合同履行、违约和损失等事实整理', '[{"id":"brief","label":"一句话说明你的问题","type":"textarea","required":true},{"id":"keyFacts","label":"合同签订与履行经过","type":"textarea","required":true},{"id":"desiredOutcome","label":"你希望解决什么","type":"textarea","required":true}]'::jsonb, 1, true)
on conflict (id) do update
set name=excluded.name, description=excluded.description, fields=excluded.fields, active=excluded.active;