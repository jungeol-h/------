import { Document, Page, View, Text, Image, StyleSheet } from '@react-pdf/renderer'
import {
  ANALYSIS_BOX, REMEDY_BOX, COMMENT_BOX, LINE_HEIGHT, fitBlocks, wrongLine, remedyLines,
} from '../../context/selectors/achievementReport.js'
import {
  CHECKLIST_META, WINTER_TASKS, SUNEUNG_ROUTINES, GRADE_ROUTINES, TERM_GOALS, CHECKLIST_FOOTER,
} from '../../data/highSchoolChecklist.js'

// 성취도 분석표 (A4 세로, 학생당 4쪽) — 2026-12 클라이언트 양식(예비고1 1/2 모의고사) 재현.
//  1쪽 표지 / 2쪽 성적 요약·문항 정오표 / 3쪽 과목별 오답 유형 분석·보완 영역·강사 코멘트 / 4쪽 학습 체크리스트(고정)
// 데이터는 context/selectors/achievementReport.js의 buildAchievementReport 결과를 그대로 받는다 — DataContext 의존 금지.
// 3쪽 칸은 selector와 같은 칸 크기 상수로 글자 크기·노출 개수를 맞춘다 (고정 높이 + overflow hidden).
// 페이지 번호는 정적 텍스트 — render 콜백 금지(pdf/README 크래시 이력).
// props: { reports: [buildAchievementReport 결과], header: { center, target, dateLabel, examName }, logoSrc }

const NAVY = '#1B2A4A'
const BLUE = '#2156B8'
const PURPLE = '#9B6BE0'
const INK = '#1F2937'
const MUTED = '#6B7280'
const LINE = '#C9D2E3'
const ZEBRA = '#F1F5FB'
const FIELD = '#F3F7FD'
const MARK_COLOR = { O: '#1D4ED8', X: '#DC2626', '-': '#6B7280', '': '#9CA3AF' }

