# pdf/ — @react-pdf/renderer 기반 PDF 리포트

전부 **클라이언트 렌더링**이다 (서버 렌더링 금지 — 서버가 없다).

```
config/     fonts.js(Pretendard 등록) · styles.js(colors/fontSize 토큰) · meta.js(ROLE_LABEL 등)
components/ PageWrapper · Section · Table · KpiGrid · InfoGrid(라벨-값 2열) · ChartImage
            ReportHeader/Footer · DownloadPdfButton · PdfPreviewModal
            CounselingFormLayout(관공서 서식 상담 리포트 공용 골격 — 세로 flex:1 금지 주석 필독)
utils/      downloadPdf.js(renderPdfBlob/saveBlob) · captureChart.js(Recharts→PNG) · formatters.js
reports/    UserListReport · StatisticsReport(미사용 — 월간 종합으로 교체됨) · QuizReport ·
            GrowthReport(학생별 월간 종합성장리포트 — 월 선택·차트 4종·코칭/피드백,
            트리거는 components/reports/GrowthReportModal, 구 ReflectionReport 대체 2026-08) ·
            GrowthSummaryReport(종합성장 요약 1쪽 A4 가로 — 같은 모달의 두 번째 버튼, 차트는 View로 직접
            그림·카드 고정높이+폰트 자동축소로 반드시 1페이지, 권장 글자수는 selectors/growthReport의
            SUMMARY_TEXT_LIMITS) ·
            MonthlyOperationsReport(월간 종합 — 강사별 시수·이용 현황)
            MonthlyCounselingReport(강사별 월간) · MonthlyLessonReport(강사별 월간 수업보고 —
            교재·과제) · StudentCounselingReport(학생별 — 등록일정은
            data/attendanceBlocks.js 시간블록 기호) — 셋 다 관공서 서식이라
            PageWrapper 대신 자체 Document/Page + CounselingFormLayout 골격
            ExamFeedbackReport(학생×시험 1건 내신 피드백 보고서 — PageWrapper 기반, 트리거는
            StudentDetailPage ExamFeedbackSection · student/ExamFeedbackTab, 저장된 기록 있을 때만 노출)
            AchievementReport(성취도 분석표 — 모의고사형 확인평가 국·영·수 학생별 4쪽 A4 세로, 2026-12
            클라이언트 양식. 자체 Document/Page, 데이터는 selectors/achievementReport.js, 3쪽 칸 크기는
            selector 상수(ANALYSIS_BOX 등)와 공유, 4쪽 체크리스트 원문은 data/highSchoolChecklist.js,
            트리거는 components/admin/AchievementReportModal — QuizMonitorTab '성취도 분석표')
```

## 새 리포트 추가 패턴

1. `reports/XxxReport.jsx` — **DataContext 의존 금지, 순수 props만** (기존 5종 전부 이 원칙).
   PageWrapper > Section > Table/KpiGrid/InfoGrid 조립.
2. 데이터 조립은 selector에서 (예: `selectors/reflectionReport.js`).
3. 트리거 버튼은 `DownloadPdfButton`:
   ```jsx
   <DownloadPdfButton buildDocument={async () => ({ element: <XxxReport {...props} />, filename })} />
   ```
   `buildDocument` 비동기 콜백이 현행 API — 파일명은 `utils/formatters.js`의 `buildFilename()`.
   미리보기 모달(PdfPreviewModal)이 자동으로 붙는다.
4. 차트가 필요하면 화면의 Recharts를 `captureChart.js`로 PNG 캡처 → `ChartImage`로 삽입.

## ⚠️ 금기 (실제 크래시 이력)

- **`render={({ pageNumber }) => …}` 동적 페이지번호 콜백 절대 금지** — @react-pdf 4.5.1에서
  다중 페이지 + 푸터 render 콜백 조합이 `unsupported number` 크래시를 낸다
  (ReportFooter에 경고 주석 있음. 페이지번호는 정적 텍스트로).
- PdfPreviewModal의 iframe에 `flex-1`(basis 0) 주지 말 것 — 높이가 짓눌린다.
- 폰트는 fonts.js에 등록된 것만. 시스템 폰트 가정 금지.
