-- =====================================================================
-- CREWLINE PROTOTYPE SEED DATA
-- Run once in the Supabase SQL Editor on a fresh schema.
-- Demo login: aditi.rao@studio.in / DemoPass123!
-- =====================================================================

begin;

-- Fixed UUIDs so every teammate & screen references the exact same rows
do $$
declare
  -- Users
  u_aditi   uuid := '10000001-1111-4111-8111-111111111101';
  u_kabir   uuid := '10000002-1111-4111-8111-111111111102';
  u_meera   uuid := '10000003-1111-4111-8111-111111111103';
  u_rohan   uuid := '10000004-1111-4111-8111-111111111104';
  u_sana    uuid := '10000005-1111-4111-8111-111111111105';
  u_dev     uuid := '10000006-1111-4111-8111-111111111106';
  u_arjun   uuid := '10000007-1111-4111-8111-111111111107';

  -- Organizations
  o_parallel  uuid := '22222222-2222-4222-8222-222222222201';
  o_coastline uuid := '22222222-2222-4222-8222-222222222202';
  o_frame     uuid := '22222222-2222-4222-8222-222222222203';
  o_monsoon   uuid := '22222222-2222-4222-8222-222222222204';

  -- Collective
  c_mumbai    uuid := '33333333-3333-4333-8333-333333333301';

  -- Projects
  p_coast     uuid := '44444444-4444-4444-8444-444444444401';
  p_local     uuid := '44444444-4444-4444-8444-444444444402';
  p_rain      uuid := '44444444-4444-4444-8444-444444444403';

  -- Jobs
  j_editor    uuid := '55555555-5555-4555-8555-555555555501';
  j_sound     uuid := '55555555-5555-4555-8555-555555555502';
  j_vfx       uuid := '55555555-5555-4555-8555-555555555503';
  j_makeup    uuid := '55555555-5555-4555-8555-555555555504';
  j_lighting  uuid := '55555555-5555-4555-8555-555555555505';
  j_costume   uuid := '55555555-5555-4555-8555-555555555506';

  -- Posts & Media
  m_bts       uuid := '66666666-6666-4666-8666-666666666601';
  m_reel      uuid := '66666666-6666-4666-8666-666666666602';
  post_1      uuid := '77777777-7777-4777-8777-777777777701';
  post_2      uuid := '77777777-7777-4777-8777-777777777702';

  -- Conversation
  conv_1      uuid := '88888888-8888-4888-8888-888888888801';

  v_pw_hash   text := extensions.crypt('DemoPass123!', extensions.gen_salt('bf'));
