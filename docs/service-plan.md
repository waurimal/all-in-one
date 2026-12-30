# 교사용 서·논술형 수행평가 채점 & 학생부 초안 작성 서비스 기획·설계서 (v2)

> [!NOTE]
> 본 문서는 **초·중·고 범용 수행평가·학생부 지원**, **Next.js (TypeScript) + Firebase 올인원**, **브라우저 로컬 PDF 분할·마스킹**, **Zero-Knowledge 개인정보 보호(가명 부호화 + 로컬 암호화)**, **Phase 1 QR 전용 답안지 및 일반 답안지 양방향 지원**이 확정 반영된 설계서입니다.

---

## 1. 서비스 비전 및 핵심 설계 원칙

교사의 서·논술형 수행평가 업무(**루브릭 작성 → 손글씨 채점 → 개별 피드백 → 학생부 초안**)를 단일 워크플로우로 통합하되, AI는 초벌 작업 자동화를 맡고 **최종 판정과 기록 확정은 교사가 빠르게 통제(Human-in-the-Loop)**합니다.

### 4대 핵심 원칙
1. **교사 기준 캘리브레이션 (Calibration First)**: 반 전체를 바로 채점하지 않고 대표 답안 3~5장을 교사가 먼저 검수·보정해 기준을 고정한 뒤, 나머지 답안을 일관된 잣대로 채점합니다.
2. **근거 기반 투명성 (Evidence-Grounded)**: 모든 점수·피드백·학생부 문장은 학생 손글씨 답안의 실제 내용과 루브릭 항목을 근거로 제시합니다.
3. **브라우저 로컬 우선 처리 (Local-First PDF Pipeline)**: 무거운 일괄 스캔 PDF 분할·회전·QR 인식·이름란 마스킹을 교사 PC 브라우저에서 즉시 처리해 서버 비용을 줄이고 학교 PC 무설치 환경을 보장합니다.
4. **Zero-Knowledge 개인정보 보호 (Privacy by Design)**: 클라우드(Firestore · Storage · Gemini) 전체에 학생 실명을 평문으로 보내지 않습니다. 전 구간 가명 부호화 + 명렬표 클라이언트 측 암호화(Web Crypto AES-256-GCM)를 적용합니다.

---

## 2. 초·중·고 학교급별 지원 범위

| 구분 | 초등학교 | 중학교 | 고등학교 |
| :--- | :--- | :--- | :--- |
| **주요 평가 형태** | 과정중심평가, 단답/서술형, 활동지·관찰기록 | 성취평가제(A~E) 서·논술형, 탐구보고서 | 교과별 서·논술형, 심화 탐구, 주제발표 활동지 |
| **루브릭 유형** | 상 / 중 / 하 (또는 4단계 성취수준) | 항목별 배점 + 부분점수 + 성취수준 매핑 | 세부 채점 요소별 배점 + 부분점수/감점 기준 |
| **학생부 연계 영역** | 교과학습발달상황(서술형), 창체, 행동특성 및 종합의견 | 과목별 세부능력 및 특기사항(세특), 창체, 행특 | 과목별 세특(입시 연계 핵심), 창체, 행특 |
| **피드백 톤앤매너** | 초등 눈높이의 쉽고 따뜻한 격려 중심 | 강점 + 구체적 보완 방법 코칭 | 논리 전개·근거 타당성·심화 학습 방향 중심 |
| **NEIS 작성 규칙** | 교과별 서술, 명사형 어미(`~함.`, `~음.`) | 항목별 바이트 제한(예: 세특 1,500 byte), 금지어 필터 | 1,500 byte 정밀 제어, 금지어·학생 간 유사도 엄격 검증 |

---

## 3. End-to-End 워크플로우

