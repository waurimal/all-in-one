# All-in-One 프로젝트 현황 및 작업 기록

- **최종 저장 일시**: 2026-12-31 19:56 (KST)
- **최종 커밋 / 배포 기준**: `5188bb1` (`main` 푸시 및 Firebase App Hosting 라이브 배포 완료)
- **로컬 경로**: `G:\내 드라이브\2027\00_github\all-in-one`
- **GitHub 저장소**: https://github.com/waurimal/all-in-one (`main` 브랜치)
- **라이브 배포 URL (Firebase App Hosting)**: https://all-in-one--all-in-one-studio-5023c.asia-east1.hosted.app
- **Firebase 프로젝트**: `all-in-one-studio-5023c` (Blaze, Backend `all-in-one`, Region `asia-east1`)
- **Firebase 콘솔**: https://console.firebase.google.com/project/all-in-one-studio-5023c/apphosting

---

## 1. 완료된 Phase 1 MVP 기능

1. **기획·설계 확정 (`docs/service-plan.md`)**
   - 초·중·고 범용 수행평가 및 학생부 초안 작성 워크플로우
   - Next.js (App Router, TS) + Firebase 올인원 + 브라우저 로컬 PDF 파이프라인 + Zero-Knowledge 개인정보 보호 설계
2. **Zero-Knowledge 보안 & 명렬표 암호화 (`src/lib/crypto/rosterVault.ts`)**
   - 학생 실명 대신 익명 부호(`STU_01~`)만 클라우드/AI에 전달
   - `Web Crypto API (PBKDF2-SHA256 + AES-256-GCM)` 기반 명렬표 로컬 암호화 및 완전 로컬 모드(`IndexedDB` 전용) 지원
   - 수시 관찰 메모 내 학생 실명 자동 익명 치환
3. **루브릭 빌더 & 로컬 QR 답안지 생성 (`src/lib/pdf/qrSheetGenerator.ts`, `src/components/StepRubricBuilder.tsx`)**
   - 성취기준·평가 문항 기반 AI 루브릭 초안 생성 및 교사 편집 UI
   - 상단 개인정보 마스킹 존 + 학생별 자동 분할 QR 코드가 포함된 A4 PDF 브라우저 로컬 생성
4. **브라우저 로컬 PDF 분할 & 마스킹 (`src/lib/pdf/localScanEngine.ts`, `src/components/StepLocalScanSplit.tsx`)**
   - `pdfjs-dist` 1쪽 단위 스트리밍 렌더링(저사양 PC 메모리 보호)
   - **전용 QR 자동 분할** 및 **일반 자체 답안지 고정 페이지 수 분할** 양방향 지원
   - 업로드 전 `Canvas` 상단 이름란 로컬 마스킹, 회전/삭제/학생 재매칭 검수 UI
5. **표본 캘리브레이션 & Split View 고속 채점 (`src/components/StepCalibrationGrade.tsx`, `src/app/api/ai/grade/route.ts`)**
   - 대표 답안 3~5장 표본 채점·교사 보정 후 확정 기준(Few-Shot)으로 나머지 반 전체 일괄 채점
   - 검토 필요(악필·경계선 점수) 우선 필터링, 확대/전사 편집, 단축키 지원
6. **맞춤형 피드백 & NEIS 학생부 검증 (`src/lib/neis/engine.ts`, `src/components/StepFeedbackRecords.tsx`)**
   - 학교급별 톤(초등/중등/고등) 개별 피드백 일괄 생성
   - 결정론적 NEIS UTF-8 바이트 계산(한글 3B / 영문·공백 1B / 줄바꿈 2B), 기재 금지어·문체 탐지, 학급 내 유사도 경고 및 차별화 재생성
   - 로컬 복호화 실명 결합 NEIS 복사 및 Excel(UTF-8 BOM CSV) 다운로드
7. **Firebase 보안 규칙 & 배포 인프라**
   - `firestore.rules` (교사별 완전 격리, Zero-PII 강제, 불변 소유권 키 검증)
   - `storage.rules` (교사별 마스킹 이미지만 허용, 5MB 이하 이미지 제한)
   - `firebase.json`, `apphosting.yaml`, `firestore.indexes.json`, `.firebaserc`, `.devcontainer/devcontainer.json`

