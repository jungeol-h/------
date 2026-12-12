import { useState } from 'react'
import { X, Save, ChevronDown, ChevronUp } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { AttachmentField } from '../counseling/AttachmentField.jsx'
import {
  validateQuizAttachment, uploadQuizFiles, removeQuizFiles,
  MAX_QUIZ_ATTACHMENTS, MAX_QUIZ_ATTACHMENT_MB,
} from '../../lib/quizFiles.js'
import {
  choiceMark, MCQ_MIN_CHOICES, MCQ_MAX_CHOICES, MCQ_DEFAULT_CHOICES,
} from '../../utils/quizChoices.js'

// 객관식 초기 보기 — 기존 보기가 있으면 그 개수, 없으면 기본 5지선다(빈 텍스트)
const initChoices = (initial) =>
  initial?.type === 'mcq' && initial.choices?.length >= MCQ_MIN_CHOICES
    ? initial.choices.map((c) => String(c ?? ''))
    : Array(MCQ_DEFAULT_CHOICES).fill('')

export default function QuizQuestionEditModal({ mode = 'create', initial, quizSetId, defaultOrderNo = 1, onSubmit, onClose }) {
  const { currentUser } = useAuth()
  const [orderNo, setOrderNo] = useState(initial?.orderNo ?? defaultOrderNo)
  const [type, setType] = useState(initial?.type ?? 'short')
  const [question, setQuestion] = useState(initial?.question ?? '')
  const [acceptedAnswersRaw, setAcceptedAnswersRaw] = useState(
    initial?.acceptedAnswers ? initial.acceptedAnswers.join(', ') : ''
  )
  const [explanation, setExplanation] = useState(initial?.explanation ?? '')
  const [hint, setHint] = useState(initial?.hint ?? '')
  const [points, setPoints] = useState(initial?.points ?? 1) // 문항 배점 — 단답형은 정답 시 만점, 서술형은 부분점수 가능
  // 객관식 — 보기 텍스트(빈칸 허용: 보기가 첨부 이미지에만 있는 문제) + 정답 보기 번호(복수정답 허용)
  const [choices, setChoices] = useState(() => initChoices(initial))
  const [correctNos, setCorrectNos] = useState(() =>
    initial?.type === 'mcq'
      ? (initial.acceptedAnswers ?? []).map(Number).filter((n) => Number.isInteger(n) && n >= 1)
      : []
  )
  // 분석 정보(선택) — 성취도 분석표 정오표·오답 유형 분석에 쓰인다
  const [analysis, setAnalysis] = useState({
    category: initial?.category ?? '',
    detail: initial?.detail ?? '',
    difficulty: initial?.difficulty ?? '',
    remedyType: initial?.remedyType ?? '',
    wrongComment: initial?.wrongComment ?? '',
  })
  const [analysisOpen, setAnalysisOpen] = useState(
    () => !!(initial?.category || initial?.remedyType || initial?.wrongComment)
  )
  const setAnalysisField = (key) => (e) => setAnalysis((prev) => ({ ...prev, [key]: e.target.value }))
  const [existingAttachments, setExistingAttachments] = useState(initial?.attachments ?? [])
  const [attachFiles, setAttachFiles] = useState([]) // 업로드 대기 File[]
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const isEdit = mode === 'edit'

  const parsedAnswers = acceptedAnswersRaw
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)

  const isEssay = type === 'essay'
  const isMcq = type === 'mcq'
  // 보기 개수를 줄이면 범위 밖 정답 번호는 무시
  const validCorrectNos = correctNos.filter((n) => n <= choices.length).sort((a, b) => a - b)

  const setChoiceCount = (n) =>
    setChoices((prev) => (n > prev.length ? [...prev, ...Array(n - prev.length).fill('')] : prev.slice(0, n)))
  const toggleCorrect = (no) =>
    setCorrectNos((prev) => (prev.includes(no) ? prev.filter((n) => n !== no) : [...prev, no]))
  const pointsValid = Number.isInteger(Number(points)) && Number(points) >= 1

  const canSubmit =
    question.trim() &&
    pointsValid &&
    (isEssay || (isMcq ? validCorrectNos.length > 0 : parsedAnswers.length > 0)) &&
    Number.isFinite(Number(orderNo)) &&
    Number(orderNo) > 0

  const handleSubmit = async () => {
    if (!canSubmit) return
    setSaving(true)
    setErrorMsg('')
    try {
      const uploaded = attachFiles.length > 0 ? await uploadQuizFiles(attachFiles, currentUser?.id) : []
      await onSubmit({
        quizSetId,
        orderNo: Number(orderNo),
        type,
        question: question.trim(),
        acceptedAnswers: isEssay ? [] : isMcq ? validCorrectNos.map(String) : parsedAnswers,
        choices: isMcq ? choices.map((c) => c.trim()) : [],
        explanation: explanation.trim(),
        hint: hint.trim(),
        points: Number(points),
        attachments: [...existingAttachments, ...uploaded],
        category: analysis.category.trim(),
        detail: analysis.detail.trim(),
        difficulty: analysis.difficulty,
        remedyType: analysis.remedyType.trim(),
        wrongComment: analysis.wrongComment.trim(),
      })
      // 수정에서 제거된 첨부의 실파일 정리 (best-effort — 셔플 복제본과 path 공유 가능성은 수용)
      if (isEdit) {
        const keptPaths = new Set(existingAttachments.map((a) => a.path))
        removeQuizFiles((initial?.attachments ?? []).filter((a) => !keptPaths.has(a.path)).map((a) => a.path))
      }
      onClose()
    } catch (err) {
      setErrorMsg(err?.message ?? '저장 중 오류가 발생했습니다.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg max-h-[90vh] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <p className="text-sm font-bold text-gray-800">{isEdit ? '문제 편집' : '새 문제 추가'}</p>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-3">
          <div>
            <label className="block text-[11px] font-bold text-gray-500 mb-1">문제 번호 *</label>
            <input
              type="number"
              min={1}
              value={orderNo}
              onChange={(e) => setOrderNo(e.target.value)}
              className="w-32 px-3 py-2 rounded-lg border border-gray-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-500 mb-1">문제 유형 *</label>
            <div className="flex rounded-lg border border-gray-200 overflow-hidden w-fit">
              {[['short', '단답형'], ['mcq', '객관식'], ['essay', '서술형']].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setType(value)}
                  className={`px-4 py-2 text-sm font-semibold transition ${
                    type === value ? 'bg-emerald-600 text-white' : 'bg-white text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {isEssay && (
              <p className="text-[11px] text-amber-600 mt-1">
                서술형은 제출 후 선생님이 0~배점 사이 점수로 채점합니다 (자동채점 없음)
              </p>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-500 mb-1">배점 *</label>
            <input
              type="number"
              min={1}
              step={1}
              value={points}
              onChange={(e) => setPoints(e.target.value)}
              className="w-32 px-3 py-2 rounded-lg border border-gray-200 text-sm"
            />
            <p className="text-[11px] text-gray-400 mt-1">
              {isEssay
                ? '서술형은 0~배점 사이에서 부분점수를 줄 수 있습니다'
                : isMcq
                  ? '객관식은 정답 보기를 고르면 배점만큼 득점합니다'
                  : '단답형은 정답이면 배점만큼 득점합니다'}
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-500 mb-1">문제 본문 *</label>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm resize-none"
              placeholder="문제 내용을 입력하세요"
            />
          </div>

          {isMcq && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-gray-500">보기 · 정답 *</label>
                <div className="flex items-center gap-1 text-[11px] text-gray-500">
                  <span>보기 수</span>
                  {Array.from({ length: MCQ_MAX_CHOICES - MCQ_MIN_CHOICES + 1 }, (_, i) => MCQ_MIN_CHOICES + i).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setChoiceCount(n)}
                      className={`w-6 h-6 rounded-md font-semibold ${
                        choices.length === n ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                {choices.map((text, i) => {
                  const no = i + 1
                  const correct = validCorrectNos.includes(no)
                  return (
                    <div key={no} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleCorrect(no)}
                        title={correct ? '정답 해제' : '정답으로 지정'}
                        className={`w-8 h-8 flex-shrink-0 rounded-lg text-base font-bold border transition ${
                          correct
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-gray-200 text-gray-400 hover:border-emerald-300'
                        }`}
                      >
                        {choiceMark(no)}
                      </button>
                      <input
                        type="text"
                        value={text}
                        onChange={(e) => setChoices((prev) => prev.map((c, j) => (j === i ? e.target.value : c)))}
                        className="flex-1 px-3 py-1.5 rounded-lg border border-gray-200 text-sm"
                        placeholder={`보기 ${no} (비우면 번호만 표시)`}
                      />
                    </div>
                  )
                })}
              </div>
              <p className="text-[11px] text-gray-400 mt-1">
                번호를 눌러 정답을 지정하세요.
                {validCorrectNos.length > 1 && ' 정답이 여러 개면 그중 하나만 골라도 정답 처리됩니다.'}
                {' '}보기가 이미지에 있으면 텍스트는 비워도 됩니다.
              </p>
            </div>
          )}

          {!isEssay && !isMcq && (
            <div>
              <label className="block text-[11px] font-bold text-gray-500 mb-1">정답 *</label>
              <textarea
                value={acceptedAnswersRaw}
                onChange={(e) => setAcceptedAnswersRaw(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm resize-none"
                placeholder="여러 정답은 쉼표 또는 줄바꿈으로 구분 (예: 품사, 단어의 갈래)"
              />
              {parsedAnswers.length > 0 && (
                <p className="text-[11px] text-gray-400 mt-1">
                  인식된 정답 {parsedAnswers.length}개: {parsedAnswers.join(' · ')}
                </p>
              )}
            </div>
          )}

          <AttachmentField
            existing={existingAttachments}
            onRemoveExisting={(path) => setExistingAttachments((prev) => prev.filter((a) => a.path !== path))}
            pending={attachFiles}
            onChangePending={setAttachFiles}
            accept="image/jpeg,image/png,image/webp,application/pdf,.pdf"
            validate={validateQuizAttachment}
            kindLabel="이미지·PDF"
            maxCount={MAX_QUIZ_ATTACHMENTS}
            maxMb={MAX_QUIZ_ATTACHMENT_MB}
          />

          <div className="border border-gray-100 rounded-xl">
            <button
              type="button"
              onClick={() => setAnalysisOpen((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-2 text-left"
            >
              <span className="text-[11px] font-bold text-gray-500">분석 정보 (선택 · 성취도 분석표용)</span>
              {analysisOpen ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
            </button>
            {analysisOpen && (
              <div className="px-3 pb-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input value={analysis.category} onChange={setAnalysisField('category')} placeholder="출제 유형 (예: 원인 분석과 판별)" className="px-3 py-2 rounded-lg border border-gray-200 text-sm" />
                  <input value={analysis.detail} onChange={setAnalysisField('detail')} placeholder="세부 판단 (선택)" className="px-3 py-2 rounded-lg border border-gray-200 text-sm" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-gray-500">난도</span>
                  {['', '하', '중', '상'].map((d) => (
                    <button
                      key={d || 'none'}
                      type="button"
                      onClick={() => setAnalysis((prev) => ({ ...prev, difficulty: d }))}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                        analysis.difficulty === d ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                      }`}
                    >
                      {d || '없음'}
                    </button>
                  ))}
                </div>
                <input value={analysis.remedyType} onChange={setAnalysisField('remedyType')} placeholder="보완 유형 (보완 전략의 유형 이름과 같게)" className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm" />
                <textarea value={analysis.wrongComment} onChange={setAnalysisField('wrongComment')} rows={2} placeholder="오답 유형 분석 코멘트 — 이 문항을 틀렸을 때 분석표에 나갈 문장" className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm resize-none" />
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-500 mb-1">해설 (선택)</label>
            <textarea
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm resize-none"
              placeholder="제출 후 학생에게 보여줄 해설"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-500 mb-1">힌트 (선택)</label>
            <input
              type="text"
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
              placeholder="학생에게 보여줄 힌트"
            />
          </div>

          {errorMsg && (
            <div className="bg-red-50 border border-red-100 rounded-lg px-3 py-2 text-xs text-red-700">
              {errorMsg}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-gray-100 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-gray-100 text-sm font-semibold text-gray-700"
          >
            취소
          </button>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit || saving}
            className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-sm font-semibold text-white flex items-center justify-center gap-1 disabled:opacity-50"
          >
            <Save size={16} />
            {saving ? '저장 중…' : '저장'}
          </button>
        </div>
      </div>
    </div>
  )
}