```mermaid
flowchart LR
    S1["1. 평가·루브릭 설계\n(성취기준·채점기준\n전용 QR 답안지 PDF 로컬 생성)"]
    S2["2. 로컬 PDF 분할·마스킹\n(QR 자동 분할 또는 고정 페이지 분할\n이름란 Canvas 로컬 마스킹)"]
    S3["3. AI 채점 & 교사 검수\n(3~5장 표본 캘리브레이션\n일괄 비동기 채점·신뢰도 큐)"]
    S4["4. 맞춤형 피드백\n(개별 피드백 생성\n인쇄용 피드백 카드 PDF)"]
    S5["5. 학생부 초안 & NEIS 검증\n(다중 평가 종합·바이트/금지어 체크\n로컬 실명 복원 후 내보내기)"]

    S1 --> S2 --> S3 --> S4 --> S5
```

### 1단계: 평가 설계, 루브릭 작성 & 전용 답안지 로컬 생성
- **평가 정보 입력**: 학교급, 학년/반, 과목, 성취기준(2022 개정 교육과정 검색/직접 입력), 평가 문항, 평가 척도(상·중·하 / 배점형).
- **AI 루브릭 빌더**: 문항과 성취기준을 분석해 평가 요소별 기준, 모범답안, 부분점수 인정 범위, 감점 사례 초안을 생성하고 교사가 테이블 UI에서 수정·확정.
- **전용 QR 답안지 PDF 생성 (Phase 1 포함)**:
  - 브라우저에서 `pdf-lib`(+ 한글 폰트 서브셋)으로 **학생 번호/평가 ID/페이지 번호 QR 코드 + 고정 위치 이름 기입란(마스킹 존)**이 인쇄된 답안지 PDF를 즉시 생성.
  - 반 전체 명렬표 기준으로 학생별 QR이 미리 찍힌 개별 묶음 PDF 또는 공용 QR 답안지 선택 출력 지원.

### 2단계: 브라우저 로컬 PDF 분할 & PII 마스킹 (Phase 1 양방향 지원)
교사가 복합기에서 스캔한 반 전체 PDF(예: 30명 × 1~2쪽 = 30~60쪽)를 브라우저에 드래그하면 **서버 업로드 없이 로컬에서 즉시 처리**합니다.

- **스트리밍 렌더링 (저사양 교무실 PC 보호)**: `pdfjs-dist`로 한 번에 1~2페이지씩만 렌더링 → 경량 WebP/JPEG(장당 ~150~300KB) 변환 → Canvas 메모리 즉시 해제, 중간 상태는 브라우저 `IndexedDB`에 임시 저장.
- **지원 분할 모드 2가지 (모두 Phase 1 포함)**:
  1. **전용 QR 답안지 모드**: 브라우저 `jsQR` / `BarcodeDetector`로 페이지 상단 QR을 로컬 판독 → 학생 번호·페이지 순서 자동 분할 및 99%+ 즉시 매칭.
  2. **일반 자체 답안지 모드**: 교사가 기존 HWP/워드로 만든 답안지 대응.
     - **고정 페이지 수 분할(학생당 1쪽/2쪽/N쪽)** + 학번순 자동 매핑.
     - *(선택 옵션)* 번호순이 섞였을 경우 상단 이름/학번 영역만 작게 크롭(장당 ~15KB)해 Gemini Flash로 학번 추출 보조.
- **분할 검수 & 로컬 마스킹**:
  - 썸네일 그리드에서 90° 회전, 빈 페이지 삭제, 페이지 병합/분리, 학생 재매칭을 드래그·클릭으로 검수.
  - **로컬 마스킹**: 전용 양식의 고정 이름 영역(또는 일반 양식에서 교사가 한 번 드래그 지정한 상단 영역)을 브라우저 `Canvas`에서 검정 박스로 덮은 뒤 경량 이미지만 Firebase Storage에 업로드.

