-- 009: the offer of the day comes with every plan; list it on the Basic plan after the café menu.
-- Adds the line once; prices and any other edits made in the admin are left as they are.
update plans
   set feature_configuration = jsonb_set(
         jsonb_set(
           feature_configuration,
           '{highlights}',
           jsonb_insert(feature_configuration->'highlights', array[least(6, jsonb_array_length(feature_configuration->'highlights'))::text], '"Offer of the day on every card"')
         ),
         '{highlightsTr}',
         jsonb_insert(coalesce(feature_configuration->'highlightsTr', '[]'::jsonb), array[least(6, jsonb_array_length(coalesce(feature_configuration->'highlightsTr', '[]'::jsonb)))::text], '"Her kartta günün teklifi"')
       )
 where id = 'basic'
   and jsonb_typeof(feature_configuration->'highlights') = 'array'
   and not (feature_configuration->'highlights' ? 'Offer of the day on every card');
