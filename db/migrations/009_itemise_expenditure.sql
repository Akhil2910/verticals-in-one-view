-- The total expenditure is now always the sum of its lines. Figures already recorded are kept:
-- miscellaneous becomes a named line, and so does any part of a total that had no breakdown.
-- Safe to run again; scripts/restore-data.mjs does so after loading an older backup.
update projects set other_expenses = other_expenses || jsonb_build_array(jsonb_build_object('name', 'Miscellaneous', 'amount', misc_expenses)), misc_expenses = 0
where misc_expenses > 0;

with lines as (
  select id, travel_expenses + equipment_expenses
    + coalesce((select sum((x->>'amount')::numeric) from jsonb_array_elements(man_hours) x), 0)
    + coalesce((select sum((x->>'amount')::numeric) from jsonb_array_elements(other_expenses) x), 0) as total
  from projects
)
update projects p set
  other_expenses = case when p.expenditure > l.total
    then p.other_expenses || jsonb_build_array(jsonb_build_object('name', 'Entered earlier, no breakdown', 'amount', p.expenditure - l.total))
    else p.other_expenses end,
  expenditure = greatest(p.expenditure, l.total)
from lines l where l.id = p.id and p.expenditure <> l.total;
