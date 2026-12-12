import { describe, it, expect } from 'vitest'
import {
  sortWrongItems, markOf, formatExamDate, fitBlocks, buildSubjectResult, buildAchievementReport, isAnalysisSet, ANALYSIS_BOX,
} from './achievementReport.js'

const q = (no, points, remedyType, extra = {}) => ({
  id: `q${no}`, quizSetId: 's1', orderNo: no, type: 'mcq', points, remedyType,
  category: `유형${no}`, wrongComment: `코멘트${no}`, acceptedAnswers: ['1'], ...extra,
})
const ans = (no, raw, points, ok) => ({ questionId: `q${no}`, raw, points, isCorrect: ok, earned: ok ? points : 0 })

describe('markOf', () => {
  it('정답 O, 오답 X, 빈 답·답안 없음 -', () => {
    expect(markOf(ans(1, '1', 3, true))).toBe('O')
    expect(markOf(ans(1, '2', 3, false))).toBe('X')
    expect(markOf(ans(1, '', 3, false))).toBe('-')
    expect(markOf(undefined)).toBe('-')
  })
})

describe('sortWrongItems — 유형별 오답 수 우선', () => {
  it('오답 많은 유형 먼저, 유형 안에서는 배점 큰 순', () => {
    const items = [
      { no: 1, points: 5, remedyType: 'A' },
      { no: 2, points: 3, remedyType: 'B' },
      { no: 3, points: 4, remedyType: 'B' },
      { no: 4, points: 5, remedyType: 'B' },
      { no: 5, points: 5, remedyType: 'C' },
    ]
    expect(sortWrongItems(items).map((x) => x.no)).toEqual([4, 3, 2, 1, 5])
  })
  it('오답 수가 같으면 배점 합 큰 유형 → 앞 번호 유형', () => {
    const items = [
      { no: 1, points: 3, remedyType: 'A' },
      { no: 2, points: 5, remedyType: 'B' },
      { no: 3, points: 4, remedyType: 'C' },
      { no: 9, points: 4, remedyType: 'D' },
    ]
    expect(sortWrongItems(items).map((x) => x.no)).toEqual([2, 3, 9, 1])
  })
})

describe('fitBlocks', () => {
  it('짧으면 가장 큰 글자로 전부', () => {
    expect(fitBlocks([['짧은 줄'], ['짧은 줄']], ANALYSIS_BOX)).toEqual({ size: 8, count: 2 })
  })
  it('넘치면 가장 작은 글자에서 들어가는 만큼만', () => {
    const long = '가'.repeat(120)
    const r = fitBlocks(Array.from({ length: 20 }, () => [long]), ANALYSIS_BOX)
    expect(r.size).toBe(6.4)
    expect(r.count).toBeGreaterThan(0)
    expect(r.count).toBeLessThan(20)
  })
})

describe('buildSubjectResult', () => {
  const set = {
    id: 's1', subject: '국어',
    remedies: [
      { type: 'B', focus: 'B보완', strategy: '* 풀이전략: 하나\n* 학습전략: 둘' },
      { type: 'A', focus: 'A보완', strategy: '' },
    ],
  }
  const questions = [q(1, 5, 'A'), q(2, 3, 'B'), q(3, 4, 'B'), q(4, 4, 'C')] // 합 16
  const attempt = { studentId: 'st', quizSetId: 's1', score: 9, total: 16, answers: [
    ans(1, '1', 5, true), ans(2, '3', 3, false), ans(3, '', 4, false), ans(4, '1', 4, true),
  ] }

  it('점수·환산·정답률·정오·센터 평균', () => {
    const other = { studentId: 'x', quizSetId: 's1', score: 16, total: 16, answers: [ans(1, '1', 5, true)] }
    const scoreOnly = { studentId: 'y', quizSetId: 's1', score: 3, total: 16, answers: [] }
    const r = buildSubjectResult({ set, questions, attempt, setAttempts: [attempt, other, scoreOnly] })
    expect(r.total).toBe(16)
    expect(r.score).toBe(9)
    expect(r.scaled).toBe(56.3)
    expect(r.correct).toBe(2)
    expect(r.rate).toBe(50)
    expect(r.rows.map((x) => x.mark)).toEqual(['O', 'X', '-', 'O'])
    expect(r.centerAvg).toBe(78.1) // (56.25 + 100) / 2, 점수전용(문항 답안 없음) 제외
  })

  it('미응답도 오답 분석에 포함하고, 보완 영역은 노출 순서대로 유형 연결', () => {
    const r = buildSubjectResult({ set, questions, attempt })
    expect(r.analysis.items.map((x) => x.no)).toEqual([3, 2])
    expect(r.analysis.hidden).toBe(0)
    expect(r.remedy.items.map((x) => x.type)).toEqual(['B'])
  })

  it('응시 없으면 taken false, 점수 null, 정오 빈칸', () => {
    const r = buildSubjectResult({ set, questions, attempt: null })
    expect(r.taken).toBe(false)
    expect(r.score).toBeNull()
    expect(r.rows.every((x) => x.mark === '')).toBe(true)
    expect(r.analysis.items).toEqual([])
  })
})

describe('buildAchievementReport / isAnalysisSet', () => {
  it('학생의 응시·코멘트를 회차별로 연결', () => {
    const set = { id: 's1', subject: '국어', remedies: [] }
    const data = {
      quizAttempts: [{ studentId: 'st', quizSetId: 's1', score: 5, total: 5, answers: [ans(1, '1', 5, true)] }],
      quizInstructorComments: [{ studentId: 'st', quizSetId: 's1', observation: '관찰', practice: '실천' }],
    }
    const r = buildAchievementReport({ id: 'st', name: '홍길동', school: '안동중' }, [{ set, questions: [q(1, 5, 'A')] }], data)
    expect(r.student.school).toBe('안동중')
    expect(r.subjects[0].scaled).toBe(100)
    expect(r.subjects[0].comment).toEqual({ observation: '관찰', practice: '실천' })
  })
  it('오답 코멘트나 보완 전략이 있어야 분석 대상', () => {
    expect(isAnalysisSet({ id: 's1', remedies: [] }, [q(1, 5, 'A')])).toBe(true)
    expect(isAnalysisSet({ id: 's1', remedies: [] }, [{ quizSetId: 's1' }])).toBe(false)
  })
})

describe('formatExamDate', () => {
  it('요일 포함 머리글 날짜', () => {
    expect(formatExamDate('2026-12-13')).toBe('2026. 12. 13. (일)')
  })
})