### 3단계: 표본 캘리브레이션 & AI 멀티모달 일괄 채점
- **표본 캘리브레이션 (Few-Shot Calibration)**:
  - 일괄 채점 전 대표 답안 3~5장을 먼저 채점해 제시.
  - 교사가 점수·부분점수 기준을 수정·확정하면, 이를 **확정 기준 예시**로 고정해 나머지 답안 전체에 교사의 채점 엄격도를 일관 적용.
- **비동기 병렬 채점 & 실시간 진행률**:
  - Cloud Functions v2 Task Queue(`onTaskDispatched`)가 동시성·Rate Limit을 제어하며 학생별 익명 이미지를 Gemini 멀티모달 모델로 채점.
  - 채점이 끝날 때마다 Firestore 문서가 갱신되고, 교사 화면은 `onSnapshot`으로 실시간 진행률(예: `18 / 30명 완료`) 표시.
- **근거 기반 채점 & 교사 고속 검수 UI (Split View)**:
  - 출력: 손글씨 전사 텍스트(수식은 LaTeX), 루브릭 항목별 점수, 답안 내 근거 문구, **검토 필요 플래그(악필·판독 모호·경계선 점수)**.
  - Split View(좌: 손글씨 원본/전사 토글, 우: 항목별 점수·근거)에서 **"검토 필요" 답안 우선 필터링** 및 키보드 단축키(`J/K`, 숫자키, `Enter`)로 고속 확정.

### 4단계: 학생별 맞춤형 피드백 생성
- 확정된 채점 결과·근거를 바탕으로 **강점 / 보완할 점 / 학습 팁**을 학교급별 톤(초등 친절형, 중등 코칭형, 고등 심화형)에 맞춰 일괄 생성.
- 인쇄용 개별 피드백 카드 PDF(로컬에서 실명 복원 후 생성) 및 복사/Excel 내보내기 지원.

### 5단계: 학생부(세특·교과발달 등) 초안 작성 & NEIS 검증
- **다중 평가 종합**: 한 학기의 여러 수행평가 결과 + 교사 수시 관찰 메모를 묶어 학생별 성장 중심 초안 작성.
- **NEIS 자동 검증 엔진 (TypeScript 결정론적 규칙 + LLM)**:
  - **정밀 바이트 계산기**: NEIS 기준(한글 3 byte, 영문·숫자·공백·기호 1 byte) 실시간 표시 및 목표 범위(예: 1,200~1,480 byte) 자동 분량 조절.
  - **기재 금지사항 탐지**: 대학명, 기관·상호명, 사교육 유발 요소, 교외 수상, 공인어학시험, 부모 직업, 부정적 단정 표현 자동 하이라이트 및 순화 제안.
  - **학생 간 유사도 검사**: 같은 반 학생 초안 간 중복 문장·유사도 경고 및 차별화 재생성.
  - **문체 유지**: 명사형 종결어미(`~함.`, `~음.`, `~보임.`) 강제.
- **내보내기**: 교사 브라우저에서 로컬 복호화된 학생 실명과 결합해 원클릭 복사 및 NEIS 참고용 Excel/CSV 다운로드.

---

## 4. Zero-Knowledge 개인정보 보호 설계 (부호화 + 로컬 암호화)

> [!IMPORTANT]
> 클라우드 DB(Firestore), 파일 저장소(Storage), AI API(Gemini) 어디에도 **학생 실명이 평문으로 저장되거나 전송되지 않도록** 설계합니다.

