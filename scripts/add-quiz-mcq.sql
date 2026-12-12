-- ============================================================
-- 확인평가 객관식 문항: quiz_questions.choices
-- 사용: Supabase Studio → SQL Editor → 붙여넣기 후 RUN (신코드 배포 전)
-- ------------------------------------------------------------
-- type = 'mcq'(객관식)일 때 choices = 보기 텍스트 배열(jsonb, 빈 문자열 허용),
-- accepted_answers = 정답 보기 번호 문자열 배열(예: {'3'}). 학생 답안 raw도 번호.
-- 단답·서술형은 choices 미사용(기본 []).
-- 미적용 상태에서도 단답·서술형 저장은 정상(앱은 객관식일 때만 choices를 보낸다).
-- 재실행 안전: ADD COLUMN IF NOT EXISTS.
-- RLS: quiz_questions 기존 anon 전체 정책이라 추가 정책 불필요.
-- ============================================================

alter table quiz_questions add column if not exists choices jsonb not null default '[]';
