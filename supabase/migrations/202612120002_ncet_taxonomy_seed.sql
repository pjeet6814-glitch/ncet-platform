-- ============================================================================
-- Migration: 202612120002_ncet_taxonomy_seed.sql
-- Purpose: Idempotent seed of core NCET (4-Year ITEP) subject categories
--          and foundational syllabus topics. Contains ONLY structural exam
--          taxonomy—never student data or unpublished questions.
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
    ('English', 'english', 'language', 1),
    ('Hindi', 'hindi', 'language', 2),
    ('Teaching Aptitude', 'teaching-aptitude', 'teaching_aptitude', 3),
    ('General Test', 'general-test', 'general_test', 4),
    ('Mathematics', 'mathematics', 'domain', 5),
    ('Physics', 'physics', 'domain', 6),
    ('Chemistry', 'chemistry', 'domain', 7),
    ('Biology', 'biology', 'domain', 8),
    ('History', 'history', 'domain', 9),
    ('Political Science', 'political-science', 'domain', 10),
    ('Economics', 'economics', 'domain', 11),
    ('Accountancy', 'accountancy', 'domain', 12),
    ('Business Studies', 'business-studies', 'domain', 13)
) as v(name, slug, section_category, display_order)
on conflict (program_id, slug) do nothing;

-- Foundational topics per core NCET section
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
    ('english', 'Reading Comprehension', 'reading-comprehension', 1),
    ('english', 'Vocabulary & Synonyms/Antonyms', 'vocabulary-synonyms-antonyms', 2),
    ('english', 'Grammar & Sentence Correction', 'grammar-sentence-correction', 3),
    ('hindi', 'Apathit Gadyansh (Reading Comprehension)', 'apathit-gadyansh', 1),
    ('hindi', 'Vyakaran (Grammar & Usage)', 'vyakaran', 2),
    ('hindi', 'Shabdavali (Vocabulary)', 'shabdavali', 3),
    ('teaching-aptitude', 'Nature & Objectives of Teaching', 'nature-objectives-of-teaching', 1),
    ('teaching-aptitude', 'Learner Characteristics & Needs', 'learner-characteristics-needs', 2),
    ('teaching-aptitude', 'Classroom Communication & Management', 'classroom-communication-management', 3),
    ('teaching-aptitude', 'Evaluation & Inclusive Education', 'evaluation-inclusive-education', 4),
    ('general-test', 'General Knowledge & Current Affairs', 'general-knowledge-current-affairs', 1),
    ('general-test', 'Quantitative Reasoning & Arithmetic', 'quantitative-reasoning-arithmetic', 2),
    ('general-test', 'Logical & Analytical Reasoning', 'logical-analytical-reasoning', 3),
    ('mathematics', 'Relations, Functions & Algebra', 'relations-functions-algebra', 1),
    ('mathematics', 'Calculus & Differential Equations', 'calculus-differential-equations', 2),
    ('mathematics', 'Vectors, 3D Geometry & Probability', 'vectors-3d-geometry-probability', 3),
    ('physics', 'Electrostatics & Current Electricity', 'electrostatics-current-electricity', 1),
    ('physics', 'Magnetism & Electromagnetic Induction', 'magnetism-electromagnetic-induction', 2),
    ('physics', 'Optics & Modern Physics', 'optics-modern-physics', 3),
    ('chemistry', 'Solutions, Electrochemistry & Kinetics', 'solutions-electrochemistry-kinetics', 1),
    ('chemistry', 'Coordination & d/f-Block Elements', 'coordination-df-block-elements', 2),
    ('chemistry', 'Organic Chemistry & Biomolecules', 'organic-chemistry-biomolecules', 3),
    ('biology', 'Reproduction & Genetics', 'reproduction-genetics', 1),
    ('biology', 'Biotechnology & Applications', 'biotechnology-applications', 2),
    ('biology', 'Ecology & Environment', 'ecology-environment', 3),
    ('history', 'Ancient & Medieval Indian History', 'ancient-medieval-indian-history', 1),
    ('history', 'Modern Indian History & National Movement', 'modern-indian-history', 2),
    ('political-science', 'Contemporary World Politics', 'contemporary-world-politics', 1),
    ('political-science', 'Politics in India Since Independence', 'politics-in-india-since-independence', 2),
    ('economics', 'Introductory Macroeconomics', 'introductory-macroeconomics', 1),
    ('economics', 'Indian Economic Development', 'indian-economic-development', 2),
    ('accountancy', 'Accounting for Partnership & Companies', 'accounting-partnership-companies', 1),
    ('accountancy', 'Financial Statement Analysis', 'financial-statement-analysis', 2),
    ('business-studies', 'Principles & Functions of Management', 'principles-functions-management', 1),
    ('business-studies', 'Business Finance & Marketing', 'business-finance-marketing', 2)
) as v(subject_slug, topic_name, topic_slug, display_order)
  on ns.slug = v.subject_slug
on conflict (subject_id, slug) do nothing;

