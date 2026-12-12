// 성취도 분석표 출력 모달 (2026-12 클라이언트: 예비고1 1/2 모의고사 학생별 4쪽 양식).
// 국·영·수 회차를 하나씩 고르고(분석 정보가 있는 회차만), 대상 학생을 골라 묶음 PDF 1개로 출력한다.
// QuizMonitorTab(관리자·감독관)에서 오픈 — quizSets/attempts는 화면 스코프 그대로 받는다.

import { useMemo, useState } from 'react'
import ModalShell from '../common/ModalShell.jsx'
import DownloadPdfButton from '../../pdf/components/DownloadPdfButton.jsx'
import { buildFilename } from '../../pdf/utils/formatters.js'
import { GROUP_OPTIONS } from '../../data/groups.js'
import { todayStr } from '../../utils/dateUtils.js'
import { buildAchievementReport, isAnalysisSet, formatExamDate } from '../../context/selectors/achievementReport.js'

const SLOTS = ['국어', '영어', '수학']
const fieldClass = 'border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white w-full'
const pillClass = (active) =>
  `px-2.5 py-1 rounded-full text-[11px] font-semibold border transition flex-shrink-0 ${
    active ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
  }`


// 회차 제목·출처에서 머리글 기본값 추론 — '예비고1 1/2 모의고사 · 국어', 출처 '2026-12-13 하프 모의고사'
function defaultsFrom(set) {
  const base = (set?.title ?? '').split(' · ')[0].trim()
  const pre = /^예비\s?고\s?1\s*/.exec(base)
  const date = /(\d{4}-\d{2}-\d{2})/.exec(set?.source ?? '')?.[1]
  return {
    target: pre ? '예비 고1' : '',
    examName: pre ? base.slice(pre[0].length) : base,
    date: date ?? todayStr(),
  }
}