```mermaid
sequenceDiagram
    actor Teacher as 교사 브라우저 (로컬)
    participant Crypto as Web Crypto (AES-256-GCM)
    participant FS as Firebase (Firestore / Storage)
    participant AI as Gemini Multimodal API

    Note over Teacher,Crypto: 1. 학급 명렬표 등록 및 로컬 암호화
    Teacher->>Crypto: 명렬표 입력 (1번 김민준 -> STU_01)
    Crypto->>Crypto: 교사 보안 PIN -> PBKDF2 키 파생 -> AES-256-GCM 암호화
    Crypto->>FS: 암호문(encryptedRoster)만 저장 (또는 완전 로컬 모드 시 미저장)

    Note over Teacher,FS: 2. 로컬 PDF 분할 & PII 마스킹
    Teacher->>Teacher: PDF.js 렌더링 + QR/페이지 분할 + 이름란 Canvas 마스킹
    Teacher->>FS: 마스킹된 경량 이미지 + 익명 부호(STU_01) 업로드

    Note over FS,AI: 3. 비식별 채점 & 학생부 초안 생성
    FS->>AI: 마스킹 이미지 + 루브릭 + 익명 토큰(학생_01)
    AI-->>FS: 채점 결과 · 피드백 · 세특 초안 (익명 토큰 기준)

    Note over Teacher,Crypto: 4. 로컬 복호화 및 최종 출력
    FS-->>Teacher: 실시간 채점/세특 결과 수신 (STU_01)
    Teacher->>Crypto: 메모리 내 복호화된 명렬표로 STU_01 -> 1번 김민준 매핑
    Teacher->>Teacher: 화면 표시 · 피드백 PDF · NEIS 엑셀 로컬 생성
```

### 2가지 개인정보 보호 모드 (교사 선택 가능)
1. **클라우드 동기화 E2EE 모드 (기본·권장)**:
   - 명렬표(`slotNumber ↔ 이름`)만 브라우저에서 교사 보안 PIN으로 `AES-256-GCM` 암호화하여 Firestore에 저장.
   - 교무실 PC와 집 PC 어디서 로그인해도 보안 PIN 입력 시 이름 자동 복원.
   - **키 분실 안전장치**: 채점 결과·피드백·세특 초안은 익명 번호(`slotNumber: 1..30`)로 저장되므로, **설령 PIN을 잊어버려도 채점·세특 데이터는 100% 유지**되며 명렬표 엑셀만 다시 붙여넣으면 즉시 복구됩니다.
2. **완전 로컬 모드 (Zero-PII Cloud Mode)**:
   - 명렬표 암호문조차 클라우드에 올리지 않고 교사 브라우저 `IndexedDB`에만 보관.
   - 서버에는 오직 번호(`1~30번`)와 익명 평가 데이터만 존재.

### 추가 안전장치
- 답안지 상단에 *"서술 본문에 학생 이름을 직접 적지 마세요"* 안내 문구 기본 삽입.
- AI 학습 미사용이 약관상 보장되는 Gemini API 유료 티어(및 Vertex AI 서울 리전 `asia-northeast3` 전환 가능 구조) 사용.
- Cloud Storage 객체 수명주기(Lifecycle)로 마스킹된 스캔 이미지도 설정 기간(기본 90일/학기말) 경과 시 자동 영구 삭제 + 교사 수동 즉시 파기 버튼 제공.

---

## 5. 기술 아키텍처 (Next.js + Firebase 올인원)

```mermaid
flowchart TD
    subgraph Client["교사 브라우저 (Next.js Client)"]
        UI["UI Layer\n(Tailwind CSS + shadcn/ui)"]
        LocalPDF["로컬 PDF 엔진\n(pdfjs-dist · jsQR · pdf-lib · Canvas 마스킹)"]
        LocalCrypto["로컬 보안 계층\n(Web Crypto AES-256-GCM · IndexedDB)"]
    end

    subgraph Firebase["Firebase & Google Cloud (서울 리전 asia-northeast3)"]
        AppHosting["Firebase App Hosting\n(Next.js App Router SSR / API Routes)"]
        Auth["Firebase Auth\n(Google Workspace · 이메일)"]
        Firestore["Cloud Firestore\n(실시간 onSnapshot · 평가/채점/세특)"]
        Storage["Cloud Storage for Firebase\n(마스킹된 경량 이미지 · TTL 자동 삭제)"]
        Functions["Cloud Functions v2 + Task Queue\n(onTaskDispatched 병렬 채점 · Rate Limit · 재시도)"]
    end

    subgraph AI["Gemini Multimodal (@google/genai)"]
        Flash["Gemini Flash\n(루브릭 초안 · 헤더 보조 인식 · 경량 변환)"]
        Pro["Gemini Pro\n(캘리브레이션 멀티모달 채점 · 수식/악필 · 세특 종합)"]
    end

    UI --> LocalPDF
    UI --> LocalCrypto
    UI --> AppHosting
    UI --> Auth
    UI <--> Firestore
    LocalPDF --> Storage
    AppHosting --> Functions
    Functions --> Storage
    Functions --> Flash
    Functions --> Pro
    Functions --> Firestore
```