const s = StyleSheet.create({
  page: { fontFamily: 'Pretendard', paddingTop: 30, paddingBottom: 26, paddingHorizontal: 32, color: INK },
  // 공통 머리
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  topLeft: { fontSize: 10, fontWeight: 700, color: NAVY },
  topRight: { fontSize: 8.5, color: MUTED },
  pageTitle: { fontSize: 21, fontWeight: 700, color: NAVY, marginTop: 6, paddingBottom: 6, borderBottomWidth: 1.2, borderBottomColor: NAVY, borderBottomStyle: 'solid' },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 6 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center' },
  sectionBar: { width: 3, height: 12, backgroundColor: BLUE, marginRight: 6 },
  sectionText: { fontSize: 11.5, fontWeight: 700, color: NAVY },
  note: { fontSize: 7, color: MUTED, marginTop: 2 },
  pageNo: { position: 'absolute', right: 32, bottom: 14, fontSize: 7.5, color: MUTED },
  // 표지
  cover: { flex: 1, alignItems: 'center' },
  coverLogo: { width: 190, marginTop: 92 },
  coverBar: { width: 40, height: 3, backgroundColor: PURPLE, marginTop: 72 },
  coverSub: { fontSize: 30, fontWeight: 600, color: NAVY, marginTop: 52 },
  coverTitle: { fontSize: 46, fontWeight: 700, color: NAVY, marginTop: 4 },
  coverFields: { position: 'absolute', bottom: 70, left: 110, right: 110 },
  coverField: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 22 },
  coverLabel: { width: 62, fontSize: 12, fontWeight: 700, color: NAVY },
  coverValue: { flex: 1, fontSize: 13, color: INK, paddingBottom: 3, paddingLeft: 4, borderBottomWidth: 0.8, borderBottomColor: NAVY, borderBottomStyle: 'solid' },
  // 2쪽 요약 표
  sumHead: { flexDirection: 'row', backgroundColor: NAVY, height: 20, alignItems: 'center' },
  sumHeadText: { fontSize: 8.5, fontWeight: 700, color: '#fff', textAlign: 'center' },
  sumRow: { flexDirection: 'row', height: 21, alignItems: 'center', borderBottomWidth: 0.6, borderBottomColor: LINE, borderBottomStyle: 'solid' },
  sumLabel: { width: 150, fontSize: 8, paddingLeft: 7 },
  sumCell: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 10 },
  sumBox: { width: 34, height: 15, borderWidth: 0.6, borderColor: LINE, borderStyle: 'solid', borderRadius: 2, backgroundColor: '#fff', justifyContent: 'center' },
  sumVal: { fontSize: 8, fontWeight: 700, textAlign: 'center' },
  sumUnit: { fontSize: 8, color: MUTED, marginLeft: 4 },
  // 2쪽 정오표
  gridRow: { flexDirection: 'row' },
  col: { flex: 1, borderWidth: 0.6, borderColor: LINE, borderStyle: 'solid', marginRight: 6 },
  colLast: { marginRight: 0 },
  colHead: { backgroundColor: NAVY, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 5, height: 18 },
  colHeadTitle: { fontSize: 9, fontWeight: 700, color: '#fff' },
  colHeadMeta: { fontSize: 6.5, color: '#fff' },
  subHead: { flexDirection: 'row', alignItems: 'center', height: 13, borderBottomWidth: 0.6, borderBottomColor: LINE, borderBottomStyle: 'solid' },
  subHeadText: { fontSize: 5.8, fontWeight: 700, color: INK },
  qRow: { flexDirection: 'row', alignItems: 'center', height: 18.5, borderBottomWidth: 0.4, borderBottomColor: '#E2E8F0', borderBottomStyle: 'solid' },
  qNo: { width: 13, fontSize: 6.5, textAlign: 'center' },
  qType: { flex: 1, paddingLeft: 2 },
  qCat: { fontSize: 6.2, fontWeight: 700, lineHeight: 1.1 },
  qDetail: { fontSize: 5.3, color: MUTED, lineHeight: 1.1 },
  qDiff: { width: 14, fontSize: 6.2, textAlign: 'center' },
  qPts: { width: 14, fontSize: 6.2, textAlign: 'center' },
  qMarkCell: { width: 20, alignItems: 'center' },
  qMark: { width: 16, height: 12, borderWidth: 0.5, borderColor: LINE, borderStyle: 'solid', borderRadius: 2, backgroundColor: '#fff', justifyContent: 'center' },
  qMarkText: { fontSize: 7.5, fontWeight: 700, textAlign: 'center' },
  // 3쪽
  subjHead: { backgroundColor: NAVY, height: 19, justifyContent: 'space-between', alignItems: 'center', flexDirection: 'row', paddingHorizontal: 9, marginTop: 6 },
  subjHeadText: { fontSize: 10, fontWeight: 700, color: '#fff' },
  subjHeadMeta: { fontSize: 7.5, color: '#E5E7EB' },
  subjBody: { borderWidth: 0.6, borderColor: LINE, borderStyle: 'solid', borderTopWidth: 0, paddingHorizontal: 10, paddingTop: 4, paddingBottom: 4 },
  label: { fontSize: 7.5, fontWeight: 700, color: BLUE, marginBottom: 3 },
  divider: { borderTopWidth: 0.6, borderTopColor: LINE, borderTopStyle: 'solid', marginTop: 4, paddingTop: 4 },
  empty: { fontSize: 7.5, color: MUTED },
  more: { color: MUTED },
  cmtHead: { flexDirection: 'row', backgroundColor: NAVY, height: 18, alignItems: 'center' },
  cmtHeadText: { fontSize: 8, fontWeight: 700, color: '#fff', textAlign: 'center' },
  cmtRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 0.6, borderBottomColor: LINE, borderBottomStyle: 'solid', paddingVertical: 2.5 },
  cmtSubj: { width: 46, fontSize: 8, fontWeight: 700, textAlign: 'center' },
  cmtBox: { flex: 1, height: COMMENT_BOX.height + 6, marginRight: 4, backgroundColor: FIELD, borderWidth: 0.5, borderColor: LINE, borderStyle: 'solid', borderRadius: 2, paddingHorizontal: 4, paddingVertical: 3, overflow: 'hidden' },
  // 4쪽
  ckSmall: { fontSize: 6.3, lineHeight: 1.35 },
  ckBoxHead: { backgroundColor: '#E4ECF9', paddingHorizontal: 5, paddingVertical: 2, fontSize: 7.5, fontWeight: 700, color: NAVY },
  ckItem: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 1.5 },
  ckSquare: { width: 5.5, height: 5.5, borderWidth: 0.5, borderColor: '#374151', borderStyle: 'solid', marginTop: 1.6, marginRight: 3 },
  tHead: { flexDirection: 'row', backgroundColor: NAVY },
  tHeadText: { fontSize: 6.8, fontWeight: 700, color: '#fff', textAlign: 'center', paddingVertical: 2.5 },
  tRow: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: LINE, borderBottomStyle: 'solid' },
  tSubj: { width: 46, fontSize: 7, fontWeight: 700, textAlign: 'center', backgroundColor: ZEBRA, paddingVertical: 2.5 },
  tCell: { flex: 1, fontSize: 6.3, paddingHorizontal: 4, paddingVertical: 2.5 },
})

