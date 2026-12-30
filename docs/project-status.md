# All-in-One 프로젝트 현황 및 작업 기록

- **최종 저장 일시**: 2026-12-31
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
   - 스캐너 없이 즉시 체험할 수 있는 샘플 일괄 스캔 PDF 생성 기능
5. **표본 캘리브레이션 & Split View 고속 채점 (`src/components/StepCalibrationGrade.tsx`, `src/app/api/ai/grade/route.ts`)**
   - 대표 답안 3~5장 표본 채점·교사 보정 후 확정 기준(Few-Shot)으로 나머지 반 전체 일괄 채점
   - 검토 필요(악필·경계선 점수) 우선 필터링, 확대/전사 편집, `J/K` 단축키 지원
6. **맞춤형 피드백 & NEIS 학생부 검증 (`src/lib/neis/engine.ts`, `src/components/StepFeedbackRecords.tsx`)**
   - 학교급별 톤(초등/중등/고등) 개별 피드백 일괄 생성
   - 결정론적 NEIS UTF-8 바이트 계산(한글 3B / 영문·공백 1B / 줄바꿈 2B), 기재 금지어·문체 탐지, 학급 내 유사도 경고 및 차별화 재생성
   - 로컬 복호화 실명 결합 NEIS 복사 및 Excel(UTF-8 BOM CSV) 다운로드
7. **Firebase 보안 규칙 & 배포 인프라**
   - `firestore.rules` (교사별 완전 격리, Zero-PII 강제, 불변 소유권 키 검증)
   - `storage.rules` (교사별 마스킹 이미지만 허용, 5MB 이하 이미지 제한)
   - `firebase.json`, `apphosting.yaml`, `firestore.indexes.json`, `.firebaserc`, `.devcontainer/devcontainer.json`

---

## 2. 검증 현황

- `npm test` (Vitest): **7/7 통과** (`rosterVault.test.ts`, `engine.test.ts`)
- `npm run typecheck` (`tsc --noEmit`): **오류 0건**
- `npm run build` (`next build`): **성공**
- 라이브 배포 상태 확인: `GET /api/health` → **HTTP 200 OK** (현재 데모 모드 활성)

---

## 3. 다음 이어서 진행할 작업 후보

1. **실제 Gemini 멀티모달 AI 활성화**
   - `npx -y firebase-tools@latest apphosting:secrets:set GEMINI_API_KEY --project all-in-one-studio-5023c`
   - `apphosting.yaml`의 `GEMINI_API_KEY` 시크릿 주석 해제 후 재배포
2. **Firebase Auth(Google 로그인) + Firestore/Storage 실연동**
   - Firebase 콘솔에서 Authentication(Google 로그인), Firestore(`asia-northeast3`), Storage 활성화
   - 웹 앱 `NEXT_PUBLIC_FIREBASE_*` 값을 `apphosting.yaml`에 추가 및 `firestore.rules` / `storage.rules` 배포
3. **현장 테스트 피드백 반영 및 Phase 2 기능 확장**
   - 2022 개정 교육과정 성취기준 검색 DB 내장
   - 일반 답안지 상단 이름칸 크롭 인식(Gemini Flash) 및 Cloud Functions v2 비동기 일괄 채점 큐 적용
