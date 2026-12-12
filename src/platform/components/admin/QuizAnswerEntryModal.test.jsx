import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import QuizAnswerEntryModal from './QuizAnswerEntryModal.jsx'

const quizSet = { id: 'qs1', title: '모의고사 1회', grade: '고1' }
const questions = [
  { id: 'q2', orderNo: 2, type: 'mcq', choices: ['a', 'b', 'c', 'd', 'e'], points: 2 },
  { id: 'q1', orderNo: 1, type: 'mcq', choices: ['a', 'b', 'c', 'd', 'e'], points: 2 },
  { id: 'q3', orderNo: 3, type: 'essay', choices: [], points: 4 },
]
const students = [
  { id: 's1', name: '가나', school: 'A고', grade: '고1', status: 'active', groups: [] },
  { id: 's2', name: '다라', school: 'B고', grade: '고1', status: 'active', groups: [] },
]
const attempts = [{ studentId: 's1', answers: [{ questionId: 'q1', raw: '2' }, { questionId: 'q2', raw: '4' }] }]

const setup = (onSave = vi.fn().mockResolvedValue()) => {
  render(
    <QuizAnswerEntryModal
      quizSet={quizSet} questions={questions} students={students}
      attempts={attempts} onSave={onSave} onClose={vi.fn()}
    />
  )
  return onSave
}

describe('QuizAnswerEntryModal', () => {
  it('기존 응시 답안을 채우고 상태 배지를 보여준다', () => {
    setup()
    expect(screen.getByLabelText('가나 1번').value).toBe('2')
    expect(screen.getByLabelText('가나 2번').value).toBe('4')
    expect(screen.getByText('응시함')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('다라 1번'), { target: { value: '1' } })
    expect(screen.getByText('변경됨')).toBeTruthy()
  })

  it('유효 숫자는 다음 칸으로 넘기고 범위 밖 숫자는 거부한다', () => {
    setup()
    const first = screen.getByLabelText('다라 1번')
    first.focus()
    fireEvent.change(first, { target: { value: '3' } })
    expect(first.value).toBe('3')
    expect(document.activeElement).toBe(screen.getByLabelText('다라 2번'))
    const second = screen.getByLabelText('다라 2번')
    fireEvent.change(second, { target: { value: '9' } })
    expect(second.value).toBe('')
  })

  it('변경된 학생마다 전체 문항 rawByQid로 onSave를 호출한다', async () => {
    const onSave = setup()
    fireEvent.change(screen.getByLabelText('다라 1번'), { target: { value: '5' } })
    fireEvent.click(screen.getByText('저장 (1명)'))
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
    expect(onSave).toHaveBeenCalledWith('s2', 'qs1', { q1: '5', q2: '', q3: '' })
  })
})
