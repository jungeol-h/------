import { useMemo, useRef, useState } from 'react'
import { X, Save } from 'lucide-react'
import { isActiveStudent } from '../../data/studentStatus.js'
import { GROUP_OPTIONS } from '../../data/groups.js'
import { MCQ_DEFAULT_CHOICES, choiceMark } from '../../utils/quizChoices.js'

// 확인평가 종이 답안 대리 입력(OMR식) 그리드.
// 저장은 변경된 행만 순차 호출 — 실패한 행은 초안을 남겨 재시도 가능하게 한다.
const cellKey = (sid, qid) => `${sid}:${qid}`

export default function QuizAnswerEntryModal({ quizSet, questions, students, attempts, onSave, onClose }) {
  const sortedQs = useMemo(
    () => [...questions].sort((a, b) => (a.orderNo ?? 0) - (b.orderNo ?? 0)),
    [questions]
  )
  const [group, setGroup] = useState('전체')
  const targets = useMemo(
    () => students
      .filter((s) => isActiveStudent(s) && (quizSet.grade === '전체' || s.grade === quizSet.grade))
      .filter((s) => group === '전체' || (s.groups ?? []).includes(group))
      .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'ko')),
    [students, quizSet.grade, group]
  )
  const attemptByStudent = useMemo(
    () => new Map(attempts.map((a) => [a.studentId, a])),
    [attempts]
  )

  // 저장된 답: studentId → { qid: raw }
  const savedOf = (sid) => {
    const m = {}
    for (const a of attemptByStudent.get(sid)?.answers ?? []) m[a.questionId] = a.raw ?? ''
    return m
  }

  // 입력 초안: studentId → { qid: 문자열 }
  const [drafts, setDrafts] = useState({})
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [confirmClose, setConfirmClose] = useState(false)
  const refs = useRef(new Map())

  const valueOf = (sid, qid) => drafts[sid]?.[qid] ?? savedOf(sid)[qid] ?? ''
  const inputQs = sortedQs.filter((q) => q.type !== 'essay')
  const isRowChanged = (sid) => {
    const saved = savedOf(sid)
    return inputQs.some((q) => (drafts[sid]?.[q.id] ?? saved[q.id] ?? '').trim() !== (saved[q.id] ?? '').trim())
  }
  const changed = targets.filter((s) => isRowChanged(s.id))

  // 이동 가능한 칸 순서(서술형 제외): 행 → 문항 순
  const order = useMemo(
    () => targets.flatMap((s) => inputQs.map((q) => cellKey(s.id, q.id))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [targets, sortedQs]
  )
  const focusAt = (idx) => {
    const el = refs.current.get(order[idx])
    if (el) el.focus()
  }

  const setCell = (sid, qid, v) =>
    setDrafts((prev) => ({ ...prev, [sid]: { ...prev[sid], [qid]: v } }))

  const handleChange = (s, q, idx) => (e) => {
    const v = e.target.value
    if (q.type === 'short') {
      setCell(s.id, q.id, v)
      return
    }
    // 객관식: 마지막 입력 글자만 보고 1..보기수 숫자만 허용
    const ch = v.slice(-1)
    if (ch === '') {
      setCell(s.id, q.id, '')
      return
    }
    const max = q.choices?.length || MCQ_DEFAULT_CHOICES
    if (!/^[0-9]$/.test(ch) || Number(ch) < 1 || Number(ch) > max) return
    setCell(s.id, q.id, ch)
    focusAt(idx + 1)
  }

  const handleKeyDown = (s, q, idx) => (e) => {
    const el = e.target
    if (e.key === 'Enter' && q.type === 'short') {
      e.preventDefault()
      focusAt(idx + 1)
    } else if (e.key === 'Backspace' && el.value === '') {
      e.preventDefault()
      focusAt(idx - 1)
    } else if (e.key === 'ArrowLeft' && (q.type !== 'short' || el.selectionStart === 0)) {
      e.preventDefault()
      focusAt(idx - 1)
    } else if (e.key === 'ArrowRight' && (q.type !== 'short' || el.selectionStart === el.value.length)) {
      e.preventDefault()
      focusAt(idx + 1)
    }
  }

  const handleSave = async () => {
    if (saving || changed.length === 0) return
    setSaving(true)
    setErrorMsg('')
    let failed = 0
    for (const s of changed) {
      const saved = savedOf(s.id)
      const rawByQid = {}
      for (const q of sortedQs) {
        rawByQid[q.id] = q.type === 'essay'
          ? (saved[q.id] ?? '')
          : (drafts[s.id]?.[q.id] ?? saved[q.id] ?? '').trim()
      }
      try {
        await onSave(s.id, quizSet.id, rawByQid)
        setDrafts((prev) => {
          const next = { ...prev }
          delete next[s.id]
          return next
        })
      } catch {
        failed += 1
      }
    }
    setSaving(false)
    if (failed > 0) setErrorMsg(`${failed}명 저장 실패 — 다시 시도하세요`)
  }

  const requestClose = () => {
    if (changed.length > 0) setConfirmClose(true)
    else onClose()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-5xl h-full sm:h-auto max-h-full sm:max-h-[90vh] sm:rounded-2xl flex flex-col overflow-hidden">
        <div className="flex items-start justify-between px-4 py-3 border-b border-gray-100">
          <div>
            <p className="text-sm font-bold text-gray-800">답안 대리 입력</p>
            <p className="text-[11px] text-gray-500 mt-0.5">{quizSet.title}</p>
            <p className="text-[11px] text-gray-400 mt-1">
              종이 답안을 보고 학생이 고른 번호를 입력하세요. 칸에 숫자를 치면 다음 칸으로 넘어갑니다. 빈칸은 미응답으로 처리됩니다. 저장하면 바로 채점됩니다.
            </p>
          </div>
          <button onClick={requestClose} aria-label="닫기" className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 px-4 py-2 border-b border-gray-100">
          {['전체', ...GROUP_OPTIONS].map((g) => (
            <button
              key={g}
              onClick={() => setGroup(g)}
              className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                group === g ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-600'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-auto">
          {targets.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">입력할 재원 학생이 없습니다.</p>
          ) : (
            <table className="text-xs border-separate border-spacing-0">
              <thead>
                <tr>
                  <th className="sticky left-0 top-0 z-20 bg-white border-b border-gray-100 px-3 py-2 text-left text-gray-500 min-w-[7rem]">
                    학생
                  </th>
                  {sortedQs.map((q) => (
                    <th
                      key={q.id}
                      className="sticky top-0 z-10 bg-white border-b border-gray-100 px-1 py-2 text-center text-gray-700"
                    >
                      <div className="font-bold">{q.orderNo}</div>
                      <div className="text-[10px] font-normal text-gray-400">{q.points}점</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {targets.map((s) => {
                  const hasAttempt = attemptByStudent.has(s.id)
                  const rowChanged = isRowChanged(s.id)
                  return (
                    <tr key={s.id}>
                      <td className="sticky left-0 z-10 bg-white border-b border-gray-50 px-3 py-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-gray-800 whitespace-nowrap">{s.name}</span>
                          {rowChanged ? (
                            <span className="text-[10px] px-1.5 rounded whitespace-nowrap flex-shrink-0 bg-amber-100 text-amber-700">변경됨</span>
                          ) : hasAttempt ? (
                            <span className="text-[10px] px-1.5 rounded bg-emerald-100 text-emerald-700">응시함</span>
                          ) : null}
                        </div>
                        {s.school && <div className="text-[10px] text-gray-400">{s.school}</div>}
                      </td>
                      {sortedQs.map((q) => {
                        if (q.type === 'essay') {
                          return (
                            <td key={q.id} className="border-b border-gray-50 px-1 py-1.5 text-center">
                              <input
                                disabled
                                value="서술"
                                readOnly
                                aria-label={`${s.name} ${q.orderNo}번 서술`}
                                className="w-10 px-1 py-1.5 rounded border border-gray-100 bg-gray-50 text-center text-[10px] text-gray-400"
                              />
                            </td>
                          )
                        }
                        const idx = order.indexOf(cellKey(s.id, q.id))
                        const isMcq = q.type !== 'short'
                        return (
                          <td key={q.id} className="border-b border-gray-50 px-1 py-1.5 text-center">
                            <input
                              ref={(el) => {
                                if (el) refs.current.set(cellKey(s.id, q.id), el)
                                else refs.current.delete(cellKey(s.id, q.id))
                              }}
                              type="text"
                              inputMode={isMcq ? 'numeric' : 'text'}
                              maxLength={isMcq ? 1 : undefined}
                              autoComplete="off"
                              aria-label={`${s.name} ${q.orderNo}번`}
                              title={isMcq && valueOf(s.id, q.id) ? choiceMark(Number(valueOf(s.id, q.id))) : undefined}
                              value={valueOf(s.id, q.id)}
                              onChange={handleChange(s, { ...q, type: isMcq ? 'mcq' : 'short' }, idx)}
                              onKeyDown={handleKeyDown(s, q, idx)}
                              onFocus={(e) => e.target.select()}
                              className={`${isMcq ? 'w-10' : 'w-24'} px-1 py-1.5 rounded border border-gray-200 text-center text-sm focus:border-emerald-500 focus:outline-none`}
                            />
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {errorMsg && (
          <div className="mx-4 mt-2 bg-red-50 border border-red-100 rounded-lg px-3 py-2 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        {confirmClose ? (
          <div className="px-4 py-3 border-t border-gray-100 flex items-center gap-2">
            <p className="flex-1 text-xs text-amber-700">저장하지 않은 입력이 있습니다. 닫을까요?</p>
            <button onClick={() => setConfirmClose(false)} className="px-3 py-2 rounded-xl bg-gray-100 text-sm font-semibold text-gray-700">
              계속 입력
            </button>
            <button onClick={onClose} className="px-3 py-2 rounded-xl bg-red-600 text-sm font-semibold text-white">
              닫기
            </button>
          </div>
        ) : (
          <div className="px-4 py-3 border-t border-gray-100 flex items-center gap-2">
            <span className="flex-1 text-xs text-gray-500">변경 {changed.length}명</span>
            <button onClick={requestClose} className="px-4 py-2.5 rounded-xl bg-gray-100 text-sm font-semibold text-gray-700">
              취소
            </button>
            <button
              onClick={handleSave}
              disabled={saving || changed.length === 0}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 text-sm font-semibold text-white flex items-center justify-center gap-1 disabled:opacity-50"
            >
              <Save size={16} />
              {saving ? '저장 중…' : `저장 (${changed.length}명)`}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
