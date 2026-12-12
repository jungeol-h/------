// [Read] 성취도 분석표(모의고사형 확인평가 학생별 PDF) 데이터 조립 — 순수 함수.
// 2026-12 클라이언트 요청: 예비고1 1/2 모의고사 국·영·수 회차를 학생별 4쪽 양식으로 출력.
//  - 2쪽: 과목별 원점수/배점, 100점 환산, 정답 수, 정답률, 센터 응시자 평균 + 문항별 O·X·-
//  - 3쪽: 오답 유형 분석(틀린 문항의 wrongComment) + 보완 영역(remedies) — 칸 크기 고정이라
//    정렬 후 칸에 들어가는 만큼만 노출하고 나머지는 "외 N문항"
// 오답 정렬(클라이언트 확정 2026-12-12): 같은 보완 유형끼리 묶고, 오답이 많은 유형 먼저
// (동률이면 그 유형 오답 배점 합 큰 순 → 앞 번호 순), 유형 안에서는 배점 큰 순 → 번호 순.
// 보완 영역은 노출된 오답의 유형 순서대로 그 유형의 보완 전략을 연결한다.

import { answerEarned, answerPoints } from '../../utils/quizGrading.js'

// PDF 3쪽 칸 크기(pt) — AchievementReport가 같은 값으로 그린다
export const ANALYSIS_BOX = { width: 500, height: 76 }
export const REMEDY_BOX = { width: 500, height: 36 }
export const COMMENT_BOX = { width: 214, height: 24 } // 교과 강사 코멘트 칸 (관찰·실천 각각)
export const FIT_SIZES = [8, 7.6, 7.2, 6.8, 6.4]
export const LINE_HEIGHT = 1.42
const BLOCK_GAP = 2 // 블록(문항·유형) 사이 여백 pt

