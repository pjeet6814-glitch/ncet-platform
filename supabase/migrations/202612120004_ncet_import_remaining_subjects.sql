-- ============================================================================
-- Migration: 202612120004_ncet_import_remaining_subjects.sql
-- Purpose: Idempotent seed of remaining missing NCET subjects & topics found
--          across all 2026 NCET question papers in import/:
--            - Agriculture (Code 302)
--            - Anthropology (Code 303)
--            - Applied Mathematics (Code 1319)
-- ============================================================================

with ncet_program as (
  select id from public.exam_programs where code = 'NCET' limit 1
)
insert into public.subjects (program_id, name, slug, section_category, display_order, is_active)
select
  ncet_program.id,
  v.name,
  v.slug,
  v.section_category,
  v.display_order,
  true
from ncet_program
cross join (
  values
    ('Agriculture', 'agriculture', 'domain', 18),
    ('Anthropology', 'anthropology', 'domain', 19),
    ('Applied Mathematics', 'applied-mathematics', 'domain', 20)
) as v(name, slug, section_category, display_order)
on conflict (program_id, slug) do nothing;

with ncet_subjects as (
  select s.id, s.slug
  from public.subjects s
  join public.exam_programs p on p.id = s.program_id
  where p.code = 'NCET'
)
insert into public.topics (subject_id, name, slug, display_order, is_active)
select
  ns.id,
  v.topic_name,
  v.topic_slug,
  v.display_order,
  true
from ncet_subjects ns
join (
  values
    ('agriculture', 'Agrometeorology, Genetics & Plant Breeding', 'agrometeorology-genetics-plant-breeding', 1),
    ('agriculture', 'Soil Science, Irrigation & Crop Production', 'soil-science-irrigation-crop-production', 2),
    ('agriculture', 'Horticulture, Livestock & Pest Management', 'horticulture-livestock-pest-management', 3),
    ('anthropology', 'Physical & Biological Anthropology', 'physical-biological-anthropology', 1),
    ('anthropology', 'Archaeological & Prehistoric Cultures', 'archaeological-prehistoric-cultures', 2),
    ('anthropology', 'Social & Cultural Anthropology', 'social-cultural-anthropology', 3),
    ('applied-mathematics', 'Numbers, Quantification & Numerical Applications', 'numbers-quantification-numerical-applications', 1),
    ('applied-mathematics', 'Algebra, Matrices & Calculus', 'algebra-matrices-calculus', 2),
    ('applied-mathematics', 'Probability, Inferential Statistics & Financial Mathematics', 'probability-inferential-statistics-financial-mathematics', 3),
    ('applied-mathematics', 'Linear Programming & Time Series', 'linear-programming-time-series', 4)
) as v(subject_slug, topic_name, topic_slug, display_order)
  on ns.slug = v.subject_slug
on conflict (subject_id, slug) do nothing;