const fmt = (v) => (v == null ? '' : Number.isInteger(v) ? String(v) : v.toFixed(1))

function Top({ header, right }) {
  return (
    <View style={s.topRow}>
      <Text style={s.topLeft}>{header.center}</Text>
      <Text style={s.topRight}>{right ?? [header.target, header.dateLabel].filter(Boolean).join('  ·  ')}</Text>
    </View>
  )
}

function SectionTitle({ text, right }) {
  return (
    <View style={s.sectionRow}>
      <View style={s.sectionTitle}>
        <View style={s.sectionBar} />
        <Text style={s.sectionText}>{text}</Text>
      </View>
      {right ? <Text style={{ fontSize: 7.5, color: MUTED }}>{right}</Text> : null}
    </View>
  )
}

// 줄 블록들을 칸에 맞춰 출력 (selector가 정한 크기·개수 사용)
function FittedLines({ blocks, size, hidden, hiddenLabel, boldFirst = false }) {
  return (
    <View>
      {blocks.map((lines, i) => (
        <View key={i} style={{ marginTop: i > 0 ? 2 : 0 }}>
          {lines.map((l, j) => (
            <Text key={j} style={{ fontSize: size, lineHeight: LINE_HEIGHT, fontWeight: boldFirst && j === 0 ? 700 : 400, color: boldFirst && j === 0 ? NAVY : INK }}>
              {l}
            </Text>
          ))}
        </View>
      ))}
      {hidden > 0 ? <Text style={[s.more, { fontSize: size, lineHeight: LINE_HEIGHT }]}>{hiddenLabel}</Text> : null}
    </View>
  )
}

function CoverPage({ header, student, logoSrc }) {
  return (
    <Page size="A4" style={s.page}>
      <View style={s.cover}>
        {logoSrc ? <Image src={logoSrc} style={s.coverLogo} /> : <View style={{ height: 60, marginTop: 92 }} />}
        <View style={s.coverBar} />
        <Text style={s.coverSub}>{header.examName}</Text>
        <Text style={s.coverTitle}>성취도 분석표</Text>
      </View>
      <View style={s.coverFields}>
        <View style={s.coverField}><Text style={s.coverLabel}>학생명</Text><Text style={s.coverValue}>{student.name}</Text></View>
        <View style={s.coverField}><Text style={s.coverLabel}>학교</Text><Text style={s.coverValue}>{student.school}</Text></View>
      </View>
    </Page>
  )
}

