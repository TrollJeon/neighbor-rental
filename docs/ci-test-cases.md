# CI 자동화 테스트 설계 (`docs/ci-test-cases.md`)

## 1. CI 테스트 전략 및 격리 원칙

### 현재 구현 기준 핵심 제약

* **스택**: React 19, TypeScript 7, Vite 8, React Router 7 (테스트 러너 미설치 상태)
* **라우트**: `/`, `/items/:itemId`, `/items/new`, `/wishlist`, `/login`, `/signup`
* **데이터 소스**: `public/data/items.json` + Supabase `rental_items` 병합 (`src/data/items.tsx`의 `withDistanceTestData`에 `item-001` 0.35km, `item-002` 2.5km, `item-003` 1.6km만 거리 존재, DB 물품은 거리 없음)
* **대여 기간 계산**: `type="date"` 시작일/종료일 입력, `src/utils/rentalDays.ts`의 `getRentalDays`가 1\~30일 범위 검증
* **저장소 키**: 희망 목록 ID `gakkai_wishlist`, 희망 목록 기간 `gakkai_rental_periods`
* **Supabase 클라이언트**: `src/lib/supabseClient.ts` (실제 소스 철자 그대로 유지. 환경변수 미존재 시 모듈 로드 시점에 예외를 던지므로 **import 전 반드시 Vitest mock 처리**)

### CI 격리 및 실행 원칙

