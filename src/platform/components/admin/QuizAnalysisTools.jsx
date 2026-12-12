// 확인평가 회차 분석 도구 (성취도 분석표용, 2026-12) — QuizQuestionsModal 하단에 붙는다.
//  - QuickAnswerKey: 객관식 정답 번호를 한 줄로 일괄 입력 (모의고사 62문항을 문항별 편집 없이)
//  - RemediesEditor: 보완 유형별 보완 전략(성취도 분석표 3쪽 '보완 영역') 편집

import { useMemo, useState } from 'react'
import { Plus, Trash2, Save, ChevronDown, ChevronUp } from 'lucide-react'

const fieldClass = 'w-full px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs'

// 객관식 정답 일괄 입력 — 문항 순서대로 숫자 1자리씩. 정답이 2개 이상인 문항은 '*'로 보여주고 건드리지 않는다.
export function QuickAnswerKey({ questions, onUpdateQuestion }) {
  const mcqs = useMemo(
    () => questions.filter((q) => q.type === 'mcq').sort((a, b) => a.orderNo - b.orderNo),
    [questions]
  )
  const current = mcqs.map((q) => ((q.acceptedAnswers ?? []).length === 1 ? q.acceptedAnswers[0] : (q.acceptedAnswers ?? []).length > 1 ? '*' : '·')).join('')
  const [value, setValue] = useState(null) // null = 편집 전(현재값 표시)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  if (mcqs.length === 0) return null

  const draft = value ?? current
  // 바뀐 문항: 같은 자리의 글자가 1~보기수 숫자이고 기존 단일 정답과 다른 것
  const changes = mcqs
    .map((q, i) => ({ q, ch: draft[i] }))
    .filter(({ q, ch }) => {
      const max = (q.choices ?? []).length || 5
      if (!ch || !/^[1-9]$/.test(ch) || Number(ch) > max) return false
      return !((q.acceptedAnswers ?? []).length === 1 && q.acceptedAnswers[0] === ch)
    })
  const invalid = [...draft].some((ch, i) => i >= mcqs.length || !(/^[1-9]$/.test(ch) || ch === '·' || ch === '*'))

  const handleSave = async () => {
    setSaving(true)
    setMsg('')
    let failed = 0
    for (const { q, ch } of changes) {
      try {
        await onUpdateQuestion(q.id, { acceptedAnswers: [ch] })
      } catch {
        failed += 1
      }
    }
    setSaving(false)
    setValue(null)
    setMsg(failed > 0 ? `${failed}문항 저장 실패 — 다시 시도하세요` : `${changes.length}문항 정답 저장됨`)
  }

  return (
    <div className="bg-sky-50/60 border border-sky-100 rounded-xl p-3 space-y-1.5">
      <p className="text-[11px] font-bold text-sky-800">객관식 정답 한 번에 입력 ({mcqs.length}문항)</p>
      <input
        value={draft}
        onChange={(e) => { setValue(e.target.value.replace(/\s/g, '')); setMsg('') }}
        className={`${fieldClass} font-mono tracking-[0.3em] bg-white`}
        inputMode="numeric"
        aria-label="객관식 정답 번호 일괄 입력"
      />
      <p className="text-[10px] text-gray-500 leading-relaxed">
        문항 순서대로 정답 번호를 붙여 쓰세요 (예: 35214…). ·는 정답 미지정, *는 복수정답(문항 편집에서 수정).
        {invalid && <span className="text-red-600"> 숫자·점·별 외 글자나 문항 수보다 긴 입력이 있습니다.</span>}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || changes.length === 0 || invalid}
          className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold disabled:opacity-40 flex items-center gap-1"
        >
          <Save size={12} />
          {saving ? '저장 중…' : `정답 저장 (${changes.length}문항)`}
        </button>
        {msg && <span className="text-[11px] text-sky-800">{msg}</span>}
      </div>
    </div>
  )
}

