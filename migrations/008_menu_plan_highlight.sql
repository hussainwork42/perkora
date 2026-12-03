-- 008: the café menu is part of every plan; list it on the Basic plan (Premium includes Basic).
-- Adds the line once, after "Your own logo, colours and banner" where it can; prices and any other
-- edits made in the admin are left as they are.
update plans
   set feature_configuration = jsonb_set(
         jsonb_set(
           feature_configuration,
           '{highlights}',
           jsonb_insert(coalesce(feature_configuration->'highlights', '[]'::jsonb), array[least(5, jsonb_array_length(coalesce(feature_configuration->'highlights', '[]'::jsonb)))::text], '"Café menu on your page and every card"')
         ),
         '{highlightsTr}',
         jsonb_insert(coalesce(feature_configuration->'highlightsTr', '[]'::jsonb), array[least(5, jsonb_array_length(coalesce(feature_configuration->'highlightsTr', '[]'::jsonb)))::text], '"Sayfanızda ve her kartta kafe menüsü"')
       )
 where id = 'basic'
   and jsonb_typeof(feature_configuration->'highlights') = 'array'
   and not (feature_configuration->'highlights' ? 'Café menu on your page and every card');
