-- ============================================================================
-- Migration: 202612120003_ncet_additional_subjects_from_papers.sql
-- Purpose: Idempotent seed of missing NCET subjects & topics observed in
--          official 2026 NCET question papers:
--            - English Language and Literature (Code 101)
--            - English for Communication (Code 114)
--            - Computer Science (Code 308)
--            - Engineering Graphics (Code 310)
--          Also adds Introductory Microeconomics topic under Economics (Code 309).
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
    ('English Language and Literature', 'english-language-and-literature', 'language', 14),
    ('English for Communication', 'english-for-communication', 'language', 15),
    ('Computer Science', 'computer-science', 'domain', 16),
    ('Engineering Graphics', 'engineering-graphics', 'domain', 17)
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
    ('english-language-and-literature', 'Reading Comprehension', 'reading-comprehension', 1),
    ('english-language-and-literature', 'Grammar, Voice & Narration', 'grammar-voice-narration', 2),
    ('english-language-and-literature', 'Vocabulary, Idioms & Literary Devices', 'vocabulary-idioms-literary-devices', 3),
    ('english-for-communication', 'Reading Comprehension & Precis', 'reading-comprehension-precis', 1),
    ('english-for-communication', 'Formal Letters, Notices & Presentations', 'formal-letters-notices-presentations', 2),
    ('english-for-communication', 'Grammar, Vocabulary & Listening Skills', 'grammar-vocabulary-listening-skills', 3),
    ('computer-science', 'Database Concepts & SQL', 'database-concepts-sql', 1),
    ('computer-science', 'Computer Networks & Cyber Security', 'computer-networks-cyber-security', 2),
    ('computer-science', 'Python File & Exception Handling', 'python-file-exception-handling', 3),
    ('computer-science', 'Data Structures, Sorting & Searching', 'data-structures-sorting-searching', 4),
    ('engineering-graphics', 'Isometric Projection & Scale', 'isometric-projection-scale', 1),
    ('engineering-graphics', 'Threads, Bolts, Nuts & Fasteners', 'threads-bolts-nuts-fasteners', 2),
    ('engineering-graphics', 'Bearings & Machine Joints', 'bearings-machine-joints', 3),
    ('economics', 'Introductory Microeconomics', 'introductory-microeconomics', 3)
) as v(subject_slug, topic_name, topic_slug, display_order)
  on ns.slug = v.subject_slug
on conflict (subject_id, slug) do nothing;

