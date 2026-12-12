-- ============================================================
-- 확인평가 성취도 분석표 (2026-12 예비고1 1/2 모의고사, 클라이언트 요청)
-- 사용: Supabase Studio → SQL Editor → 붙여넣기 후 RUN (신코드 배포 전)
-- ------------------------------------------------------------
--  1) quiz_questions 분석 정보 — 출제 유형·세부 판단·난도·보완 유형·오답 유형 분석 코멘트
--     (성취도 분석표 2쪽 정오표·3쪽 오답 유형 분석에 출력)
--  2) quiz_sets.remedies — 보완 유형별 보완 전략 [{type, focus, strategy}] (3쪽 보완 영역)
--  3) quiz_instructor_comments — 학생×회차 강사 코멘트(관찰 및 조언 / 실천과제) (3쪽 하단)
-- 재실행 안전: IF NOT EXISTS / DROP POLICY IF EXISTS.
-- RLS: quiz_* 테이블과 같은 anon 전체 정책 (lib/README 보안 부채와 동일 수준 — 키우지 않음).
-- ============================================================

alter table quiz_questions add column if not exists category      text not null default '';
alter table quiz_questions add column if not exists detail        text not null default '';
alter table quiz_questions add column if not exists difficulty    text not null default '';
alter table quiz_questions add column if not exists remedy_type   text not null default '';
alter table quiz_questions add column if not exists wrong_comment text not null default '';

alter table quiz_sets add column if not exists remedies jsonb not null default '[]';

create table if not exists quiz_instructor_comments (
  id           text primary key,
  student_id   text not null references users(id) on delete cascade,
  quiz_set_id  text not null references quiz_sets(id) on delete cascade,
  observation  text not null default '',
  practice     text not null default '',
  author_id    text,
  author_name  text not null default '',
  updated_at   timestamptz not null default now(),
  unique (student_id, quiz_set_id)
);
create index if not exists idx_quiz_instructor_comments_set on quiz_instructor_comments(quiz_set_id);

alter table quiz_instructor_comments enable row level security;
drop policy if exists "anon_all" on quiz_instructor_comments;
create policy "anon_all" on quiz_instructor_comments for all to anon using (true) with check (true);
