// 확인평가 객관식(type='mcq') 표시 유틸.
// 저장 규약: quiz_questions.choices = 보기 텍스트 배열(빈 문자열 허용 — 보기가 첨부 이미지에만 있는 경우),
// accepted_answers = 정답 보기 번호 문자열 배열(1부터, 예: ['3']). 학생 답안 raw도 번호 문자열이라
// 기존 채점(quizGrading.isCorrect)이 그대로 동작한다. 정답 번호가 여러 개면 그중 하나만 골라도 정답(복수정답 인정).

export const MCQ_MIN_CHOICES = 2
export const MCQ_MAX_CHOICES = 5
export const MCQ_DEFAULT_CHOICES = 5

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩']

export function choiceMark(no) {
  return CIRCLED[no - 1] ?? `(${no})`
}

// 보기 번호(문자열/숫자) → "③ 텍스트" (텍스트 없으면 "③")
export function formatChoice(q, raw) {
  const no = Number(String(raw ?? '').trim())
  if (!Number.isInteger(no) || no < 1) return String(raw ?? '')
  const text = (q?.choices ?? [])[no - 1]
  return text ? `${choiceMark(no)} ${text}` : choiceMark(no)
}

// 답(정답·학생 답) 표시 — 객관식이면 보기 기호로, 아니면 원문 그대로
export function displayAnswer(q, raw) {
  return q?.type === 'mcq' ? formatChoice(q, raw) : raw
}