### 기술 스택 확정표

| 계층 | 선택 기술 | 역할 및 선정 이유 |
| :--- | :--- | :--- |
| **웹 프레임워크** | Next.js (App Router, TypeScript) | 풀스택 통합 개발, Firebase App Hosting 공식 지원 |
| **UI / 상태관리** | Tailwind CSS, shadcn/ui, Zustand, Lucide | Split View 고속 채점 UI, 키보드 단축키 및 고밀도 테이블 구현 |
| **로컬 PDF/QR** | `pdfjs-dist`, `jsQR`(+`BarcodeDetector`), `pdf-lib` | 브라우저 내 PDF 분할·QR 판독·Canvas 마스킹·전용 답안지 PDF 생성 |
| **로컬 암호화** | Web Crypto API (`PBKDF2` + `AES-256-GCM`), `idb` | 외부 암호화 라이브러리 없이 브라우저 표준 API로 명렬표 E2EE 및 로컬 캐시 |
| **호스팅/인증** | Firebase App Hosting + Firebase Auth | Next.js SSR 자동 배포 + 학교 Google 계정 로그인 간편 지원 |
| **데이터베이스** | Cloud Firestore (Seoul `asia-northeast3`) | `onSnapshot`으로 반 전체 채점 진행률 실시간 반영, 학급별 스코프 격리 |
| **스토리지** | Cloud Storage for Firebase (Seoul) | 마스킹된 학생별 경량 이미지 저장 + Security Rules + 수명주기 자동 파기 |
| **비동기 작업** | Cloud Functions v2 + Cloud Tasks (`onTaskDispatched`) | 30명 병렬 Gemini 채점 팬아웃(fan-out), 동시성·속도 제한, 실패 자동 재시도 |
| **AI 모델** | `@google/genai` (Gemini Flash / Pro) | 네이티브 멀티모달(손글씨+수식+도표) + Zod/JSON Schema Structured Outputs |

---

## 6. Cloud Firestore 데이터 모델 설계

Firestore는 교사 단위로 완벽히 격리된 경로(`teachers/{teacherId}/...`)를 사용하며, **학생 실명 없이 `studentSlotId`(익명 토큰)와 `slotNumber`(번호)**만 저장합니다.

```text
teachers/{teacherId}
├── profile: { email, schoolLevel, defaultTone, privacyMode ("e2ee" | "local_only"), retentionDays }
│
└── classrooms/{classroomId}
    ├── meta: { year, semester, schoolLevel, grade, className, subject, studentCount }
    ├── rosterVault: { mode, salt, iv, encryptedRosterCiphertext }  // E2EE 모드 시에만 저장 (평문 이름 없음)
    │
    ├── studentSlots/{studentSlotId}                              // 예: slot_01 ~ slot_30 (실명 없음)
    │   ├── { slotNumber: 1, anonymousLabel: "학생_01", active: true }
    │   ├── memos/{memoId}                                        // 수시 교사 관찰 메모 (비식별 텍스트)
    │   └── recordDrafts/{draftId}                                // 학생부(세특/교과발달/행특) 초안
    │       └── { category, sourceAssessmentIds[], draftContent, byteCount, neisWarnings[], similarityScore, status }
    │
    └── assessments/{assessmentId}
        ├── meta: { title, achievementStandardCode, achievementStandardText, promptQuestion, scaleType, splitMode, status }
        ├── rubric: { totalMaxScore, criteria: [{ id, title, maxScore, levels[], keywords[] }] }
        ├── gradingJob: { status, totalCount, completedCount, reviewNeededCount, calibrationSampleIds[] }
        │
        └── submissions/{submissionId}                            // studentSlotId(익명)별 답안 1건
            ├── { studentSlotId, slotNumber, isCalibrationSample, splitVerified }
            ├── pages: [{ pageIndex, storagePath, width, height, maskedBox }]
            ├── grading: { transcribedText, legibility, criterionScores[], totalScore, needsReview, reviewReason, teacherConfirmed }
            └── feedback: { strength, improvement, tip, fullText, tone, teacherConfirmed }
```

