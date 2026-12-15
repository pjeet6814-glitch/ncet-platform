-- ============================================================================
-- Migration: 202612150002_demo_4section_mini_exam.sql
-- Purpose: Idempotent seed of a 20-question 4-section NCET Demo Mini CBT exam
--          with English + Hindi bilingual sample questions across:
--            1. Languages (5 questions)
--            2. Domain Subject (5 questions)
--            3. Teaching Aptitude (5 questions)
--            4. General Test (5 questions)
-- ============================================================================

with ncet_program as (
  select id from public.exam_programs where code = 'NCET' limit 1
),
subj_map as (
  select s.id, s.slug
  from public.subjects s
  join ncet_program p on p.id = s.program_id
),
topic_map as (
  select t.id, s.slug as subject_slug, t.slug as topic_slug
  from public.topics t
  join public.subjects s on s.id = t.subject_id
  join ncet_program p on p.id = s.program_id
),
demo_questions(
  q_order,
  section_label,
  subject_slug,
  topic_slug,
  difficulty,
  q_en,
  q_hi,
  a_en,
  a_hi,
  b_en,
  b_hi,
  c_en,
  c_hi,
  d_en,
  d_hi,
  correct_opt,
  explanation,
  source_ref
) as (
  values
    -- Section 1: Languages (5 questions)
    (1, 'Languages', 'english-language-and-literature', 'grammar-voice-narration', 'easy',
     'Choose the correct passive voice form of: "The teacher praised the diligent student."',
     'सही कर्मवाच्य (Passive Voice) चुनें: "The teacher praised the diligent student."',
     'The diligent student is praised by the teacher.', 'The diligent student is praised by the teacher.',
     'The diligent student was praised by the teacher.', 'The diligent student was praised by the teacher.',
     'The diligent student has been praised by the teacher.', 'The diligent student has been praised by the teacher.',
     'The diligent student will be praised by the teacher.', 'The diligent student will be praised by the teacher.',
     'B', 'Simple past active ("praised") converts to "was/were + past participle" in passive voice.', 'NCET Demo CBT Sample 01'),
    (2, 'Languages', 'english-language-and-literature', 'vocabulary-idioms-literary-devices', 'medium',
     'Select the synonym most similar in meaning to "LUCID".',
     '"LUCID" शब्द का सबसे उपयुक्त समानार्थी शब्द चुनें।',
     'Ambiguous', 'अस्पष्ट (Ambiguous)',
     'Clear', 'स्पष्ट (Clear)',
     'Rigid', 'कठोर (Rigid)',
     'Brief', 'संक्षिप्त (Brief)',
     'B', '"Lucid" means expressed clearly and easy to understand.', 'NCET Demo CBT Sample 02'),
    (3, 'Languages', 'english-language-and-literature', 'grammar-voice-narration', 'medium',
     'Identify the sentence with the correct indirect narration of: He said, "I am reading a novel."',
     'सही अप्रत्यक्ष कथन (Indirect Narration) चुनें: He said, "I am reading a novel."',
     'He said that he is reading a novel.', 'He said that he is reading a novel.',
     'He said that he was reading a novel.', 'He said that he was reading a novel.',
     'He told that he reads a novel.', 'He told that he reads a novel.',
     'He said he had read a novel.', 'He said he had read a novel.',
     'B', 'When the reporting verb is in past tense ("said"), present continuous changes to past continuous ("was reading").', 'NCET Demo CBT Sample 03'),
    (4, 'Languages', 'english-language-and-literature', 'vocabulary-idioms-literary-devices', 'easy',
     'What does the idiom "to leave no stone unturned" mean?',
     '"To leave no stone unturned" मुहावरे का क्या अर्थ है?',
     'To abandon a difficult plan early', 'कठिन योजना को जल्दी छोड़ देना',
     'To try every possible course of action', 'हर संभव प्रयास करना',
     'To travel without preparation', 'बिना तैयारी के यात्रा करना',
     'To conceal an error', 'गलती को छिपाना',
     'B', 'The idiom means making every possible effort to achieve a goal.', 'NCET Demo CBT Sample 04'),
    (5, 'Languages', 'english-language-and-literature', 'reading-comprehension', 'hard',
     'Passage: "Balanced formative feedback helps learners recognize gaps early without discouraging curiosity." Which conclusion is directly supported?',
     'गद्यांश: "संतुलित रचनात्मक फीडबैक शिक्षार्थियों को जिज्ञासा कम किए बिना समय पर कमियों को पहचानने में मदद करता है।" कौन-सा निष्कर्ष सीधे समर्थित है?',
     'Formative feedback should replace all final exams.', 'रचनात्मक फीडबैक को सभी अंतिम परीक्षाओं का स्थान लेना चाहिए।',
     'Constructive feedback supports timely improvement while preserving motivation.', 'रचनात्मक फीडबैक प्रेरणा बनाए रखते हुए समय पर सुधार में सहायता करता है।',
     'Curiosity declines whenever feedback is provided.', 'जब भी फीडबैक दिया जाता है तो जिज्ञासा घटती है।',
     'Learners cannot identify mistakes on their own.', 'शिक्षार्थी स्वयं गलतियाँ नहीं पहचान सकते।',
     'B', 'The statement explicitly links balanced formative feedback to early gap recognition and maintaining curiosity.', 'NCET Demo CBT Sample 05'),

    -- Section 2: Domain Subject (Chemistry & Economics topics, 5 questions)
    (6, 'Domain Subject', 'chemistry', 'solutions', 'easy',
     'Which concentration unit is independent of temperature changes?',
     'कौन-सी सांद्रता इकाई तापमान परिवर्तन से स्वतंत्र होती है?',
     'Molarity', 'मोलरता (Molarity)',
     'Molality', 'मोललता (Molality)',
     'Normality', 'नॉर्मलता (Normality)',
     'Volume percentage', 'आयतन प्रतिशत (Volume %)',
     'B', 'Molality depends only on mass (moles of solute per kg of solvent), which does not change with temperature.', 'NCET Demo CBT Sample 06'),
    (7, 'Domain Subject', 'chemistry', 'electrochemistry', 'medium',
     'In a galvanic cell, oxidation occurs at which electrode?',
     'गैल्वेनिक सेल में ऑक्सीकरण (Oxidation) किस इलेक्ट्रोड पर होता है?',
     'Anode', 'एनोड (Anode)',
     'Cathode', 'कैथोड (Cathode)',
     'Salt bridge', 'लवण सेतु (Salt bridge)',
     'Reference wire', 'संदर्भ तार (Reference wire)',
     'A', 'Oxidation always occurs at the anode, while reduction takes place at the cathode.', 'NCET Demo CBT Sample 07'),
    (8, 'Domain Subject', 'chemistry', 'chemical-kinetics', 'medium',
     'For a first-order reaction, how does the half-life t_1/2 depend on initial concentration [R]0?',
     'प्रथम कोटि की अभिक्रिया के लिए अर्ध-आयु (t_1/2) प्रारंभिक सांद्रता [R]0 पर कैसे निर्भर करती है?',
     'Directly proportional to [R]0', '[R]0 के अनुक्रमानुपाती',
     'Inversely proportional to [R]0', '[R]0 के व्युत्क्रमानुपाती',
     'Independent of [R]0', '[R]0 से स्वतंत्र',
     'Proportional to [R]0^2', '[R]0^2 के अनुक्रमानुपाती',
     'C', 'For a first-order reaction, t_1/2 = 0.693 / k, which does not depend on [R]0.', 'NCET Demo CBT Sample 08'),
    (9, 'Domain Subject', 'chemistry', 'biomolecules', 'easy',
     'Which vitamin deficiency is primarily associated with scurvy?',
     'स्कर्वी रोग मुख्य रूप से किस विटामिन की कमी से होता है?',
     'Vitamin A', 'विटामिन A',
     'Vitamin B12', 'विटामिन B12',
     'Vitamin C', 'विटामिन C',
     'Vitamin D', 'विटामिन D',
     'C', 'Scurvy is caused by a deficiency of ascorbic acid (Vitamin C).', 'NCET Demo CBT Sample 09'),
    (10, 'Domain Subject', 'chemistry', 'coordination-compounds', 'hard',
     'What is the coordination number of Cobalt in [Co(en)2Cl2]+ (where en = ethane-1,2-diamine)?',
     '[Co(en)2Cl2]+ में कोबाल्ट की उपसहसंयोजन संख्या क्या है (जहाँ en = एथेन-1,2-डाइएमीन)?',
     '4', '4',
     '5', '5',
     '6', '6',
     '2', '2',
     'C', 'Each "en" ligand is bidentate (2 donor atoms x 2 = 4) and two Cl- ligands contribute 2, giving 4 + 2 = 6.', 'NCET Demo CBT Sample 10'),

    -- Section 3: Teaching Aptitude (5 questions)
    (11, 'Teaching Aptitude', 'teaching-aptitude', 'nature-of-teaching', 'easy',
     'Which approach best reflects learner-centred pedagogy in a classroom?',
     'कक्षा में शिक्षार्थी-केंद्रित शिक्षणशास्त्र (Learner-centred pedagogy) को सबसे बेहतर कौन दर्शाता है?',
     'Only reading notes aloud without student questions', 'छात्रों के प्रश्नों के बिना केवल नोट्स पढ़कर सुनाना',
     'Encouraging inquiry, dialogue, and active student participation', 'जिज्ञासा, संवाद और सक्रिय छात्र भागीदारी को प्रोत्साहित करना',
     'Memorizing definitions without context', 'संदर्भ के बिना परिभाषाएँ रटना',
     'Evaluating students strictly once a year', 'वर्ष में केवल एक बार कठोर मूल्यांकन करना',
     'B', 'Learner-centred classrooms place active student inquiry, reflection, and participation at the core.', 'NCET Demo CBT Sample 11'),
    (12, 'Teaching Aptitude', 'teaching-aptitude', 'evaluation-and-assessment', 'medium',
     'What is the primary purpose of diagnostic assessment during teaching?',
     'शिक्षण के दौरान नैदानिक मूल्यांकन (Diagnostic Assessment) का मुख्य उद्देश्य क्या है?',
     'Assigning final annual ranks', 'अंतिम वार्षिक रैंक प्रदान करना',
     'Identifying specific learning gaps and misconceptions early', 'सीखने की विशिष्ट कमियों और भ्रांतियों की समय पर पहचान करना',
     'Eliminating classroom practice exercises', 'कक्षा अभ्यास कार्यों को समाप्त करना',
     'Reducing instructional feedback', 'शैक्षिक फीडबैक कम करना',
     'B', 'Diagnostic assessment helps teachers pinpoint conceptual gaps so targeted remedial instruction can follow.', 'NCET Demo CBT Sample 12'),
    (13, 'Teaching Aptitude', 'teaching-aptitude', 'learner-characteristics', 'easy',
     'In an inclusive classroom, how should a teacher respond to diverse learning paces?',
     'समावेशी कक्षा में शिक्षक को विविध सीखने की गति के प्रति कैसा दृष्टिकोण रखना चाहिए?',
     'Use varied instructional scaffolds and flexible activities', 'विविध शिक्षण सहायता और लचीली गतिविधियों का उपयोग करना',
     'Teach strictly at one fixed pace for everyone', 'सभी के लिए केवल एक ही निश्चित गति से पढ़ाना',
     'Exclude slower learners from group tasks', 'धीमी गति से सीखने वालों को समूह कार्यों से बाहर रखना',
     'Focus attention only on top scorers', 'केवल शीर्ष अंक लाने वालों पर ध्यान देना',
     'A', 'Inclusive teaching relies on differentiated scaffolding and flexible participation methods.', 'NCET Demo CBT Sample 13'),
    (14, 'Teaching Aptitude', 'teaching-aptitude', 'teaching-methods-and-aids', 'medium',
     'Why are concrete visual aids especially effective when introducing abstract concepts?',
     'अमूर्त अवधारणाओं को प्रस्तुत करते समय ठोस दृश्य सहायक सामग्री विशेष रूप से प्रभावी क्यों होती है?',
     'They remove the need for teacher explanations', 'वे शिक्षक की व्याख्या की आवश्यकता समाप्त कर देती हैं',
     'They bridge familiar observation with abstract reasoning', 'वे परिचित अवलोकन को अमूर्त तर्क से जोड़ती हैं',
     'They guarantee every student scores 100%', 'वे हर छात्र को 100% अंक की गारंटी देती हैं',
     'They replace textbooks permanently', 'वे पाठ्यपुस्तकों का स्थायी स्थान ले लेती हैं',
     'B', 'Visual representations anchor new abstract ideas to observable mental models.', 'NCET Demo CBT Sample 14'),
    (15, 'Teaching Aptitude', 'teaching-aptitude', 'evaluation-and-assessment', 'hard',
     'A student consistently solves numerical problems correctly when shown step-by-step hints but struggles on unprompted word problems. What does this indicate?',
     'एक छात्र चरण-दर-चरण संकेत मिलने पर संख्यात्मक प्रश्न सही हल करता है, लेकिन बिना संकेत वाले शब्द-प्रश्नों में कठिनाई महसूस करता है। यह क्या दर्शाता है?',
     'Lack of basic arithmetic tables', 'बुनियादी पहाड़ों की कमी',
     'Difficulty translating problem statements into mathematical models independently', 'समस्या कथनों को स्वतंत्र रूप से गणितीय रूप में बदलने में कठिनाई',
     'Complete mastery of problem-solving transfer', 'समस्या-समाधान स्थानांतरण में पूर्ण दक्षता',
     'Disinterest in classroom activities', 'कक्षा गतिविधियों में अरुचि',
     'B', 'Correct execution with hints shows procedural skill, while difficulty with word problems points to problem formulation and transfer gaps.', 'NCET Demo CBT Sample 15'),

    -- Section 4: General Test (5 questions)
    (16, 'General Test', 'general-test', 'quantitative-reasoning', 'easy',
     'A train travels 180 km in 3 hours at a uniform speed. How far will it travel in 5 hours at the same speed?',
     'एक रेलगाड़ी एकसमान गति से 3 घंटे में 180 किमी चलती है। उसी गति से वह 5 घंटे में कितनी दूरी तय करेगी?',
     '240 km', '240 किमी',
     '280 km', '280 किमी',
     '300 km', '300 किमी',
     '320 km', '320 किमी',
     'C', 'Speed = 180 / 3 = 60 km/h. Distance in 5 hours = 60 x 5 = 300 km.', 'NCET Demo CBT Sample 16'),
    (17, 'General Test', 'general-test', 'logical-and-analytical-reasoning', 'medium',
     'Find the next term in the number series: 3, 7, 15, 31, 63, ?',
     'संख्या श्रृंखला में अगला पद ज्ञात करें: 3, 7, 15, 31, 63, ?',
     '95', '95',
     '125', '125',
     '127', '127',
     '131', '131',
     'C', 'Each term follows (previous x 2) + 1: 63 x 2 + 1 = 127.', 'NCET Demo CBT Sample 17'),
    (18, 'General Test', 'general-test', 'general-awareness', 'easy',
     'Which Article of the Constitution of India guarantees the Right to Equality before the law?',
     'भारतीय संविधान का कौन-सा अनुच्छेद विधि के समक्ष समानता के अधिकार की गारंटी देता है?',
     'Article 14', 'अनुच्छेद 14',
     'Article 19', 'अनुच्छेद 19',
     'Article 21', 'अनुच्छेद 21',
     'Article 32', 'अनुच्छेद 32',
     'A', 'Article 14 provides equality before the law and equal protection of the laws within India.', 'NCET Demo CBT Sample 18'),
    (19, 'General Test', 'general-test', 'quantitative-reasoning', 'medium',
     'If the cost price of 12 pens equals the selling price of 10 pens, what is the profit percentage?',
     'यदि 12 पेनों का क्रय मूल्य 10 पेनों के विक्रय मूल्य के बराबर है, तो लाभ प्रतिशत क्या है?',
     '15%', '15%',
     '20%', '20%',
     '25%', '25%',
     '16.67%', '16.67%',
     'B', 'Profit = (12 - 10) / 10 x 100 = 20%.', 'NCET Demo CBT Sample 19'),
    (20, 'General Test', 'general-test', 'logical-and-analytical-reasoning', 'hard',
     'All squares are rectangles. No rectangle is a circle. Which conclusion logically follows?',
     'सभी वर्ग आयत हैं। कोई भी आयत वृत्त नहीं है। तार्किक रूप से कौन-सा निष्कर्ष निकलता है?',
     'Some squares are circles.', 'कुछ वर्ग वृत्त हैं।',
     'No square is a circle.', 'कोई भी वर्ग वृत्त नहीं है।',
     'All rectangles are squares.', 'सभी आयत वर्ग हैं।',
     'Some circles are squares.', 'कुछ वृत्त वर्ग हैं।',
     'B', 'Since every square is inside rectangles and rectangles have zero overlap with circles, no square can be a circle.', 'NCET Demo CBT Sample 20')
),
inserted_questions as (
  insert into public.questions (
    subject_id,
    topic_id,
    question_text,
    question_text_hi,
    question_type,
    option_a,
    option_a_hi,
    option_b,
    option_b_hi,
    option_c,
    option_c_hi,
    option_d,
    option_d_hi,
    correct_option,
    explanation,
    difficulty,
    source_reference,
    verification_status,
    publication_status
  )
  select
    s.id,
    t.id,
    dq.q_en,
    dq.q_hi,
    'mcq_single',
    dq.a_en,
    dq.a_hi,
    dq.b_en,
    dq.b_hi,
    dq.c_en,
    dq.c_hi,
    dq.d_en,
    dq.d_hi,
    dq.correct_opt,
    dq.explanation,
    dq.difficulty,
    dq.source_ref,
    'approved',
    'published'
  from demo_questions dq
  join subj_map s on s.slug = dq.subject_slug
  left join topic_map t on t.subject_slug = dq.subject_slug and t.topic_slug = dq.topic_slug
  where not exists (
    select 1 from public.questions q where q.source_reference = dq.source_ref
  )
  returning id, source_reference
),
all_demo_q as (
  select q.id, dq.q_order, dq.section_label
  from demo_questions dq
  join public.questions q on q.source_reference = dq.source_ref
),
upserted_exam as (
  insert into public.exams (
    program_id,
    subject_id,
    topic_id,
    title,
    slug,
    description,
    mode,
    duration_minutes,
    total_questions,
    positive_marks,
    negative_marks,
    instructions,
    section_configs,
    is_custom_retry,
    publication_status
  )
  select
    p.id,
    null,
    null,
    'NCET Demo: 4-Section Mini CBT (20 Questions)',
    'ncet-demo-4-section-mini-cbt',
    'End-to-end 20-question bilingual NCET demo exam spanning Languages, Domain Subject, Teaching Aptitude, and General Test (+4/-1).',
    'full_length',
    20,
    20,
    4.00,
    1.00,
    '[
      "Demo 4-section full-length pattern: 5 questions each from Languages, Domain Subject, Teaching Aptitude, and General Test.",
      "Switch between English and Hindi using the header language toggle on bilingual questions.",
      "Marking scheme: +4 marks for a correct answer, -1 mark for an incorrect answer, 0 for unattempted.",
      "Answers save automatically and submit automatically when the server deadline expires."
    ]'::jsonb,
    '[
      {"label": "Languages", "questionCount": 5},
      {"label": "Domain Subject", "questionCount": 5},
      {"label": "Teaching Aptitude", "questionCount": 5},
      {"label": "General Test", "questionCount": 5}
    ]'::jsonb,
    false,
    'published'
  from ncet_program p
  on conflict (slug) do update set
    title = excluded.title,
    description = excluded.description,
    section_configs = excluded.section_configs,
    publication_status = 'published'
  returning id
)
insert into public.exam_questions (exam_id, question_id, question_order, section_label)
select
  e.id,
  dq.id,
  dq.q_order,
  dq.section_label
from upserted_exam e
cross join all_demo_q dq
on conflict (exam_id, question_id) do nothing;

