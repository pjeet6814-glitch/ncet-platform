-- ============================================================================
-- Migration: 202612130001_ncet_additional_subjects_batch2.sql
-- Purpose: Re-activate History (Code 314) and idempotently seed all additional
--          NCET 2026 subjects & topics found in the 36-paper batch:
--            - Fine Arts / Visual Arts / Commercial Art (Code 312)
--            - French (Code 205), Garo (Code 221), German (Code 206),
--              Gujarati (Code 105), Hindi Language and Literature (Code 102),
--              Hindi for Communication (Code 115), Japanese (Code 208),
--              Kannada (Code 106), Khasi (Code 222), Konkani (Code 210)
--            - Geography / Geology (Code 313), Home Science (Code 315),
--              Informatics Practices (Code 1308),
--              Knowledge Tradition - Practices India (Code 316),
--              Legal Studies (Code 317)
-- ============================================================================

with ncet_program as (
  select id from public.exam_programs where code = 'NCET' limit 1
)
update public.subjects
set is_active = true
where program_id in (select id from ncet_program)
  and slug = 'history';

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
    ('Fine Arts / Visual Arts / Commercial Art', 'fine-arts-visual-arts', 'domain', 21),
    ('French', 'french', 'language', 22),
    ('Garo', 'garo', 'language', 23),
    ('Geography / Geology', 'geography-geology', 'domain', 24),
    ('German', 'german', 'language', 25),
    ('Gujarati', 'gujarati', 'language', 26),
    ('Hindi Language and Literature', 'hindi-language-and-literature', 'language', 27),
    ('Hindi for Communication', 'hindi-for-communication', 'language', 28),
    ('Home Science', 'home-science', 'domain', 29),
    ('Informatics Practices', 'informatics-practices', 'domain', 30),
    ('Japanese', 'japanese', 'language', 31),
    ('Kannada', 'kannada', 'language', 32),
    ('Khasi', 'khasi', 'language', 33),
    ('Knowledge Tradition - Practices India', 'knowledge-tradition-practices-india', 'domain', 34),
    ('Konkani', 'konkani', 'language', 35),
    ('Legal Studies', 'legal-studies', 'domain', 36)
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
    ('fine-arts-visual-arts', 'Miniature Painting Schools', 'miniature-painting-schools', 1),
    ('fine-arts-visual-arts', 'Bengal School & Modern Indian Art', 'bengal-school-modern-indian-art', 2),
    ('fine-arts-visual-arts', 'Indian Sculpture, Temple & Folk Art', 'indian-sculpture-temple-folk-art', 3),
    ('french', 'Reading Comprehension & Culture', 'reading-comprehension-culture', 1),
    ('french', 'French Grammar & Verb Usage', 'french-grammar-verb-usage', 2),
    ('french', 'Vocabulary & Expression', 'vocabulary-expression', 3),
    ('garo', 'Reading Comprehension', 'reading-comprehension', 1),
    ('garo', 'Garo Grammar & Sentence Structure', 'garo-grammar-sentence-structure', 2),
    ('garo', 'Vocabulary & Usage', 'vocabulary-usage', 3),
    ('geography-geology', 'Fundamentals of Human Geography', 'fundamentals-of-human-geography', 1),
    ('geography-geology', 'India: People, Resources & Economy', 'india-people-resources-economy', 2),
    ('geography-geology', 'Physical Geography & Geology', 'physical-geography-geology', 3),
    ('german', 'Reading Comprehension & Culture', 'reading-comprehension-culture', 1),
    ('german', 'German Grammar & Syntax', 'german-grammar-syntax', 2),
    ('german', 'Vocabulary & Idioms', 'vocabulary-idioms', 3),
    ('gujarati', 'Reading Comprehension & Prose/Poetry', 'reading-comprehension-prose-poetry', 1),
    ('gujarati', 'Gujarati Grammar', 'gujarati-grammar', 2),
    ('gujarati', 'Vocabulary & Literary Devices', 'vocabulary-literary-devices', 3),
    ('hindi-language-and-literature', 'Reading Comprehension (Gadyansh & Padyansh)', 'hindi-reading-comprehension', 1),
    ('hindi-language-and-literature', 'Hindi Grammar, Ras, Chhand & Alankar', 'hindi-grammar-ras-chhand-alankar', 2),
    ('hindi-language-and-literature', 'Hindi Literature, Vocabulary & Idioms', 'hindi-literature-vocabulary-idioms', 3),
    ('hindi-for-communication', 'Reading Comprehension & Precis Writing', 'hindi-comm-reading-precis', 1),
    ('hindi-for-communication', 'Formal Writing & Mass Communication', 'hindi-comm-formal-writing-media', 2),
    ('hindi-for-communication', 'Functional Grammar & Vocabulary', 'hindi-comm-functional-grammar-vocabulary', 3),
    ('home-science', 'Human Nutrition, Food Science & Dietetics', 'human-nutrition-food-science-dietetics', 1),
    ('home-science', 'Human Development & Family Studies', 'human-development-family-studies', 2),
    ('home-science', 'Textiles, Apparel & Resource Management', 'textiles-apparel-resource-management', 3),
    ('informatics-practices', 'Pandas Data Handling & Visualization', 'pandas-data-handling-visualization', 1),
    ('informatics-practices', 'Database Query using SQL & MySQL', 'database-query-sql-mysql', 2),
    ('informatics-practices', 'Computer Networks & Societal Impacts', 'computer-networks-societal-impacts', 3),
    ('japanese', 'Reading Comprehension & Kanji', 'reading-comprehension-kanji', 1),
    ('japanese', 'Japanese Grammar & Particles', 'japanese-grammar-particles', 2),
    ('japanese', 'Vocabulary & Expressions', 'vocabulary-expressions', 3),
    ('kannada', 'Reading Comprehension & Prose/Poetry', 'reading-comprehension-prose-poetry', 1),
    ('kannada', 'Kannada Grammar', 'kannada-grammar', 2),
    ('kannada', 'Vocabulary & Literature', 'vocabulary-literature', 3),
    ('khasi', 'Reading Comprehension', 'reading-comprehension', 1),
    ('khasi', 'Khasi Grammar & Usage', 'khasi-grammar-usage', 2),
    ('khasi', 'Vocabulary & Literary Expressions', 'vocabulary-literary-expressions', 3),
    ('knowledge-tradition-practices-india', 'Philosophical, Literary & Linguistic Traditions', 'philosophical-literary-linguistic-traditions', 1),
    ('knowledge-tradition-practices-india', 'Science, Mathematics, Ayurveda & Astronomy', 'science-math-ayurveda-astronomy', 2),
    ('knowledge-tradition-practices-india', 'Architecture, Art, Ethics & Governance', 'architecture-art-ethics-governance', 3),
    ('konkani', 'Reading Comprehension', 'reading-comprehension', 1),
    ('konkani', 'Konkani Grammar & Syntax', 'konkani-grammar-syntax', 2),
    ('konkani', 'Vocabulary & Proverbs', 'vocabulary-proverbs', 3),
    ('legal-studies', 'Judiciary, Constitution & Fundamental Rights', 'judiciary-constitution-fundamental-rights', 1),
    ('legal-studies', 'Topics of Law (Contract, Torts, Property, Criminal)', 'topics-of-law', 2),
    ('legal-studies', 'Arbitration, ADR, Human Rights & Legal Profession', 'arbitration-adr-human-rights', 3)
) as v(subject_slug, topic_name, topic_slug, display_order)
  on ns.slug = v.subject_slug
on conflict (subject_id, slug) do nothing;