### 주요 조회 패턴 & 보안 규칙 설계
- **한 학생의 여러 수행평가 모아보기 (학생부 초안 작성용)**:
  - `collectionGroup("submissions")`에 `(teacherId, classroomId, studentSlotId, grading.teacherConfirmed)` 복합 인덱스를 두어, 학기 중 확정된 특정 학생의 모든 수행평가 채점 근거·피드백을 단일 쿼리로 조회합니다.
- **실시간 채점 진행률 UI**:
  - 클라이언트가 `assessments/{assessmentId}`의 `gradingJob`과 `submissions` 컬렉션에 `onSnapshot` 구독 → 작업 완료 시 즉시 화면 업데이트.
- **Firestore & Storage Security Rules**:
  - 모든 경로는 `request.auth != null && request.auth.uid == teacherId`를 강제하고, `submissions`의 `teacherId` 소유권 검증 및 Storage 경로 `teachers/{teacherId}/...` 격리를 적용합니다. *(실제 `firestore.rules` 작성 시 전용 보안 규칙 작성 프로세스를 따름)*

---

## 7. AI 채점 스키마 & NEIS 검증 엔진

### 7.1 Structured Outputs (Zod Schema 기반)
Gemini API 호출 시 엄격한 JSON 스키마를 강제합니다.
- `transcribedText`: 손글씨 전사 원문 (수식은 `$ ... $` LaTeX 표기)
- `legibility`: `"high" | "medium" | "low"`
- `criterionScores[]`: `{ criterionId, score, evidenceQuote, reasoning }`
- `needsTeacherReview`: boolean (악필, 경계선 답안, 부분점수 애매함 감지)
- `reviewReason`: 교사가 어디를 중점적으로 보면 되는지 1줄 요약

### 7.2 NEIS 검증 하이브리드 엔진 (`src/lib/neis/`)
LLM에 의존하지 않고 **결정론적 TypeScript 엔진**으로 100% 정확도를 보장합니다.
- `calculateNeisBytes(text)`: 한글 3 byte / 영문·숫자·공백·문장부호 1 byte / 줄바꿈 규칙 정확 계산
- `detectProhibitedExpressions(text)`: 교육부 기재요령 기반 금지 패턴(대학명, 교외상, 공인어학시험, 기관·상호명, 사교육 유발 문구, 부정적 단정) 검출 및 위치 반환
- `checkClassSimilarity(drafts[])`: 학급 전체 초안 간 N-gram 기반 중복 문장·유사도 매트릭스 산출

---

## 8. 화면 구조 (Information Architecture)