// 글자 폭 추정(em) — GrowthSummaryReport와 같은 근사치 (Pretendard 기준)
export function textWidthEm(str) {
  let w = 0
  for (const ch of String(str ?? '')) {
    if (ch === ' ') w += 0.26
    else if (/[ㄱ-힝]/.test(ch)) w += 0.92
    else if (/[.,·:;'"()[\]/‘’“”-]/.test(ch)) w += 0.32
    else w += 0.56
  }
  return w
}

function blockHeight(lines, size, width) {
  const perLine = width / size
  const rows = lines.reduce((n, l) => n + Math.max(1, Math.ceil(textWidthEm(l) / perLine)), 0)
  return rows * size * LINE_HEIGHT
}

// 블록(줄 배열)들을 칸에 최대한 많이 넣는 글자 크기·개수. 전부 들어가는 가장 큰 크기를 우선,
// 어느 크기로도 다 안 들어가면 가장 작은 크기에서 앞에서부터 들어가는 만큼(+ "외 N" 한 줄 자리).
export function fitBlocks(blocks, box, sizes = FIT_SIZES) {
  if (blocks.length === 0) return { size: sizes[0], count: 0 }
  for (const size of sizes) {
    const h = blocks.reduce((sum, b) => sum + blockHeight(b, size, box.width), 0) + BLOCK_GAP * (blocks.length - 1)
    if (h <= box.height) return { size, count: blocks.length }
  }
  const size = sizes[sizes.length - 1]
  const reserve = size * LINE_HEIGHT // "외 N문항" 줄
  let used = 0
  let count = 0
  for (const b of blocks) {
    const h = blockHeight(b, size, box.width) + (count > 0 ? BLOCK_GAP : 0)
    if (used + h + reserve > box.height) break
    used += h
    count += 1
  }
  return { size, count: Math.max(count, 1) }
}

// 문항별 정오 — 'O' 정답(만점) / 'X' 오답 / '-' 미응답(또는 응시 없음·채점 대기)
export function markOf(answer) {
  if (!answer || !String(answer.raw ?? '').trim()) return '-'
  const earned = answerEarned(answer)
  if (earned == null) return '-'
  return earned >= answerPoints(answer) ? 'O' : 'X'
}

const round1 = (n) => Math.round(n * 10) / 10

// 오답 문항 정렬 (헤더 주석의 확정 규칙)
export function sortWrongItems(items) {
  const groups = new Map()
  for (const it of items) {
    const key = it.remedyType || `__${it.no}` // 유형 없는 문항은 각자 단독 그룹
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(it)
  }
  const ordered = [...groups.values()].map((g) => ({
    items: [...g].sort((a, b) => b.points - a.points || a.no - b.no),
    count: g.length,
    pointsSum: g.reduce((s, x) => s + x.points, 0),
    minNo: Math.min(...g.map((x) => x.no)),
  }))
  ordered.sort((a, b) => b.count - a.count || b.pointsSum - a.pointsSum || a.minNo - b.minNo)
  return ordered.flatMap((g) => g.items)
}

export const wrongLine = (it) =>
  `${it.no}번(${it.points}점) ${it.wrongComment || `${it.category || '해당'} 문항을 다시 점검해 보세요.`}`

// 보완 전략 → 출력 줄. strategy의 "* " 머리표는 떼고 줄 단위로
export const remedyLines = (r) => [
  `${r.type}${r.focus ? ` — ${r.focus}` : ''}`,
  ...String(r.strategy ?? '').split('\n').map((l) => l.replace(/^\s*\*\s*/, '').trim()).filter(Boolean),
]

// 과목 1개(회차 1개)의 학생 결과
export function buildSubjectResult({ set, questions, attempt, setAttempts = [], comment = null }) {
  const qs = [...questions].sort((a, b) => a.orderNo - b.orderNo)
  const total = qs.reduce((s, q) => s + (Number.isFinite(q.points) ? q.points : 1), 0)
  const answerById = new Map((attempt?.answers ?? []).map((a) => [a.questionId, a]))

  const rows = qs.map((q) => ({
    no: q.orderNo,
    category: q.category || '',
    detail: q.detail || '',
    difficulty: q.difficulty || '',
    points: Number.isFinite(q.points) ? q.points : 1,
    remedyType: q.remedyType || '',
    wrongComment: q.wrongComment || '',
    mark: attempt ? markOf(answerById.get(q.id)) : '',
  }))

  const taken = !!attempt
  const score = taken
    ? qs.reduce((s, q) => {
        const a = answerById.get(q.id)
        return s + (a ? answerEarned(a) ?? 0 : 0)
      }, 0)
    : null
  const correct = taken ? rows.filter((r) => r.mark === 'O').length : null

  // 센터 응시자 평균 — 이 회차의 문항별 응시(점수전용 제외) 100점 환산 평균
  const scored = setAttempts.filter((a) => (a.answers ?? []).length > 0)
  const centerAvg = scored.length > 0 && total > 0
    ? round1(scored.reduce((s, a) => s + (a.score / total) * 100, 0) / scored.length)
    : null

  const wrong = taken ? sortWrongItems(rows.filter((r) => r.mark !== 'O')) : []
  const wrongFit = fitBlocks(wrong.map((w) => [wrongLine(w)]), ANALYSIS_BOX)
  const shownWrong = wrong.slice(0, wrongFit.count)

  // 보완 영역 — 노출된 오답의 유형 순서(중복 제거)대로 전략 연결
  const remedyByType = new Map((set?.remedies ?? []).map((r) => [r.type, r]))
  const remedyOrder = []
  for (const w of shownWrong) {
    const r = remedyByType.get(w.remedyType)
    if (r && !remedyOrder.includes(r)) remedyOrder.push(r)
  }
  const remedyFit = fitBlocks(remedyOrder.map(remedyLines), REMEDY_BOX)

  return {
    subject: set?.subject ?? '',
    setId: set?.id ?? null,
    taken,
    rows,
    questionCount: rows.length,
    total,
    score,
    scaled: taken && total > 0 ? round1((score / total) * 100) : null,
    correct,
    rate: taken && rows.length > 0 ? round1((correct / rows.length) * 100) : null,
    centerAvg,
    wrongCount: wrong.length,
    analysis: { items: shownWrong, hidden: wrong.length - shownWrong.length, size: wrongFit.size },
    remedy: {
      items: remedyOrder.slice(0, remedyFit.count),
      hidden: remedyOrder.length - remedyFit.count,
      size: remedyFit.size,
    },
    comment: comment ? { observation: comment.observation ?? '', practice: comment.practice ?? '' } : null,
  }
}

// 학생 1명의 분석표 — subjectSets: [{ set, questions }] (국·영·수 순서), data: { quizAttempts, quizInstructorComments }
export function buildAchievementReport(student, subjectSets, data) {
  const attempts = data.quizAttempts ?? []
  const comments = data.quizInstructorComments ?? []
  return {
    student: { id: student.id, name: student.name ?? '', school: student.school ?? '' },
    subjects: subjectSets.map(({ set, questions }) => buildSubjectResult({
      set,
      questions,
      attempt: attempts.find((a) => a.studentId === student.id && a.quizSetId === set.id) ?? null,
      setAttempts: attempts.filter((a) => a.quizSetId === set.id),
      comment: comments.find((c) => c.studentId === student.id && c.quizSetId === set.id) ?? null,
    })),
  }
}

// 성취도 분석표 대상 회차인지 — 분석 정보(오답 코멘트·보완 유형)나 보완 전략이 있는 회차
export function isAnalysisSet(set, questions) {
  if ((set?.remedies ?? []).length > 0) return true
  return questions.some((q) => q.quizSetId === set.id && (q.wrongComment || q.remedyType))
}

// 'YYYY-MM-DD' → '2026. 12. 13. (일)' (머리글 시험일)
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
export function formatExamDate(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd ?? '')
  if (!m) return ymd ?? ''
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return `${m[1]}. ${Number(m[2])}. ${Number(m[3])}. (${WEEKDAYS[d.getDay()]})`
}