// 배점 안내 — 과목별 난도→배점이 일정하면 "하 3점 · 중 4점 · 상 5점", 아니면 "문항당 N점"
function pointsNote(subjects) {
  return subjects.map((sub) => {
    const byDiff = new Map()
    let consistent = true
    for (const r of sub.rows) {
      if (!r.difficulty) { consistent = false; break }
      if (byDiff.has(r.difficulty) && byDiff.get(r.difficulty) !== r.points) { consistent = false; break }
      byDiff.set(r.difficulty, r.points)
    }
    if (consistent && byDiff.size > 0) {
      const order = ['하', '중', '상']
      return `${sub.subject} 난이도별 배점 ${[...byDiff.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).map(([d, p]) => `${d} ${p}점`).join(' · ')}`
    }
    const pts = [...new Set(sub.rows.map((r) => r.points))]
    return pts.length === 1 ? `${sub.subject} 문항당 ${pts[0]}점` : null
  }).filter(Boolean).join('   /   ')
}

function SummaryPage({ header, subjects }) {
  const hasDiff = (sub) => sub.rows.some((r) => r.difficulty)
  const scaleNote = subjects
    .filter((sub) => sub.total > 0)
    .map((sub) => (sub.total === 100 ? `${sub.subject} = 원점수` : `${sub.subject} = 원점수 × ${String(Math.round((100 / sub.total) * 100) / 100)}`))
    .join(' · ')
  const rows = [
    { label: '원점수 / 배점 합계', val: (x) => fmt(x.score), unit: (x) => `/ ${x.total}점` },
    { label: '100점 기준 성적', val: (x) => fmt(x.scaled), unit: () => '/ 100점', bold: true },
    { label: '정답 수 / 전체 문항 수', val: (x) => fmt(x.correct), unit: (x) => `/ ${x.questionCount}문항` },
    { label: '정답률', val: (x) => (x.rate == null ? '' : `${fmt(x.rate)}`), unit: () => '/ 100%' },
    { label: '센터 응시자 평균(100점 기준)', val: (x) => fmt(x.centerAvg), unit: () => '/ 100점' },
  ]
  return (
    <Page size="A4" style={s.page}>
      <Top header={header} />
      <Text style={s.pageTitle}>성적 요약 및 문항 정오표</Text>

      <SectionTitle text="과목별 성적 요약" />
      <View style={s.sumHead}>
        <Text style={[s.sumHeadText, { width: 150, textAlign: 'left', paddingLeft: 7 }]}>평가 항목</Text>
        {subjects.map((sub) => <Text key={sub.setId} style={[s.sumHeadText, { flex: 1 }]}>{sub.subject}</Text>)}
      </View>
      {rows.map((row, i) => (
        <View key={row.label} style={[s.sumRow, { backgroundColor: i % 2 === 0 ? ZEBRA : '#fff' }]}>
          <Text style={[s.sumLabel, row.bold && { fontWeight: 700 }]}>{row.label}</Text>
          {subjects.map((sub) => (
            <View key={sub.setId} style={s.sumCell}>
              <View style={s.sumBox}><Text style={s.sumVal}>{sub.taken ? row.val(sub) : ''}</Text></View>
              <Text style={[s.sumUnit, row.bold && { fontWeight: 700, color: INK }]}>{row.unit(sub)}</Text>
            </View>
          ))}
        </View>
      ))}
      <Text style={[s.note, { marginTop: 5 }]}>100점 환산: {scaleNote}</Text>
      <Text style={s.note}>정답률 = 정답 수 ÷ 전체 문항 수 × 100 · 미응시 과목은 빈칸으로 표시됩니다.</Text>

      <SectionTitle text="과목별 문항 정오표" right="O 정답   X 오답   - 미응답" />
      <View style={s.gridRow}>
        {subjects.map((sub, ci) => (
          <View key={sub.setId} style={[s.col, ci === subjects.length - 1 && s.colLast]}>
            <View style={s.colHead}>
              <Text style={s.colHeadTitle}>{sub.subject}</Text>
              <Text style={s.colHeadMeta}>{sub.questionCount}문항 · {sub.total}점</Text>
            </View>
            <View style={s.subHead}>
              <Text style={[s.subHeadText, { width: 13, textAlign: 'center' }]}>번호</Text>
              <Text style={[s.subHeadText, { flex: 1, paddingLeft: 2 }]}>출제 유형 / 세부 판단</Text>
              {hasDiff(sub) ? <Text style={[s.subHeadText, { width: 14, textAlign: 'center' }]}>난도</Text> : null}
              <Text style={[s.subHeadText, { width: 14, textAlign: 'center' }]}>배점</Text>
              <Text style={[s.subHeadText, { width: 20, textAlign: 'center' }]}>정오</Text>
            </View>
            {sub.rows.map((r, i) => (
              <View key={r.no} style={[s.qRow, { backgroundColor: i % 2 === 1 ? ZEBRA : '#fff' }]}>
                <Text style={s.qNo}>{r.no}</Text>
                <View style={s.qType}>
                  <Text style={s.qCat}>{r.category}</Text>
                  {r.detail ? <Text style={s.qDetail}>{r.detail}</Text> : null}
                </View>
                {hasDiff(sub) ? <Text style={s.qDiff}>{r.difficulty}</Text> : null}
                <Text style={s.qPts}>{r.points}</Text>
                <View style={s.qMarkCell}>
                  <View style={s.qMark}><Text style={[s.qMarkText, { color: MARK_COLOR[r.mark] }]}>{r.mark}</Text></View>
                </View>
              </View>
            ))}
          </View>
        ))}
      </View>
      <Text style={[s.note, { marginTop: 5 }]}>{pointsNote(subjects)}</Text>
      <Text style={s.pageNo}>2/4</Text>
    </Page>
  )
}