| 경로 | 화면명 | 핵심 기능 |
| :--- | :--- | :--- |
| `/` | 대시보드 | 학기·학급별 평가 현황 카드, 진행 중 채점/학생부 작업 바로가기 |
| `/classrooms/[id]` | 학급 & 명렬표 관리 | 엑셀 붙여넣기 명렬표 등록, 보안 PIN 설정(E2EE/로컬 모드 전환), 수시 관찰 메모 |
| `/assessments/[id]/rubric` | 1. 루브릭 빌더 & 답안지 출력 | 성취기준 입력, AI 루브릭 초안 생성·편집, **전용 QR 답안지 PDF 로컬 생성** |
| `/assessments/[id]/scan` | 2. 로컬 PDF 분할 & 마스킹 | 일괄 PDF 드래그 → **QR 자동 분할 / 고정 페이지 분할** → 썸네일 회전·병합 → 이름란 마스킹 업로드 |
| `/assessments/[id]/grade` | 3. 캘리브레이션 & 고속 채점 | 3~5장 표본 보정 → 일괄 채점 실시간 진행률 → **Split View 고속 검수**(단축키, 검토 필요 필터) |
| `/assessments/[id]/feedback` | 4. 피드백 센터 | 학교급별 피드백 일괄 생성·편집, 로컬 실명 결합 피드백 카드 PDF 출력 |
| `/classrooms/[id]/records` | 5. 학생부 스튜디오 | 다중 수행평가+메모 선택 → 세특/교과발달 초안 생성 → **NEIS 바이트·금지어·유사도 체크** → 실명 복원 복사/엑셀 |
| `/settings` | 보안 & 데이터 관리 | 보관기간(TTL) 설정, 원본 이미지 즉시 파기, 교사 문체 프리셋 관리 |

---

## 9. 단계별 구축 로드맵

### Phase 1: MVP (핵심 End-to-End 워크플로우 완성)
- [ ] **프로젝트 & Firebase 기반 구축**: Next.js (App Router, TS) + Tailwind/shadcn + Firebase Auth/Firestore/Storage/Functions v2(Task Queue) + 에뮬레이터 로컬 개발 환경
- [ ] **학급 & Zero-Knowledge 명렬표**: 엑셀 붙여넣기 명렬표 등록 + `Web Crypto (AES-256-GCM)` 로컬 암호화 / 완전 로컬 모드 구현
- [ ] **루브릭 빌더 & 전용 QR 답안지 생성**: Gemini Flash 기반 루브릭 초안 생성·편집 + `pdf-lib` 브라우저 로컬 QR 답안지 PDF 출력
- [ ] **로컬 PDF 양방향 분할 & 마스킹**: `pdfjs-dist` 스트리밍 렌더링 + **① QR 자동 분할 ② 일반 답안지 고정 페이지 수 분할** + 썸네일 검수 + `Canvas` 이름란 마스킹 업로드
- [ ] **표본 캘리브레이션 & 비동기 일괄 채점**: 3~5장 표본 보정 → Cloud Functions v2 Task Queue 병렬 Gemini Pro 채점 → Firestore 실시간 진행률 → Split View 고속 검수 UI
- [ ] **피드백 & 학생부 초안 + NEIS 검증**: 개별 피드백 생성(PDF/텍스트) + 다중 평가 기반 학생부 초안 + 결정론적 **NEIS 바이트 계산기·금지어 검출** + 로컬 실명 복원 복사/Excel 내보내기

### Phase 2: 현장 정확도·편의성 고도화
- [ ] 2022 개정 교육과정 초·중·고 성취기준 DB 내장 및 자동 검색
- [ ] 일반 답안지 상단 이름란 크롭 → Gemini Flash 학번 보조 인식
- [ ] 반 전체 학생부 초안 간 유사도(복붙 위험) 매트릭스 및 차별화 재생성
- [ ] 모바일 친화적 교사 수시 관찰 메모 입력 UI

### Phase 3: 협업 및 기관(학교/교육청) 확장
- [ ] 동학년·동교과 교사 간 루브릭/평가 문항 템플릿 공유
- [ ] 학급 성취수준 분석 리포트(문항별 오답 패턴·성취기준 도달률 시각화)
- [ ] Vertex AI 서울 리전(`asia-northeast3`) 엔터프라이즈 배포 및 학교 단위 관리자 콘솔