* **권장 도구**: `vitest`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom`
* **완전한 오프라인 실행**: 실제 `.env`, Supabase URL/Key, 외부 네트워크 없이 100% 독립 실행한다. `src/lib/supabseClient.ts`와 `fetch`는 테스트마다 mock 제어한다.
* **상태 격리**: `localStorage`, `useWishlist` 모듈 상태, `crypto.randomUUID`, 날짜(고정 로컬 날짜)는 `beforeEach`/`afterEach`에서 초기화해 테스트 간 간섭을 차단한다.
* **CI 게이트 명령**:
  1. `npm run lint` (Oxlint 오류 0건)
  2. `npx tsc -b` (타입 검사 통과)
  3. `npm test` (`vitest run`, skip/미실행 없이 전체 통과)
  4. `npm run build` (프로덕션 빌드 성공)

---

## 2. 최종 CI 자동화 테스트 명세 (총 22건)

디자인·반응형 레이아웃(375px/1440px), 단순 문구 노출, 중복 UI 테스트는 CI에서 제외하고 **비즈니스 로직·데이터 무결성·예외 복구** 중심의 핵심 22건만 선별·보강했다.

| CI TC ID | 출처 | 테스트 파일 | 유형 | 사전 조건 / Mock | 입력값·동작 | 기대 결과 |
| --- | --- | --- | --- | --- | --- | --- |
| `CI-DATA-001` | `TC-DATA-001`, `003` | `tests/data/items.test.ts` | 단위 | `public/data/items.json` fixture | 전체 레코드 필드·타입·카테고리 코드·상태값 검사 | 필수 필드 계약, 양의 정수 가격, 유효 코드표, ID 고유성을 모두 만족한다. |
| `CI-DATA-002` | `TC-DATA-002` | `tests/data/items.test.ts` | 단위 | `fetch` 중복 ID JSON mock, Supabase mock | 중복 `itemid`가 포함된 데이터로 `loadItems` 호출 | 중복 ID 오류로 `reject`한다. |
| `CI-DATA-003` | **신규 보강** | `tests/data/items.test.ts` | 단위 | 정적 JSON + `rental_items` DB mock (정상/실패 각각) | ① 정상 병합(거리 없는 DB 물품 포함) ② DB 조회 실패 | ① DB 물품과 정적 물품이 중복 ID 없이 정상 병합되고 거리 컬럼 부재로 실패하지 않는다. ② DB 오류 시 정의된 오류/폴백 동작이 일관되게 처리된다. |
| `CI-LIST-001` | `TC-LIST-001~006`, `008` | `tests/components/HomePage.test.tsx` | 컴포넌트 | 다건 fixture 및 빈 배열 fixture | 공백 포함/대소문자 혼합 검색, 불일치 검색, 빈 목록, 카테고리(`TOOL`) 필터, 검색+카테고리 AND, 초기화 | trim·대소문자 무시 부분 일치와 AND 필터가 정확히 동작하고, 빈 결과 안내 및 초기화(검색/카테고리 해제, 거리 5km)가 반영된다. |
| `CI-DIST-001` | 신규 | `tests/components/HomePage.test.tsx` | 컴포넌트 | 거리 있는 fixture(0.35/1.6/2.5km) + 거리 없는 DB 물품 | 거리 필터 `1km`\~`5km` 변경 | 거리 있는 물품은 반경 이내만 표시되고, 거리가 없는 DB 물품은 필터에서 유지되며 거리 텍스트를 꾸며내지 않는다. |
| `CI-DIST-002` | 신규 | `tests/components/HomePage.test.tsx` | 컴포넌트 | 초기 URL 쿼리(`q`, `category`, `distance`) + `replaceState` spy | URL 진입 후 검색/필터 변경 및 초기화 | 초기 쿼리가 상태에 반영되고, 변경 시 `keyword`/`category_id`/`distance`로 URL이 동기화된다. |
| `CI-DETAIL-001` | `TC-DETAIL-001`, `002` | `tests/components/ItemDetailPage.test.tsx` | 컴포넌트 | 정상 fixture, MemoryRouter | `/items/item-001` 및 `/items/item-999` 진입 | 정상 ID는 물품 상세 정보를 렌더링하고, 없는 ID는 `ITEM_NOT_FOUND` 안내와 목록 이동 링크를 표시한다. |
| `CI-DETAIL-002` | `TC-DETAIL-003~007`, `012~014` | `tests/utils/rentalDays.test.ts` | 단위 | 고정 로컬 날짜 | 1일/3일/5일/30일, 종료일 < 시작일, 31일 초과, 빈 날짜 입력 | 1\~30일만 유효 일수를 반환하고 역전·31일 초과·빈 값은 오류/무효 처리한다. |
| `CI-DETAIL-003` | `TC-DETAIL-006`, `007`, `013`, `014` | `tests/components/ItemCoreInformation.test.tsx` | 컴포넌트 | `daily_price=5000`, 고정 날짜 | 3일(15,000원) → 5일(25,000원) → 30일(150,000원) → 무효 구간(역전/31일/빈 값) 변경 | 유효 구간에서만 천 단위 콤마 예상 금액이 갱신되고, 무효 구간 전환 시 오류 표시와 함께 **이전 계산 금액이 즉시 숨겨진다**. |
| `CI-WISH-001` | `TC-DETAIL-008`, `009`, `TC-WISH-007`, `009`, `010` | `tests/hooks/useWishlist.test.ts` | 단위 | 격리된 `localStorage`, 알려진 물품 ID 목록 | 유효 ID 추가, 동일 ID 중복 추가, 미존재 ID(`item-999`) 추가 | 유효 ID는 1회만 저장되고 중복 추가·미존재 ID 추가는 상태와 `gakkai_wishlist`를 변경하지 않는다. |
| `CI-WISH-002` | `TC-WISH-005`, `012`, `013` | `tests/hooks/useWishlist.test.ts` | 단위 | 모듈 상태 초기화, `localStorage` 사전 주입 | ① 정상 JSON ② 손상된 JSON ③ 대소문자 중복 ID 배열 복원 | 정상 복원, 손상 JSON은 `[]` 안전 초기화, 중복 ID는 고유 소문자 ID로 정규화된다. |
| `CI-WISH-003` | `TC-WISH-006` | `tests/hooks/useWishlist.test.ts` | 단위 | `getItem`/`setItem` 예외 발생 mock | 목록 초기화 및 항목 추가 | 예외로 앱이 중단되지 않고 메모리 상태로 동작하며 저장소 제한 플래그/안내가 활성화된다. |
| `CI-WISH-004` | `TC-WISH-001~004`, `011` | `tests/components/WishlistPage.test.tsx` | 컴포넌트 | 저장 항목 3건 fixture, MemoryRouter | 다건 조회, 중간 항목 제거, 모두 제거 후 빈 상태, 상세 링크 확인 | 제거 시 해당 항목만 즉시 사라지고 나머지가 유지되며, 빈 상태 안내와 상세 이동 경로(`/items/:id`)가 정상 동작한다. |
| `CI-AUTH-001` | 신규 | `tests/utils/authErrors.test.ts` | 단위 | 외부 의존성 없음 | 자격 증명 오류, 중복 가입, 이메일 미인증, 약한 비밀번호, 네트워크, 알 수 없는 오류 입력 | 모든 에러가 한국어 메시지로 매핑되며 영어 원문이 노출되지 않는다. |
| `CI-AUTH-002` | 신규 | `tests/components/AuthPage.test.tsx` | 컴포넌트 | Supabase Auth mock (`/signup`) | ① 잘못된 이메일/6자 미만/비밀번호 불일치 ② 정상 가입(`session: null` vs `session` 반환) | ① 한국어 오류 표시 및 `signUp` 미호출 ② `session: null`이면 이메일 인증 안내, 세션 있으면 로그인 전환 후 이동한다. |
| `CI-AUTH-003` | 신규 | `tests/components/AuthPage.test.tsx` | 컴포넌트 | Supabase Auth mock (`/login`) | ① 정상 로그인(로딩 중 버튼 비활성화) ② 실패 응답 ③ 이미 로그인된 상태에서 `/login` 접근 | ① 중복 제출 방지 후 이전 경로/홈 이동 ② 한국어 오류 표시 ③ 로그인 상태면 홈으로 리다이렉트한다. |
| `CI-AUTH-004` | 신규 | `tests/contexts/AuthContext.test.tsx` | 단위/컴포넌트 | `getSession`, `onAuthStateChange`, `signOut` mock | 초기 세션 로드, 로그인/로그아웃 이벤트 전환, 언마운트 | 인증 상태가 즉시 갱신되고, 언마운트 시 `unsubscribe()`가 정확히 호출된다. |
| `CI-REG-001` | 신규 | `tests/components/NewItemPage.test.tsx` | 컴포넌트 | Auth Context mock (로딩/비로그인/로그인) | 각 상태로 `/items/new` 진입 | 비로그인 시 등록 폼을 숨기고 로그인 안내만 표시하며, 로그인 상태에서만 등록 폼을 렌더링한다. |
| `CI-REG-002` | **신규 보강** | `tests/components/NewItemPage.test.tsx` | 컴포넌트 | 로그인 상태, File API mock | ① 빈 필수 필드 ② `daily_price`에 `0`, `-1000`, `12.5` 입력 ③ 비이미지 파일, 5MiB 초과 파일, 5MiB 이하 이미지 | 필수값·가격(양의 정수)·파일 형식/5MiB(`5*1024*1024`) 경계를 정확히 검증하고 무효 시 업로드를 차단한다. |
| `CI-REG-003` | 신규 | `tests/components/NewItemPage.test.tsx` | 컴포넌트 | Storage/DB 성공 mock, 고정 UUID/시각 | 유효한 폼과 이미지 제출 | `rental-images` 업로드 → 공개 URL 획득 → `rental_items`에 필수 필드와 `user_id` insert → 목록 갱신 및 이동한다. |
| `CI-REG-004` | 신규 | `tests/components/NewItemPage.test.tsx` | 컴포넌트 | ① Storage 업로드 실패 mock ② 업로드 성공 + DB insert 실패 + Storage `remove` mock | 유효 폼 제출 | ① 업로드 실패 시 DB insert 미호출 및 한국어 오류 ② DB 실패 시 방금 올린 Storage 파일을 `remove`로 롤백하고 재시도 가능 상태를 유지한다. |
| `CI-BUILD-001` | 신규 | GitHub Actions workflow | 빌드 게이트 | `npm ci` (secrets/.env 없음) | `npm run lint`, `npx tsc -b`, `npm test`, `npm run build` | 모든 단계가 exit code `0`으로 통과한다. |

---

## 3. 생성 예정 테스트 파일 맵 (총 9개 파일)

| 테스트 파일 경로 | 포함할 CI TC |
| --- | --- |
| `tests/data/items.test.ts` | `CI-DATA-001`, `CI-DATA-002`, `CI-DATA-003` |
| `tests/utils/rentalDays.test.ts` | `CI-DETAIL-002` |
| `tests/utils/authErrors.test.ts` | `CI-AUTH-001` |
| `tests/hooks/useWishlist.test.ts` | `CI-WISH-001`, `CI-WISH-002`, `CI-WISH-003` |
| `tests/contexts/AuthContext.test.tsx` | `CI-AUTH-004` |
| `tests/components/HomePage.test.tsx` | `CI-LIST-001`, `CI-DIST-001`, `CI-DIST-002` |
| `tests/components/ItemDetailPage.test.tsx` | `CI-DETAIL-001`, `CI-DETAIL-003` (또는 `ItemCoreInformation` 통합) |
| `tests/components/WishlistPage.test.tsx` | `CI-WISH-004` |
| `tests/components/AuthPage.test.tsx` | `CI-AUTH-002`, `CI-AUTH-003` |
| `tests/components/NewItemPage.test.tsx` | `CI-REG-001`, `CI-REG-002`, `CI-REG-003`, `CI-REG-004` |

*(참고: `ItemCoreInformation`을 `ItemDetailPage.test.tsx` 안에서 함께 검증하면 총 10개 파일, `ItemDetailPage`에 통합하면 9\~10개 파일로 깔끔하게 유지됩니다.)*