begin
  -- -------------------------------------------------------------------
  -- 1. AUTH USERS (triggers handle_new_user -> creates profiles + wallets)
  -- -------------------------------------------------------------------
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values
    (u_aditi, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'aditi.rao@studio.in',   v_pw_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Aditi Rao"}',   now(), now()),
    (u_kabir, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kabir.menon@studio.in', v_pw_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Kabir Menon"}', now(), now()),
    (u_meera, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'meera.nair@studio.in',  v_pw_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Meera Nair"}',  now(), now()),
    (u_rohan, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rohan.shah@studio.in',  v_pw_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Rohan Shah"}',  now(), now()),
    (u_sana,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sana.sheikh@studio.in', v_pw_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Sana Sheikh"}', now(), now()),
    (u_dev,   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'dev.iyer@studio.in',    v_pw_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Dev Iyer"}',    now(), now()),
    (u_arjun, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'arjun.sen@studio.in',   v_pw_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Arjun Sen"}',   now(), now());

  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  select gen_random_uuid(), id, jsonb_build_object('sub', id::text, 'email', email), 'email', id::text, now(), now(), now()
  from auth.users
  where id in (u_aditi, u_kabir, u_meera, u_rohan, u_sana, u_dev, u_arjun);

  -- -------------------------------------------------------------------
  -- 2. PROFILES (update rows created by handle_new_user trigger)
  -- -------------------------------------------------------------------
  update public.profiles set
    username = 'aditi.rao', full_name = 'Aditi Rao',
    headline = 'Cinematographer / Visual storyteller', primary_role = 'Cinematographer',
    bio = 'I work at the intersection of natural light and honest storytelling. Open to features, documentaries and meaningful collaborations across India.',
    avatar_url = '/images/aditi.jpg', cover_url = '/images/last-local.jpg',
    city = 'Mumbai', state = 'Maharashtra', languages = array['hi','en','mr'],
    years_experience = 8, availability = 'available_from', available_from = current_date + 10,
    intents = array['showcase','discover','hire'], is_verified = true, onboarding_completed = true
  where id = u_aditi;

  update public.profiles set
    username = 'kabir.menon', full_name = 'Kabir Menon',
    headline = 'Sound designer / Location recordist', primary_role = 'Sound designer',
    bio = 'Capturing the rhythm of cities and quiet interiors for independent cinema across South India.',
    avatar_url = '/images/kabir.jpg', city = 'Bengaluru', state = 'Karnataka', languages = array['en','hi','ml','kn'],
    years_experience = 6, availability = 'available', intents = array['showcase','discover'],
    is_verified = true, onboarding_completed = true
  where id = u_kabir;

  update public.profiles set
    username = 'meera.nair', full_name = 'Meera Nair',
    headline = 'Production designer / Art direction', primary_role = 'Production designer',
    bio = 'Building lived-in worlds for Malayalam and Hindi independent features.',
    avatar_url = '/images/meera.jpg', city = 'Kochi', state = 'Kerala', languages = array['ml','en','hi'],
    years_experience = 9, availability = 'available', intents = array['showcase','discover'],
    is_verified = true, onboarding_completed = true
  where id = u_meera;

  update public.profiles set
    username = 'rohan.shah', full_name = 'Rohan Shah',
    headline = 'Film editor / Narrative & documentary', primary_role = 'Editor',
    bio = 'Character-driven narrative editor working in Avid and DaVinci Resolve.',
    avatar_url = '/images/rohan.jpg', city = 'Pune', state = 'Maharashtra', languages = array['hi','en','mr'],
    years_experience = 5, availability = 'available', intents = array['showcase','discover'],
    is_verified = true, onboarding_completed = true
  where id = u_rohan;

  update public.profiles set
    username = 'sana.sheikh', full_name = 'Sana Sheikh',
    headline = 'Costume designer / Period & contemporary', primary_role = 'Costume designer',
    bio = 'Research-led costume design and textile sourcing for period dramas and features.',
    avatar_url = '/images/sana.jpg', city = 'Hyderabad', state = 'Telangana', languages = array['hi','en','te'],
    years_experience = 7, availability = 'available', intents = array['showcase','discover'],
    is_verified = true, onboarding_completed = true
  where id = u_sana;

  update public.profiles set
    username = 'dev.iyer', full_name = 'Dev Iyer',
    headline = 'Lighting technician / Gaffer', primary_role = 'Lighting technician',
    bio = 'Twelve years of studio and location lighting across Tamil, Hindi and indie sets.',
    avatar_url = '/images/dev.jpg', city = 'Chennai', state = 'Tamil Nadu', languages = array['ta','en','hi'],
    years_experience = 12, availability = 'available_from', available_from = current_date + 14,
    intents = array['showcase','discover'], is_verified = true, onboarding_completed = true
  where id = u_dev;

  update public.profiles set
    username = 'arjun.sen', full_name = 'Arjun Sen',
    headline = 'Director / Writer', primary_role = 'Director',
    bio = 'Independent filmmaker telling coastal and urban stories.',
    avatar_url = '/images/kabir.jpg', city = 'Mumbai', state = 'Maharashtra', languages = array['hi','en','bn'],
    years_experience = 10, availability = 'available', intents = array['discover','hire'],
    is_verified = true, onboarding_completed = true
  where id = u_arjun;

  -- Profile departments (IDs from 0001_initial_schema.sql)
  insert into public.profile_departments (profile_id, department_id, is_primary) values
    (u_aditi, 3, true),  -- Cinematography
    (u_kabir, 8, true),  -- Sound & music
    (u_meera, 13, true), -- Art & set design
    (u_rohan, 5, true),  -- Editing
    (u_sana,  12, true), -- Costume & styling
    (u_dev,   6, true),  -- Lighting & grip
    (u_arjun, 2, true);  -- Direction

  -- Profile tags (gear / software / specialty / genre)
  insert into public.profile_tags (profile_id, tag, kind, position) values
    (u_aditi, 'ARRI Alexa',       'gear',      1),
    (u_aditi, '35mm',             'gear',      2),
    (u_aditi, 'Documentary',      'genre',     3),
    (u_kabir, 'Location sound',   'specialty', 1),
    (u_kabir, 'Mixing',           'specialty', 2),
    (u_meera, 'Art direction',    'specialty', 1),
    (u_meera, 'Set design',       'specialty', 2),
    (u_rohan, 'Avid',             'software',  1),
    (u_rohan, 'DaVinci Resolve',  'software',  2),
    (u_sana,  'Period costume',   'specialty', 1),
    (u_sana,  'Styling',          'specialty', 2),
    (u_dev,   'Gaffer',           'specialty', 1),
    (u_dev,   'Studio lighting',  'specialty', 2);

  -- -------------------------------------------------------------------
  -- 3. ORGANIZATIONS & COLLECTIVE
  -- -------------------------------------------------------------------
  insert into public.organizations (id, name, slug, city, state, is_verified, created_by) values
    (o_parallel,  'Parallel Pictures',    'parallel-pictures',    'Mumbai',    'Maharashtra', true, u_aditi),
    (o_coastline, 'Coastline Collective', 'coastline-collective', 'Kochi',     'Kerala',      true, u_meera),
    (o_frame,     'Frame by Frame',       'frame-by-frame',       'Mumbai',    'Maharashtra', true, u_arjun),
    (o_monsoon,   'Monsoon Studios',      'monsoon-studios',      'Hyderabad', 'Telangana',   true, u_sana);

  -- Aditi is an owner of Parallel Pictures so Recruiter Studio works when logged in as Aditi
  insert into public.organization_members (organization_id, profile_id, role) values
    (o_parallel,  u_aditi, 'owner'),
    (o_parallel,  u_arjun, 'recruiter'),
    (o_coastline, u_meera, 'owner'),
    (o_frame,     u_arjun, 'owner'),
    (o_monsoon,   u_sana,  'owner');

  insert into public.collectives (id, slug, name, focus, region, about, created_by) values
    (c_mumbai, 'mumbai-film-collective', 'Mumbai Film Collective', 'Independent cinema', 'India',
     'A community of independent filmmakers, crew and storytellers working across Mumbai.', u_aditi);

  insert into public.collective_members (collective_id, profile_id, is_admin) values
    (c_mumbai, u_aditi, true),
    (c_mumbai, u_arjun, false),
    (c_mumbai, u_rohan, false),
    (c_mumbai, u_kabir, false);

  -- -------------------------------------------------------------------
  -- 4. PROJECTS, POSITIONS & VERIFIED CREDITS
  -- -------------------------------------------------------------------
  insert into public.projects (
    id, owner_id, organization_id, title, type, summary, cover_url,
    city, state, language, status, compensation, start_date, release_year, commitments
  ) values
    (p_coast, u_arjun, o_parallel, 'Stories from the coast', 'short',
     'A tender portrait of a fishing village finding its voice. Join a cross-disciplinary crew making cinema with care.',
     '/images/coast-cover.jpg', 'Kochi', 'Kerala', 'ml', 'recruiting', 'paid', '2027-01-06', null,
     array['fair_pay','safe_sets','inclusive_crews','credit_for_all']),
    (p_local, u_arjun, o_parallel, 'The Last Local', 'feature',
     'Three nights across Mumbai''s suburban rail network.',
     '/images/last-local.jpg', 'Mumbai', 'Maharashtra', 'hi', 'released', 'paid', '2024-02-01', 2024,
     array['fair_pay','safe_sets','credit_for_all']),
    (p_rain, u_arjun, o_parallel, 'A House of Rain', 'feature',
     'An intimate monsoon drama set in coastal Maharashtra.',
     '/images/coast-cover.jpg', 'Mumbai', 'Maharashtra', 'mr', 'recruiting', 'paid', '2027-03-01', null,
     array['fair_pay','safe_sets','inclusive_crews']);

  -- Crew grid for "Stories from the coast" (Screen 08)
  insert into public.project_positions (project_id, department_id, title, status, profile_id) values
    (p_coast, 2,  'Director',           'confirmed', u_arjun),
    (p_coast, 3,  'Cinematographer',    'confirmed', u_aditi),
    (p_coast, 5,  'Editor',             'open',      null),
    (p_coast, 8,  'Sound recordist',    'open',      null),
    (p_coast, 12, 'Costume designer',   'open',      null),
    (p_coast, 14, 'Production crew',    'open',      null);

  -- Verified credits (drives stats, Selected Credit, and Verified credits only filter)
  insert into public.project_credits (
    project_id, profile_id, department_id, role_title, year, status, created_by, verified_by, verified_at, is_selected
  ) values
    (p_local, u_aditi, 3,  'Director of Photography', 2024, 'verified', u_arjun, u_aditi, now(), true),
    (p_local, u_kabir, 8,  'Sound Designer',          2024, 'verified', u_arjun, u_kabir, now(), true),
    (p_local, u_meera, 13, 'Production Designer',     2024, 'verified', u_arjun, u_meera, now(), true),
    (p_local, u_rohan, 5,  'Lead Editor',             2024, 'verified', u_arjun, u_rohan, now(), true),
    (p_local, u_sana,  12, 'Costume Designer',        2024, 'verified', u_arjun, u_sana,  now(), true),
    (p_local, u_dev,   6,  'Gaffer',                  2024, 'verified', u_arjun, u_dev,   now(), true);

  -- -------------------------------------------------------------------
  -- 5. MEDIA, PORTFOLIO & FEED POSTS (Screens 03 & 06)
  -- -------------------------------------------------------------------
  insert into public.media_assets (id, owner_id, kind, storage_path, thumbnail_url, duration_seconds) values
    (m_bts,  u_aditi, 'video', '/images/last-local.jpg',  '/images/last-local.jpg',  42),
    (m_reel, u_aditi, 'video', '/images/coast-cover.jpg', '/images/coast-cover.jpg', 125);

  insert into public.portfolio_items (profile_id, media_id, title, label, description, is_featured, position) values
    (u_aditi, m_reel, 'The Last Local', 'SHOWREEL 2024',
     'Selected frames from independent features and documentaries.', true, 1);

  insert into public.posts (id, author_id, kind, body, label, project_id, department_id, collective_id, created_at) values
    (post_1, u_aditi, 'behind_the_scenes',
     'Three nights. One incredible crew. A few frames from our latest independent feature, The Last Local. Every department made this possible.',
     'BEHIND THE SCENES / 00:42', p_local, 3, c_mumbai, now() - interval '2 hours'),
    (post_2, u_kabir, 'post',
     'A city has a rhythm before it has a score. Field notes from Kochi.',
     null, p_coast, 8, c_mumbai, now() - interval '5 hours');

  insert into public.post_media (post_id, media_id, position) values (post_1, m_bts, 1);

  -- Bookmarks so saved_by_departments(post_1) returns Cinematography, Editing, Lighting & grip
  insert into public.bookmarks (user_id, target_type, target_id) values
    (u_rohan, 'post', post_1),
    (u_dev,   'post', post_1),
    (u_meera, 'post', post_1);

  -- Connections
  insert into public.connections (requester_id, addressee_id, status, responded_at) values
    (u_aditi, u_kabir, 'accepted', now()),
    (u_aditi, u_meera, 'accepted', now()),
    (u_aditi, u_arjun, 'accepted', now());

  -- -------------------------------------------------------------------
  -- 6. OPPORTUNITIES & RECRUITER PIPELINE (Screens 07 & 09)
  -- -------------------------------------------------------------------
  insert into public.jobs (
    id, organization_id, project_id, posted_by, title, department_id, category_label, tagline,
    description, requirements, compensation, pay_min, pay_max, pay_unit, engagement, work_mode,
    city, state, duration_text, start_date, min_experience_years, languages, status
  ) values
    (j_editor, o_parallel, p_coast, u_aditi, 'Film editor', 5, 'Independent film', 'Shape a story worth telling.',
     'We''re looking for a thoughtful editor for Stories from the coast, a Malayalam short film. Work closely with our director and sound team to build a quiet, character-driven narrative.',
     array['3+ years of narrative editing experience','Avid, Premiere Pro or DaVinci Resolve','Malayalam understanding is a plus','A portfolio with clear project credits'],
     'paid', 60000, 80000, 'project', 'contract', 'hybrid', 'Kochi', 'Kerala', '4-6 weeks', '2027-01-06', 3, array['ml','en'], 'open'),
    (j_sound, o_coastline, p_coast, u_meera, 'Location sound recordist', 8, 'Independent short', 'Capture the coast as it lives.',
     'Seeking an experienced sync-sound recordist for a 10-day coastal shoot in Kochi.',
     array['Own sound kit preferred','Experience with coastal/outdoor sync sound'],
     'paid', 8000, 12000, 'day', 'freelance', 'on_set', 'Kochi', 'Kerala', '10 days', '2027-01-12', 2, array['ml','en','hi'], 'open'),
    (j_vfx, o_frame, null, u_arjun, 'VFX compositor', 9, 'Feature film', 'Seamless invisibles for drama.',
     'Clean-up, set extensions and subtle compositing for an upcoming Hindi feature.',
     array['Nuke proficiency','3+ years in feature compositing'],
     'paid', 70000, 100000, 'month', 'contract', 'remote', 'Mumbai', 'Maharashtra', '3 months', '2027-02-01', 3, array['hi','en'], 'open'),
    (j_makeup, o_monsoon, null, u_sana, 'Makeup artist', 11, 'Series', 'Natural, camera-ready craft.',
     'Lead makeup artist for an 18-day Hyderabad schedule.',
     array['Film/OTT set experience','Continuity documentation'],
     'paid', 5000, 8000, 'day', 'freelance', 'on_set', 'Hyderabad', 'Telangana', '18 days', '2027-01-20', 2, array['te','hi','en'], 'open'),
    (j_lighting, o_parallel, p_local, u_aditi, 'Lighting technician', 6, 'Feature film', 'Craft the night.',
     'Experienced gaffer / lighting technician for night exteriors in Mumbai.',
     array['5+ years on set','Night exterior experience'],
     'paid', 9000, 14000, 'day', 'freelance', 'on_set', 'Mumbai', 'Maharashtra', '3 weeks', '2027-02-10', 5, array['hi','en'], 'open'),
    (j_costume, o_parallel, p_rain, u_aditi, 'Costume designer', 12, 'Feature film', 'Texture and character.',
     'Lead costume designer for A House of Rain.',
     array['Period & contemporary sourcing','Team management'],
     'paid', 85000, 120000, 'project', 'contract', 'hybrid', 'Mumbai', 'Maharashtra', '6 weeks', '2027-03-01', 4, array['hi','mr','en'], 'open');

  -- Sample applications to populate Parallel Pictures' hiring pipeline
  insert into public.job_applications (job_id, applicant_id, cover_note, status, interview_at) values
    (j_editor,   u_rohan, 'Would love to cut Stories from the coast.', 'shortlisted',  now() + interval '2 days'),
    (j_lighting, u_dev,   'Available for Mumbai night schedules.',     'interviewing', now() + interval '1 day'),
    (j_costume,  u_sana,  'Sharing my recent period costume reel.',    'reviewing',    null);

  -- -------------------------------------------------------------------
  -- 7. WALLET, SPOTLIGHT & MESSAGES (Screens 06, 10, 11)
  -- -------------------------------------------------------------------
  update public.wallets set balance = 240, updated_at = now() where profile_id = u_aditi;

  insert into public.credit_transactions (profile_id, amount, type, reason, balance_after, created_at) values
    (u_aditi,  20, 'bonus',    'welcome_bonus',         20,  now() - interval '12 days'),
    (u_aditi, 250, 'purchase', 'pack_purchase',         270, now() - interval '10 days'),
    (u_aditi, -10, 'spend',    'priority_introduction', 260, now() - interval '8 days'),
    (u_aditi, -20, 'spend',    'portfolio_spotlight',   240, now() - interval '6 days');

  -- Active spotlight for Aditi ("FEATURED PROFESSIONAL / CINEMATOGRAPHY" badge on Screen 06)
  insert into public.spotlights (profile_id, department_id, ends_at, credits_spent) values
    (u_aditi, 3, now() + interval '7 days', 20);

  -- Starter conversation so Messages isn't empty
  insert into public.conversations (id, kind, last_message_at) values (conv_1, 'direct', now() - interval '15 minutes');
  insert into public.conversation_members (conversation_id, profile_id) values
    (conv_1, u_aditi),
    (conv_1, u_arjun);
  insert into public.messages (conversation_id, sender_id, body, created_at) values
    (conv_1, u_arjun, 'Hey Aditi, the Kochi recce photos look great. Ready to lock the lighting list for Stories from the coast?', now() - interval '15 minutes');

  -- -------------------------------------------------------------------
  -- 8. REFRESH COMPUTED PROFILE STATS & COMPLETENESS
  -- -------------------------------------------------------------------
  perform public.refresh_profile_stats(id)
  from public.profiles
  where id in (u_aditi, u_kabir, u_meera, u_rohan, u_sana, u_dev, u_arjun);
end $$;

commit;