---

## 2. 완료된 Phase 2 고도화 기능 (1~5 전체 완료)

1. **2022 개정 교육과정 성취기준 전체 DB 및 고속 검색 (`/api/curriculum/search`, `src/lib/curriculum/fullCatalog.ts`, `src/components/StepRubricBuilder.tsx`)**
   - 초·중·고 2022 개정 교육과정 **전체 4,450종**(초등 621 · 중등 715 · 고등 3,114, MIT 오픈소스 데이터셋 기반) 서버 인메모리 색인 구축 (클라이언트 번들 증가 없음)
   - 한국어 조사 제거·어간/핵심역량 동의어 확장(`의사소통`, `분수의 나눗셈`, `광합성`, `삼국시대`, `헌법`, `시조` 등)·2글자 바이그램 복합어 폴백·자동 검색 범위 확장, 명시적 `검색` 버튼·**단일 교과 검색 시 `{학교급} 전체 교과에서 보기` 원클릭 확장 버튼**·더 보기·231개 고등학교 세부 과목 선택 지원
2. **일반 답안지 상단 이름/학번 크롭 보조 인식 + 드래그 마스킹 영역 편집 (`src/components/InteractiveMaskEditor.tsx`, `src/app/api/ai/detect-header/route.ts`, `src/lib/pdf/localScanEngine.ts`)**
   - 1쪽 미리보기 위 마우스·터치 드래그 및 키보드 좌표 슬라이더/프리셋으로 커스텀 마스킹 영역 지정
   - 상단 기입란만 경량 크롭(~15KB)해 Gemini Flash로 학번·텍스트 추출 후 **교사 브라우저 로컬에서 명렬표와 대조(명렬표 서버 미전송)**
   - 순서가 뒤섞인 일반 답안지 샘플 PDF 생성 + 번호순 자동 정렬 기능 추가
3. **인쇄용 개별 피드백 카드 PDF 생성 (`src/lib/pdf/feedbackCardGenerator.ts`, `src/components/StepFeedbackRecords.tsx`)**
   - 브라우저 로컬에서 복호화된 학생 실명을 결합해 한글 A4 피드백 카드 PDF 생성(Zero-Knowledge 유지)
   - **2명/쪽 (A4 반절 절취선 절약형)** 및 **1명/쪽 (A4 루브릭 막대 상세 리포트)** 양식 선택, 학급 일괄·개별 다운로드 지원
4. **다중 수행평가 누적 관리 & 모바일 친화 수시 관찰 메모 UI (`src/components/TeacherStudio.tsx`, `src/components/QuickMemoSheet.tsx`, `src/lib/storage/localStore.ts`)**
   - 한 학급 내 여러 수행평가를 추가·전환·누적 저장(IndexedDB v1→v2 무중단 자동 마이그레이션)
   - 학생부 생성 시 체크박스로 다중 수행평가를 묶어 성장 중심 세특/교과발달 초안 종합 생성(누적 CSV 포함)
   - 어느 단계에서나 열 수 있는 모바일 친화 수시 관찰 메모 시트(원탭 학생 칩, `#태그`, Web Speech 음성 입력, 실명 자동 익명화, `safe-area` 하단 FAB)
5. **UI/UX·수식 렌더링·유사도 매트릭스·QR PDF·명렬표 입력 개선 (`src/lib/math/latexToHtml.ts`, `src/components/MathText.tsx`, `src/components/SimilarityMatrix.tsx`, `src/components/StepCalibrationGrade.tsx`, `src/lib/pdf/qrSheetGenerator.ts`, `src/lib/curriculum/schoolOptions.ts`, `src/lib/roster/rosterFileParser.ts`)**
   - 학급 정보 & 명렬표: 대상 학교급 선택 시 **학년(초1~6/중1~3/고1~3)·반(1~15반·여러 반 통합)·2022 개정 과목 풀다운 자동 연동**(직접 입력 포함), **반·번호 기반 익명 부호 매핑(`C01_STU_01` / `1반_학생_01`)**, 여러 반 통합 **엑셀/나이스(`.xlsx`, `.xls`, `.csv` UTF-8/EUC-KR, `.txt`) 파일 업로드(반 열·병합 셀·5자리 학번 자동 인식)** 및 전 단계 반별 필터·QR v2(반+번호)·상단 크롭 반+번호 인식·`반/번호/이름` CSV 내보내기 지원
   - QR 답안지 PDF: 성취기준 자동 줄바꿈, 채점 기준표 요약 인쇄 토글, 공용 빈 답안지 출력, 4코너 스캔 정렬 마커
   - Split View 고속 채점: 경량 XSS-safe **LaTeX→네이티브 MathML 수식 렌더링**, 확장 단축키(`J`/`K`, `[`/`]`, `0-9`, `Enter`, `Z`, `?`), 학급 평균/최고·최저/확정률 통계 바
   - 학생부 스튜디오: **학급 내 표현 유사도 히트맵 매트릭스**, 공통 표현 나란히 비교 패널, 1클릭 **어미 자동 보정(`~했습니다.` → `~함.`)**