// 보완 전략 편집 — [{ type, focus, strategy }]
export function RemediesEditor({ quizSet, questions, onUpdateSet }) {
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState(() => (quizSet.remedies ?? []).map((r) => ({ ...r })))
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')

  // 문항에서 쓰이는 보완 유형 중 전략이 없는 것 — 보완 영역이 비게 되므로 안내
  const usedTypes = [...new Set(questions.map((q) => q.remedyType).filter(Boolean))]
  const missing = usedTypes.filter((t) => !rows.some((r) => r.type === t))

  const setRow = (i, key) => (e) => {
    setRows((prev) => prev.map((r, j) => (j === i ? { ...r, [key]: e.target.value } : r)))
    setMsg('')
  }
  const handleSave = async () => {
    setSaving(true)
    setMsg('')
    try {
      const clean = rows
        .map((r) => ({ type: r.type.trim(), focus: (r.focus ?? '').trim(), strategy: (r.strategy ?? '').trim() }))
        .filter((r) => r.type)
      await onUpdateSet(quizSet.id, { remedies: clean })
      setRows(clean)
      setMsg('저장됨')
    } catch (err) {
      setMsg(err?.message ?? '저장 실패')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="border border-gray-100 rounded-xl">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-3 py-2.5 text-left"
      >
        <span className="text-[11px] font-bold text-gray-700">
          보완 전략 (성취도 분석표 보완 영역) · {rows.length}개 유형
          {missing.length > 0 && <span className="ml-1 text-amber-600">· 전략 없는 유형 {missing.length}개</span>}
        </span>
        {open ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-2">
          {missing.length > 0 && (
            <p className="text-[10px] text-amber-700">문항에 쓰였지만 전략이 없는 유형: {missing.join(', ')}</p>
          )}
          {rows.map((r, i) => (
            <div key={i} className="bg-gray-50 rounded-lg p-2 space-y-1">
              <div className="flex gap-1.5">
                <input value={r.type} onChange={setRow(i, 'type')} placeholder="보완 유형 (문항의 보완 유형과 같은 이름)" className={fieldClass} />
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.filter((_, j) => j !== i))}
                  className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 flex-shrink-0"
                  title="삭제"
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <input value={r.focus ?? ''} onChange={setRow(i, 'focus')} placeholder="보완할 점" className={fieldClass} />
              <textarea value={r.strategy ?? ''} onChange={setRow(i, 'strategy')} rows={2} placeholder="풀이·학습 전략 (줄마다 한 항목)" className={`${fieldClass} resize-none`} />
            </div>
          ))}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, { type: missing[0] ?? '', focus: '', strategy: '' }])}
              className="px-2.5 py-1.5 rounded-lg bg-gray-100 text-xs font-semibold text-gray-600 flex items-center gap-1"
            >
              <Plus size={12} /> 유형 추가
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-xs font-semibold text-white flex items-center gap-1 disabled:opacity-50"
            >
              <Save size={12} /> {saving ? '저장 중…' : '전략 저장'}
            </button>
            {msg && <span className="text-[11px] text-gray-500">{msg}</span>}
          </div>
        </div>
      )}
    </div>
  )
}

// 강사 코멘트(성취도 분석표 3쪽 하단) — 응시 상세 모달에 붙는다. onSave 없으면 열람 전용.
// 칸이 작아 권장 글자수를 안내한다(넘쳐도 PDF에서 글자를 줄여 맞추되 너무 작아질 수 있음).
export const COMMENT_RECOMMENDED_CHARS = 90

export function InstructorCommentBox({ comment, onSave }) {
  const [observation, setObservation] = useState(comment?.observation ?? '')
  const [practice, setPractice] = useState(comment?.practice ?? '')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const dirty = observation !== (comment?.observation ?? '') || practice !== (comment?.practice ?? '')

  const handleSave = async () => {
    setSaving(true)
    setMsg('')
    try {
      await onSave({ observation: observation.trim(), practice: practice.trim() })
      setMsg('저장됨')
    } catch (err) {
      setMsg(err?.message ?? '저장 실패')
    } finally {
      setSaving(false)
    }
  }

  const counter = (v) => (
    <span className={v.length > COMMENT_RECOMMENDED_CHARS ? 'text-amber-600' : 'text-gray-400'}>
      {v.length}/{COMMENT_RECOMMENDED_CHARS}자 권장
    </span>
  )

  return (
    <div className="border border-indigo-100 bg-indigo-50/40 rounded-xl p-3 space-y-2">
      <p className="text-[11px] font-bold text-indigo-800">
        교과 강사 코멘트 <span className="font-normal text-indigo-600">(성취도 분석표에 출력)</span>
        {comment?.authorName && <span className="font-normal text-gray-400"> · 마지막 작성 {comment.authorName}</span>}
      </p>
      <div>
        <div className="flex justify-between text-[10px] mb-0.5"><span className="font-semibold text-gray-600">관찰 및 조언</span>{counter(observation)}</div>
        <textarea value={observation} onChange={(e) => { setObservation(e.target.value); setMsg('') }} rows={2} disabled={!onSave}
          className={`${fieldClass} resize-none bg-white disabled:bg-gray-50`} placeholder="학생의 풀이 습관·강점·약점 관찰과 조언" />
      </div>
      <div>
        <div className="flex justify-between text-[10px] mb-0.5"><span className="font-semibold text-gray-600">실천과제</span>{counter(practice)}</div>
        <textarea value={practice} onChange={(e) => { setPractice(e.target.value); setMsg('') }} rows={2} disabled={!onSave}
          className={`${fieldClass} resize-none bg-white disabled:bg-gray-50`} placeholder="다음 시험까지 실천할 구체적인 과제" />
      </div>
      {onSave && (
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleSave} disabled={saving || !dirty}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-40 flex items-center gap-1">
            <Save size={12} /> {saving ? '저장 중…' : '코멘트 저장'}
          </button>
          {msg && <span className="text-[11px] text-gray-500">{msg}</span>}
        </div>
      )}
    </div>
  )
}