function SubjectAnalysis({ sub }) {
  const meta = sub.taken
    ? `원점수 ${fmt(sub.score)} / ${sub.total}점 · 오답 ${sub.wrongCount}문항`
    : '미응시'
  const wrongBlocks = sub.analysis.items.map((w) => [wrongLine(w)])
  const remedyBlocks = sub.remedy.items.map(remedyLines)
  return (
    <View wrap={false}>
      <View style={s.subjHead}>
        <Text style={s.subjHeadText}>{sub.subject}</Text>
        <Text style={s.subjHeadMeta}>{meta}</Text>
      </View>
      <View style={s.subjBody}>
        <Text style={s.label}>오답 유형 분석</Text>
        <View style={{ height: ANALYSIS_BOX.height, overflow: 'hidden' }}>
          {!sub.taken ? <Text style={s.empty}>이 과목은 응시 기록이 없습니다.</Text>
            : wrongBlocks.length === 0 ? <Text style={s.empty}>오답이 없습니다. 모든 문항을 맞혔습니다.</Text>
              : <FittedLines blocks={wrongBlocks} size={sub.analysis.size} hidden={sub.analysis.hidden} hiddenLabel={`외 ${sub.analysis.hidden}문항 오답 — 2쪽 정오표 참고`} />}
        </View>
        <View style={s.divider}>
          <Text style={s.label}>보완 영역</Text>
          <View style={{ height: REMEDY_BOX.height, overflow: 'hidden' }}>
            {remedyBlocks.length === 0 ? <Text style={s.empty}>{sub.taken && sub.wrongCount > 0 ? '연결된 보완 전략이 없습니다.' : '—'}</Text>
              : <FittedLines blocks={remedyBlocks} size={sub.remedy.size} hidden={sub.remedy.hidden} hiddenLabel={`외 ${sub.remedy.hidden}개 보완 유형`} boldFirst />}
          </View>
        </View>
      </View>
    </View>
  )
}

function CommentText({ text }) {
  const t = String(text ?? '').trim()
  if (!t) return null
  const { size } = fitBlocks([t.split('\n')], COMMENT_BOX, [7.5, 7, 6.5, 6, 5.5, 5])
  return <Text style={{ fontSize: size, lineHeight: LINE_HEIGHT }}>{t}</Text>
}