export default function AchievementReportModal({ quizSets, quizQuestions, attempts, students, comments, onClose }) {
  const questionsBySet = useMemo(() => {
    const map = {}
    for (const q of quizQuestions) (map[q.quizSetId] ??= []).push(q)
    return map
  }, [quizQuestions])

  // 과목별 후보 회차 — 분석 정보 있는 것만, 최신 먼저
  const candidates = useMemo(() => Object.fromEntries(SLOTS.map((subject) => [
    subject,
    quizSets
      .filter((st) => st.subject === subject && !st.isScoreOnly && isAnalysisSet(st, questionsBySet[st.id] ?? []))
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')),
  ])), [quizSets, questionsBySet])

  const [picked, setPicked] = useState(() =>
    Object.fromEntries(SLOTS.map((sub) => [sub, candidates[sub]?.[0]?.id ?? '']))
  )
  const firstSet = quizSets.find((st) => st.id === SLOTS.map((sub) => picked[sub]).find(Boolean))
  const [header, setHeader] = useState(() => defaultsFrom(firstSet))
  const [group, setGroup] = useState('전체')
  const [excluded, setExcluded] = useState(() => new Set()) // 체크 해제한 학생

  const chosenSets = SLOTS.map((sub) => quizSets.find((st) => st.id === picked[sub])).filter(Boolean)

  // 대상: 고른 회차 중 하나라도 응시한 학생 (그룹 필터 적용)
  const targets = useMemo(() => {
    const setIds = new Set(Object.values(picked).filter(Boolean))
    const ids = new Set(attempts.filter((a) => setIds.has(a.quizSetId)).map((a) => a.studentId))
    return students
      .filter((st) => ids.has(st.id) && (group === '전체' || (st.groups ?? []).includes(group)))
      .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'ko'))
  }, [attempts, students, group, picked])
  const selected = targets.filter((st) => !excluded.has(st.id))

  const toggle = (id) => setExcluded((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  const setField = (key) => (e) => setHeader((prev) => ({ ...prev, [key]: e.target.value }))

  return (
    <ModalShell title="성취도 분석표" onClose={onClose} maxWidth="max-w-xl">
      <p className="text-xs text-gray-500 leading-relaxed">
        과목별 회차를 고르면 학생마다 표지·성적 요약·성취도 분석·학습 체크리스트 4쪽이 출력됩니다.
        오답 코멘트와 보완 전략은 문항의 분석 정보에서, 강사 코멘트는 응시 상세에서 입력한 내용에서 가져옵니다.
      </p>

      <div className="space-y-2">
        {SLOTS.map((sub) => (
          <div key={sub} className="flex items-center gap-2">
            <span className="w-10 text-xs font-bold text-gray-600">{sub}</span>
            <select
              value={picked[sub]}
              onChange={(e) => setPicked((prev) => ({ ...prev, [sub]: e.target.value }))}
              className={fieldClass}
            >
              <option value="">선택 안 함</option>
              {candidates[sub].map((st) => (
                <option key={st.id} value={st.id}>{st.title} ({st.grade})</option>
              ))}
            </select>
          </div>
        ))}
        {SLOTS.every((sub) => candidates[sub].length === 0) && (
          <p className="text-xs text-amber-600">분석 정보(오답 코멘트·보완 전략)가 있는 회차가 없습니다.</p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <label className="text-[11px] text-gray-500">대상
          <input value={header.target} onChange={setField('target')} className={fieldClass} placeholder="예비 고1" />
        </label>
        <label className="text-[11px] text-gray-500">시험명
          <input value={header.examName} onChange={setField('examName')} className={fieldClass} placeholder="1/2 모의고사" />
        </label>
        <label className="text-[11px] text-gray-500">시험일
          <input type="date" value={header.date} onChange={setField('date')} className={fieldClass} />
        </label>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {['전체', ...GROUP_OPTIONS].map((g) => (
            <button key={g} type="button" onClick={() => setGroup(g)} className={pillClass(group === g)}>{g}</button>
          ))}
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-600">응시 학생 <span className="font-bold">{selected.length}</span> / {targets.length}명 선택</span>
          <span className="flex gap-2">
            <button type="button" className="text-emerald-700 font-semibold" onClick={() => setExcluded(new Set())}>전체 선택</button>
            <button type="button" className="text-gray-500 font-semibold" onClick={() => setExcluded(new Set(targets.map((st) => st.id)))}>전체 해제</button>
          </span>
        </div>
        <div className="max-h-48 overflow-y-auto border border-gray-100 rounded-xl divide-y divide-gray-50">
          {targets.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">고른 회차에 응시한 학생이 없습니다.</p>
          ) : targets.map((st) => {
            const done = chosenSets.filter((set) => attempts.some((a) => a.studentId === st.id && a.quizSetId === set.id))
            return (
              <label key={st.id} className="flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer">
                <input type="checkbox" checked={!excluded.has(st.id)} onChange={() => toggle(st.id)} />
                <span className="font-semibold text-gray-800">{st.name}</span>
                <span className="text-gray-400">{st.school}</span>
                <span className="ml-auto text-[10px] text-gray-400">{done.map((set) => set.subject).join('·')} 응시</span>
              </label>
            )
          })}
        </div>
      </div>

      <div className="flex justify-end">
        <DownloadPdfButton
          label={`분석표 PDF (${selected.length}명)`}
          disabled={selected.length === 0 || chosenSets.length === 0}
          buildDocument={async () => {
            const { default: AchievementReport } = await import('../../pdf/reports/AchievementReport.jsx')
            const subjectSets = chosenSets.map((set) => ({ set, questions: questionsBySet[set.id] ?? [] }))
            const data = { quizAttempts: attempts, quizInstructorComments: comments }
            const reports = selected.map((st) => buildAchievementReport(st, subjectSets, data))
            return {
              element: (
                <AchievementReport
                  reports={reports}
                  header={{
                    center: 'NAVI 센터',
                    target: header.target.trim(),
                    examName: header.examName.trim(),
                    dateLabel: formatExamDate(header.date),
                  }}
                />
              ),
              filename: buildFilename(
                '성취도분석표',
                [header.examName.trim(), selected.length === 1 ? selected[0].name : `${selected.length}명`].filter(Boolean).join('_')
              ),
            }
          }}
        />
      </div>
    </ModalShell>
  )
}
