-- Manual seed for local/demo use. Run in the Supabase SQL Editor. Not a migration.

delete from public.jobs
where id in (
  '55555555-5555-4555-8555-555555556001',
  '55555555-5555-4555-8555-555555556002',
  '55555555-5555-4555-8555-555555556003',
  '55555555-5555-4555-8555-555555556004',
  '55555555-5555-4555-8555-555555556005',
  '55555555-5555-4555-8555-555555556006',
  '55555555-5555-4555-8555-555555556007',
  '55555555-5555-4555-8555-555555556008',
  '55555555-5555-4555-8555-555555556009',
  '55555555-5555-4555-8555-555555556010',
  '55555555-5555-4555-8555-555555556011',
  '55555555-5555-4555-8555-555555556012',
  '55555555-5555-4555-8555-555555556013'
);

insert into public.jobs (
  id, organization_id, project_id, posted_by, title, department_id,
  category_label, tagline, description, requirements, compensation,
  pay_min, pay_max, pay_unit, currency, engagement, work_mode,
  city, state, duration_text, start_date, min_experience_years,
  languages, status
) values
  (
    '55555555-5555-4555-8555-555555556001',
    '22222222-2222-4222-8222-222222222201', null,
    '10000001-1111-4111-8111-111111111101',
    '[seed] Assistant director (internship)', 2,
    'Independent film', 'Learn the rhythm of a thoughtful set.',
    'Support the 1st AD across call sheets, schedule updates and set coordination on a Mumbai feature.',
    array['Strong organization and clear communication','Prior short-film or student-set experience is welcome'],
    'stipend', 18000, 22000, 'month', 'INR', 'internship', 'on_set',
    'Mumbai', 'Maharashtra', '3 months', '2026-12-15', 0,
    array['hi','en'], 'open'
  ),
  (
    '55555555-5555-4555-8555-555555556002',
    '22222222-2222-4222-8222-222222222203', null,
    '10000007-1111-4111-8111-111111111107',
    '[seed] Editorial intern', 5,
    'Post-production', 'Help shape the first cut.',
    'Assist the editorial team with media organization, selects and assembly edits for a character-led Hindi short.',
    array['Comfort with Premiere Pro or DaVinci Resolve','Attention to detail and reliable file handling'],
    'stipend', 16000, 20000, 'month', 'INR', 'internship', 'hybrid',
    'Mumbai', 'Maharashtra', '10 weeks', '2026-12-21', 0,
    array['hi','en'], 'open'
  ),
  (
    '55555555-5555-4555-8555-555555556003',
    '22222222-2222-4222-8222-222222222202', null,
    '10000003-1111-4111-8111-111111111103',
    '[seed] Script supervisor internship (UNPAID)', 2,
    'Independent short', 'Build continuity skills on set.',
    'Shadow the script supervisor on a small independent Kochi shoot, tracking takes and continuity. This is an unpaid learning placement; travel and meals are provided.',
    array['Careful note-taking and strong attention to detail','Interest in screen continuity and collaborative set work'],
    'unpaid', null, null, 'project', 'INR', 'internship', 'on_set',
    'Kochi', 'Kerala', '4 weeks', '2026-12-28', 0,
    array['ml','en'], 'open'
  ),
  (
    '55555555-5555-4555-8555-555555556004',
    '22222222-2222-4222-8222-222222222204', null,
    '10000005-1111-4111-8111-111111111105',
    '[seed] Casting assistant internship', 10,
    'Streaming series', 'Find the right faces for the story.',
    'Help the Hyderabad casting team coordinate auditions, maintain performer records and prepare session sides.',
    array['Confident, respectful communication with performers','Organized scheduling and basic spreadsheet skills'],
    'stipend', 17000, 21000, 'month', 'INR', 'internship', 'hybrid',
    'Hyderabad', 'Telangana', '12 weeks', '2027-01-05', 0,
    array['te','hi','en'], 'open'
  ),
  (
    '55555555-5555-4555-8555-555555556005',
    '22222222-2222-4222-8222-222222222201', null,
    '10000001-1111-4111-8111-111111111101',
    '[seed] Production assistant', 14,
    'Feature film', 'Keep a busy Mumbai shoot moving.',
    'Join the production team to coordinate transport, distribute daily updates and support departments during a six-week shoot.',
    array['Previous production office or runner experience','Calm communication and willingness to work set hours'],
    'paid', 30000, 38000, 'month', 'INR', 'full_time', 'on_set',
    'Mumbai', 'Maharashtra', '6 months', '2027-01-12', 1,
    array['hi','en','mr'], 'open'
  ),
  (
    '55555555-5555-4555-8555-555555556006',
    '22222222-2222-4222-8222-222222222203', null,
    '10000007-1111-4111-8111-111111111107',
    '[seed] VFX compositor', 9,
    'Feature film', 'Make invisible effects feel real.',
    'Composite practical plates, clean-ups and restrained set extensions for a Mumbai-based Hindi feature.',
    array['Strong Nuke workflow and shot organization','Feature-film compositing experience with a current reel'],
    'paid', 90000, 125000, 'month', 'INR', 'full_time', 'hybrid',
    'Mumbai', 'Maharashtra', '4 months', '2027-01-19', 3,
    array['hi','en'], 'open'
  ),
  (
    '55555555-5555-4555-8555-555555556007',
    '22222222-2222-4222-8222-222222222202', null,
    '10000003-1111-4111-8111-111111111103',
    '[seed] Film editor', 5,
    'Independent feature', 'Find the pulse in every scene.',
    'Edit a Malayalam independent feature in close collaboration with its director and sound team through picture lock.',
    array['Narrative feature editing credits','Avid Media Composer or DaVinci Resolve proficiency'],
    'paid', 80000, 110000, 'month', 'INR', 'full_time', 'hybrid',
    'Kochi', 'Kerala', '4 months', '2027-01-26', 4,
    array['ml','en'], 'open'
  ),
  (
    '55555555-5555-4555-8555-555555556008',
    '22222222-2222-4222-8222-222222222204', null,
    '10000005-1111-4111-8111-111111111105',
    '[seed] Costume designer', 12,
    'Period drama', 'Research-led costumes with lived-in detail.',
    'Design and manage costume breakdowns, fittings and sourcing for a period drama shooting in Hyderabad.',
    array['Period costume research and sourcing experience','Ability to lead a small wardrobe team and maintain continuity'],
    'paid', 95000, 135000, 'month', 'INR', 'full_time', 'on_set',
    'Hyderabad', 'Telangana', '3 months', '2027-02-02', 4,
    array['te','hi','en'], 'open'
  ),
  (
    '55555555-5555-4555-8555-555555556009',
    '22222222-2222-4222-8222-222222222202', null,
    '10000003-1111-4111-8111-111111111103',
    '[seed] Location sound recordist', 8,
    'Independent short', 'Capture clean sync sound on the coast.',
    'Record sync dialogue and coastal atmospheres for a 12-day location shoot around Kochi.',
    array['Production sound kit with reliable wireless and boom setup','Experience managing wind and outdoor dialogue'],
    'paid', 9000, 13000, 'day', 'INR', 'freelance', 'on_set',
    'Kochi', 'Kerala', '12 shoot days', '2027-02-09', 3,
    array['ml','en'], 'open'
  ),
  (
    '55555555-5555-4555-8555-555555556010',
    '22222222-2222-4222-8222-222222222204', null,
    '10000005-1111-4111-8111-111111111105',
    '[seed] Makeup artist', 11,
    'Streaming series', 'Camera-ready character work, every day.',
    'Create natural and character makeup looks for a 16-day Hyderabad series schedule, maintaining continuity between setups.',
    array['Film or episodic set experience','Continuity photographs and hygiene-conscious kit practices'],
    'paid', 6000, 9000, 'day', 'INR', 'freelance', 'on_set',
    'Hyderabad', 'Telangana', '16 shoot days', '2027-02-16', 2,
    array['te','hi','en'], 'open'
  ),
  (
    '55555555-5555-4555-8555-555555556011',
    '22222222-2222-4222-8222-222222222201', null,
    '10000001-1111-4111-8111-111111111101',
    '[seed] Lighting technician', 6,
    'Feature film', 'Build expressive night exteriors.',
    'Work with the gaffer on safe, efficient lighting setups for night exteriors across a three-week Mumbai schedule.',
    array['Recent narrative set experience','Safe handling of lighting equipment and comfort with night shoots'],
    'paid', 8500, 12500, 'day', 'INR', 'freelance', 'on_set',
    'Mumbai', 'Maharashtra', '15 shoot days', '2027-02-23', 3,
    array['hi','en','mr'], 'open'
  ),
  (
    '55555555-5555-4555-8555-555555556012',
    '22222222-2222-4222-8222-222222222203', null,
    '10000007-1111-4111-8111-111111111107',
    '[seed] Stunt coordinator', 15,
    'Action feature', 'Make every beat safe and cinematic.',
    'Plan and coordinate two practical action sequences for a Hindi feature, from rehearsal through shoot-day safety checks.',
    array['Recognized stunt coordination experience','Documented risk assessment and clear performer briefings'],
    'paid', 18000, 26000, 'day', 'INR', 'freelance', 'on_set',
    'Mumbai', 'Maharashtra', '8 shoot days', '2027-02-27', 5,
    array['hi','en'], 'open'
  ),
  (
    '55555555-5555-4555-8555-555555556013',
    '22222222-2222-4222-8222-222222222201', null,
    '10000001-1111-4111-8111-111111111101',
    '[seed] Colourist', 5,
    'Documentary', 'Give the final image a consistent voice.',
    'Grade a 70-minute independent documentary, balancing interview scenes with varied archival and location footage.',
    array['DaVinci Resolve colour workflow','Documentary grading reel and collaborative review process'],
    'paid', 70000, 95000, 'project', 'INR', 'contract', 'remote',
    'Mumbai', 'Maharashtra', '5 weeks', '2027-03-01', 3,
    array['hi','en'], 'open'
  );