function AnalysisPage({ header, subjects }) {
  return (
    <Page size="A4" style={s.page}>
      <Top header={header} />
      <Text style={s.pageTitle}>과목별 성취도 분석</Text>
      <Text style={[s.note, { fontSize: 7.5, marginTop: 4 }]}>오답에 해당하는 문항의 점검 코멘트와 보완 과제가 정오 결과에 따라 표시됩니다. 오답이 많은 유형부터, 배점이 큰 문항부터 나열합니다.</Text>
      {subjects.map((sub) => <SubjectAnalysis key={sub.setId} sub={sub} />)}

      <SectionTitle text="교과 강사 코멘트" />
      <View style={s.cmtHead}>
        <Text style={[s.cmtHeadText, { width: 46 }]}>과목</Text>
        <Text style={[s.cmtHeadText, { flex: 1 }]}>관찰 및 조언</Text>
        <Text style={[s.cmtHeadText, { flex: 1 }]}>실천과제</Text>
      </View>
      {subjects.map((sub, i) => (
        <View key={sub.setId} style={[s.cmtRow, { backgroundColor: i % 2 === 0 ? ZEBRA : '#fff' }]}>
          <Text style={s.cmtSubj}>{sub.subject}</Text>
          <View style={s.cmtBox}><CommentText text={sub.comment?.observation} /></View>
          <View style={s.cmtBox}><CommentText text={sub.comment?.practice} /></View>
        </View>
      ))}
      <Text style={s.pageNo}>3/4</Text>
    </Page>
  )
}

function CheckItem({ text }) {
  return (
    <View style={s.ckItem}>
      <View style={s.ckSquare} />
      <Text style={[s.ckSmall, { flex: 1 }]}>{text}</Text>
    </View>
  )
}

