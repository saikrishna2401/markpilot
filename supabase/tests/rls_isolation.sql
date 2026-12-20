-- MarkPilot RLS & cross-user isolation tests (pgTAP format for `supabase test db`)
begin;
select plan(12);

-- Seed two isolated test users directly in auth.users
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.test', '{"full_name":"Alice Test"}', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.test', '{"full_name":"Bob Test"}', 'authenticated', 'authenticated');

-- Verify idempotent profile & settings creation trigger ran
select is(
  (select count(*)::int from public.profiles where id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')),
  2,
  'Profiles auto-created for both users'
);

-- Act as User A (Alice)
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

insert into public.subjects (id, user_id, name, target_score)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Operating Systems', 25.00);

insert into public.marks (user_id, subject_id, mid_number, written_exam, assignment, quiz)
values ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 1, 22, 4, 8);

-- Case-insensitive duplicate subject name for same user should fail
select throws_ok(
  $$insert into public.subjects (user_id, name, target_score) values ('11111111-1111-1111-1111-111111111111', '  operating systems  ', 24.00)$$,
  '23505',
  null,
  'Case-insensitive duplicate subject name rejected'
);

-- Out-of-range written exam rejected by DB check constraint
select throws_ok(
  $$insert into public.marks (user_id, subject_id, mid_number, written_exam) values ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 2, 31)$$,
  '23514',
  null,
  'Written exam > 30 rejected by DB constraint'
);

-- Invalid increment on assignment rejected
select throws_ok(
  $$insert into public.marks (user_id, subject_id, mid_number, assignment) values ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 2, 4.3)$$,
  '23514',
  null,
  'Non-half assignment mark rejected by DB constraint'
);

-- Act as User B (Bob)
set local "request.jwt.claims" = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is(
  (select count(*)::int from public.subjects),
  0,
  'User B cannot read User A subjects'
);

select is(
  (select count(*)::int from public.marks),
  0,
  'User B cannot read User A marks'
);

-- User B cannot insert marks referencing User A subject (composite FK + RLS)
select throws_ok(
  $$insert into public.marks (user_id, subject_id, mid_number, written_exam) values ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 2, 20)$$,
  null,
  null,
  'User B cannot attach marks to User A subject'
);

-- User B cannot insert subject impersonating User A
select throws_ok(
  $$insert into public.subjects (user_id, name) values ('11111111-1111-1111-1111-111111111111', 'Spoofed Subject')$$,
  '42501',
  null,
  'User B cannot insert subject with User A user_id'
);

-- User B update/delete affect 0 rows on User A subject
update public.subjects set name = 'Hacked' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
delete from public.subjects where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

-- Switch back to Alice and verify untouched
set local "request.jwt.claims" = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is(
  (select name from public.subjects where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  'Operating Systems',
  'User A subject name unchanged after User B update/delete attempts'
);

-- User B CAN create a subject with the same name as User A
set local "request.jwt.claims" = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select lives_ok(
  $$insert into public.subjects (user_id, name, target_score) values ('22222222-2222-2222-2222-222222222222', 'Operating Systems', 26.00)$$,
  'User B can use the same subject name independently'
);

-- Target-only calculation without subject works for User B
select lives_ok(
  $$insert into public.calculations (user_id, mode, target_score, status, inputs, result_snapshot) values ('22222222-2222-2222-2222-222222222222', 'target-only', 25.00, 'feasible', '{}'::jsonb, '{}'::jsonb)$$,
  'User B can save target-only calculation without subject'
);

-- User A cannot see User B calculations
set local "request.jwt.claims" = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is(
  (select count(*)::int from public.calculations),
  0,
  'User A cannot read User B calculations'
);

select * from finish();
rollback;
