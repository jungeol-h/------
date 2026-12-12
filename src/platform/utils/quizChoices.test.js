import { describe, it, expect } from 'vitest'
import { formatChoice, displayAnswer, choiceMark } from './quizChoices.js'
import { gradeAttempt } from './quizGrading.js'

const mcq = { id: 'q1', type: 'mcq', points: 2, choices: ['사과', '배', '', '감'], acceptedAnswers: ['2', '4'] }

describe('객관식 표시', () => {
  it('번호를 원문자 + 보기 텍스트로 표시하고, 빈 보기는 번호만', () => {
    expect(choiceMark(3)).toBe('③')
    expect(formatChoice(mcq, '2')).toBe('② 배')
    expect(formatChoice(mcq, '3')).toBe('③')
  })
  it('객관식이 아니면 원문 그대로', () => {
    expect(displayAnswer({ type: 'short' }, '2')).toBe('2')
    expect(displayAnswer(mcq, '1')).toBe('① 사과')
  })
})

describe('객관식 채점', () => {
  it('고른 번호가 정답 번호 중 하나면 배점 득점(복수정답 인정)', () => {
    expect(gradeAttempt([mcq], { q1: '4' }).score).toBe(2)
    expect(gradeAttempt([mcq], { q1: '1' }).score).toBe(0)
    expect(gradeAttempt([mcq], {}).answers[0].isCorrect).toBe(false)
  })
})