function ChecklistPage({ header }) {
  const rows3 = [WINTER_TASKS.subjects.slice(0, 3), WINTER_TASKS.subjects.slice(3, 6)]
  return (
    <Page size="A4" style={s.page}>
      <Top header={header} right={CHECKLIST_META.right} />
      <Text style={s.pageTitle}>{CHECKLIST_META.title}</Text>

      <SectionTitle text={WINTER_TASKS.title} right={WINTER_TASKS.note} />
      {rows3.map((row, ri) => (
        <View key={ri} style={[s.gridRow, { marginBottom: 4 }]}>
          {row.map((sub, ci) => (
            <View key={sub.subject} style={{ flex: 1, marginRight: ci < 2 ? 6 : 0, borderWidth: 0.5, borderColor: LINE, borderStyle: 'solid' }}>
              <Text style={s.ckBoxHead}>{sub.subject}</Text>
              <View style={{ paddingHorizontal: 4, paddingBottom: 3 }}>
                {sub.items.map((it) => <CheckItem key={it} text={it} />)}
              </View>
            </View>
          ))}
        </View>
      ))}

      <SectionTitle text={SUNEUNG_ROUTINES.title} right={SUNEUNG_ROUTINES.note} />
      <View style={s.tHead}>
        <Text style={[s.tHeadText, { width: 46 }]}>과목</Text>
        <Text style={[s.tHeadText, { flex: 1.5 }]}>출제 범위와 평가 방식</Text>
        <Text style={[s.tHeadText, { flexGrow: 0, flexShrink: 0, flexBasis: 80, width: 80 }]}>문항 수 / 시간</Text>
        <Text style={[s.tHeadText, { flex: 1.9 }]}>권장 기본 루틴</Text>
      </View>
      {SUNEUNG_ROUTINES.rows.map((r) => (
        <View key={r.subject} style={s.tRow}>
          <Text style={s.tSubj}>{r.subject}</Text>
          <Text style={[s.tCell, { flex: 1.5 }]}>{r.scope}</Text>
          <Text style={[s.tCell, { flexGrow: 0, flexShrink: 0, flexBasis: 80, width: 80, fontWeight: 700, textAlign: 'center' }]}>{r.countTime}</Text>
          <Text style={[s.tCell, { flex: 1.9 }]}>{r.routine}</Text>
        </View>
      ))}
      <View style={{ backgroundColor: '#E4ECF9', paddingHorizontal: 7, paddingVertical: 4, marginTop: 4 }}>
        <Text style={[s.ckSmall, { color: NAVY }]}>
          <Text style={{ fontWeight: 700, color: BLUE }}>{SUNEUNG_ROUTINES.commonRoutine.label}   </Text>
          <Text style={{ fontWeight: 700 }}>{SUNEUNG_ROUTINES.commonRoutine.lines[0]}</Text>
        </Text>
        {SUNEUNG_ROUTINES.commonRoutine.lines.slice(1).map((l, i) => (
          <Text key={i} style={[s.ckSmall, { color: i === 1 ? MUTED : INK }]}>{l}</Text>
        ))}
      </View>

      <SectionTitle text={GRADE_ROUTINES.title} right={GRADE_ROUTINES.note} />
      <View style={s.tHead}>
        <Text style={[s.tHeadText, { width: 46 }]}>과목</Text>
        {GRADE_ROUTINES.columns.map((c) => <Text key={c} style={[s.tHeadText, { flex: 1 }]}>{c}</Text>)}
      </View>
      {GRADE_ROUTINES.rows.map((r) => (
        <View key={r.subject} style={[s.tRow, { alignItems: 'stretch' }]}>
          <View style={[s.tSubj, { justifyContent: 'center' }]}><Text style={{ fontSize: 7, fontWeight: 700, textAlign: 'center' }}>{r.subject}</Text></View>
          {r.cells.map((c, ci) => (
            <View key={ci} style={[s.tCell, { paddingVertical: 2 }]}>
              <Text style={[s.ckSmall, { fontWeight: 700, color: BLUE }]}>{c.heading}</Text>
              {c.items.map((it) => <CheckItem key={it} text={it} />)}
            </View>
          ))}
        </View>
      ))}

      <SectionTitle text={TERM_GOALS.title} />
      <View style={s.tHead}>
        <Text style={[s.tHeadText, { width: 46 }]}>시기</Text>
        {TERM_GOALS.columns.map((c) => <Text key={c} style={[s.tHeadText, { flex: 1 }]}>{c}</Text>)}
      </View>
      {TERM_GOALS.rows.map((r) => (
        <View key={r.term} style={s.tRow}>
          <Text style={s.tSubj}>{r.term}</Text>
          {r.cells.map((c, ci) => (
            <View key={ci} style={[s.tCell, { paddingVertical: 1.5 }]}><CheckItem text={c} /></View>
          ))}
        </View>
      ))}

      <Text style={[s.ckSmall, { marginTop: 6, fontWeight: 700 }]}>{CHECKLIST_FOOTER.notice}</Text>
      <Text style={[s.ckSmall, { color: MUTED }]}>
        공식 자료   {CHECKLIST_FOOTER.sources.join('   ')}
      </Text>
      <Text style={s.pageNo}>4/4</Text>
    </Page>
  )
}

export default function AchievementReport({ reports = [], header = {}, logoSrc = '/navi-logo.png' }) {
  const h = { center: 'NAVI 센터', target: '', dateLabel: '', examName: '', ...header }
  return (
    <Document title={`${h.examName} 성취도 분석표`}>
      {reports.flatMap((r) => [
        <CoverPage key={`${r.student.id}-1`} header={h} student={r.student} logoSrc={logoSrc} />,
        <SummaryPage key={`${r.student.id}-2`} header={h} subjects={r.subjects} />,
        <AnalysisPage key={`${r.student.id}-3`} header={h} subjects={r.subjects} />,
        <ChecklistPage key={`${r.student.id}-4`} header={h} />,
      ])}
    </Document>
  )
}