6. **프로덕션 품질 안정화 (`64dd9fa`, `5188bb1`)**
   - `src/app/icon.svg` 추가하여 브라우저 `/favicon.ico` 404 콘솔 오류 제거
   - `QuickMemoSheet.tsx` · `demoData.ts` · `TeacherStudio.tsx`: Cloud Run(UTC)과 한국 브라우저(KST) 간 시차로 발생하던 React #418 SSR 하이드레이션 텍스트 불일치 해결 (고정 KST 포맷터 + 결정론적 초기 시드 + 초기 상태 지연 초기화)

---

## 3. 검증 현황 (전체 통과 · 오류 0건)

- **로컬 단위 테스트 (`npm test`, Vitest)**: **30 / 30 통과** (8개 스위트: `fullCatalog`, `schoolOptions`, `rosterFileParser`, `standards2022`, `latexToHtml`, `engine`, `rosterVault`, `headerMatch`)
- **정적 타입 검사 & 빌드**: `tsc --noEmit` 오류 0건, `next build` 전체 12개 경로(`/icon.svg`, `/api/curriculum/search` 포함) 빌드 성공
- **라이브 API E2E 테스트**: **22 / 22 통과** (실배포 URL 대상 4,450종 2022 성취기준 검색·자동 확장 + 5개 AI/헬스 라우트, 평균 응답 ~110ms)
- **실브라우저(Chrome) 전체 5단계 E2E 테스트**: **9 / 9 통과**
  - 학교급→학년·반(1~15반+통합)·과목 연동, 여러 반 통합 CSV 업로드(`C01/C02/C03`), `+ 새 수행평가 추가` → `의사소통` 단일교과→초등 전체(134건) 원클릭 확장, `분수의 나눗셈` 적용, 3단계 순서 섞인 샘플 PDF 분할·드래그 마스킹·상단 크롭 반/번호 매칭·정렬, 4~5단계 표본 채점·다중 평가 NEIS 초안·유사도 매트릭스·피드백 생성, 빠른 관찰 메모 실명 익명화 전 과정 통과
  - **`consoleErrors = 0`, `pageErrors = 0`**

---

## 4. 다음 이어서 진행할 작업 후보

1. **실제 Gemini 멀티모달 AI 활성화**
   - 현재 `/api/health` 기준 `geminiConfigured=false` (안전한 로컬 데모/휴리스틱 모드로 동작 중)
   - `npx -y firebase-tools@latest apphosting:secrets:set GEMINI_API_KEY --project all-in-one-studio-5023c`
   - `apphosting.yaml`의 `GEMINI_API_KEY` 시크릿 주석 해제 후 `npx -y firebase-tools@latest deploy --only apphosting --project all-in-one-studio-5023c` 재배포
2. **Firebase Auth(Google 로그인) + Firestore/Storage 실연동**
   - Firebase 콘솔에서 Authentication(Google 로그인), Firestore(`asia-northeast3`), Storage 활성화
   - 웹 앱 `NEXT_PUBLIC_FIREBASE_*` 값을 `apphosting.yaml`에 추가 및 `firestore.rules` / `storage.rules` 배포
3. **추가 현장 기능 확장 (선택)**
   - 실제 교사 손글씨 스캔본 기반 Gemini 2.5 Flash 채점 프롬프트 정밀 튜닝
   - 학교별 NEIS 세특·행특 문구 스타일 프리셋 및 학기말 일괄 내보내기 강화
