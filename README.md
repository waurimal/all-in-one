# All-in-One | 교사용 서·논술형 수행평가 채점 · 학생부 초안 스튜디오

초·중·고 교사의 서·논술형 수행평가 업무(**루브릭 설계 → 전용 QR 답안지 출력 → 브라우저 로컬 PDF 분할·개인정보 마스킹 → 표본 캘리브레이션 멀티모달 채점 → 맞춤형 피드백 → NEIS 학생부 초안 작성**)를 한 번에 연결하는 Next.js + Firebase + Gemini 올인원 웹 애플리케이션입니다.

상세 기획·설계서는 [docs/service-plan.md](./docs/service-plan.md)를 참고하세요.

## 핵심 특징

- **브라우저 로컬 PDF 파이프라인 (`pdfjs-dist` · `jsQR` · `pdf-lib`)**:
  - 반 전체 일괄 스캔 PDF를 서버로 업로드하지 않고 교사 브라우저에서 1쪽씩 스트리밍 렌더링.
  - **전용 QR 답안지 자동 분할** 및 **일반 자체 답안지 고정 페이지 수 분할** 양방향 지원.
  - 상단 학번·이름 기입란을 업로드 전 브라우저 `Canvas`에서 로컬 마스킹.
- **Zero-Knowledge 개인정보 보호 (`Web Crypto AES-256-GCM`)**:
  - 클라우드(Firestore · Storage · Gemini)에는 학생 실명을 평문으로 전송하지 않고 익명 부호(`STU_01~`)만 사용.
  - 명렬표(`번호 ↔ 이름`)는 교사 보안 PIN으로 로컬 암호화해 동기화하거나, **완전 로컬 모드(IndexedDB 전용)** 선택 가능.
- **표본 캘리브레이션 & Split View 고속 채점**:
  - 3~5장 표본 답안을 교사가 먼저 보정·확정해 Few-Shot 기준을 고정한 뒤 나머지 반 전체 일괄 채점.
  - 검토 필요(악필·경계선 점수) 우선 필터, `J/K` 단축키 지원.
- **결정론적 NEIS 검증 엔진 (`src/lib/neis/engine.ts`)**:
  - 정확한 NEIS UTF-8 바이트 계산(한글 3 byte, 영문·공백 1 byte, 줄바꿈 2 byte).
  - 교육부 기재 금지사항(대학명, 공인어학시험, 교외 수상, 사교육, 부모 정보, 어미 문체) 실시간 탐지.
  - 학급 내 학생부 초안 간 표현 유사도(복붙 위험) 자동 경고 및 차별화 재생성.

## GitHub에서 바로 실행하기

### 1) GitHub Codespaces (브라우저에서 즉시 개발·테스트)
1. 본 저장소를 GitHub에 푸시합니다.
2. 저장소 상단 **`<> Code` → `Codespaces` → `Create codespace on main`**을 클릭합니다.
3. `.devcontainer/devcontainer.json` 설정에 따라 `npm ci`와 `pdf.worker.min.mjs` 세팅이 자동으로 완료됩니다.
4. 터미널에서 `npm run dev`를 실행하면 3000번 포트 미리보기 URL이 자동으로 열립니다.

### 2) Firebase App Hosting 자동 배포 (실제 HTTPS 서비스 URL)
1. Firebase 콘솔에서 프로젝트를 만들고 **Blaze 요금제**를 활성화합니다.
2. **App Hosting → 시작하기**에서 이 GitHub 저장소(`main` 브랜치)를 연결합니다.
3. `GEMINI_API_KEY`를 App Hosting Secret으로 등록하면 `git push`할 때마다 자동 빌드·배포됩니다.

## 로컬에서 시작하기

```bash
# 1. 의존성 설치
npm install

# 2. 환경변수 설정 (선택: 비워 두어도 로컬 데모 모드로 전체 5단계 체험 가능)
copy .env.example .env.local

# 3. 개발 서버 실행
npm run dev
```

브라우저에서 `http://localhost:3000`을 열면 바로 전체 5단계 워크플로우를 체험할 수 있습니다.
(`3단계: 로컬 PDF 분할·마스킹`에서 **QR 샘플 스캔 PDF 실행** 버튼을 누르면 스캐너 없이도 실제 PDF 분할·QR 판독·마스킹·채점·NEIS 초안까지 한 번에 테스트할 수 있습니다.)

## 테스트 & 검증

```bash
npm test          # Vitest 단위 테스트 (Web Crypto E2EE, NEIS 바이트·금지어·유사도 엔진)
npm run typecheck # TypeScript 정적 타입 검사
npm run build     # Next.js 프로덕션 빌드 검증
```
