# CI 자동화 테스트 설계

## 1. CI 테스트 전략 요약

### 현재 프로젝트 구현 스냅샷

- 프로젝트는 React 19, TypeScript 7, Vite 8, React Router 7이다. `package.json`에는 `lint`, `build` 스크립트만 있으며 Vitest, Testing Library, jsdom 등의 테스트 패키지는 아직 설치되어 있지 않다. `tests/` 디렉터리도 비어 있다.
- `src/App.tsx`가 `/`, `/items/:itemId`, `/items/new`, `/wishlist`, `/login`, `/signup`을 라우팅하고, 물품 데이터를 로딩/성공/오류 상태로 관리한다. 인증과 희망 목록은 공통 헤더 및 페이지와 연동된다.
- 홈 검색은 물품명·설명 부분 일치, 카테고리 AND 필터, 거리 필터를 제공한다. `keyword`/`q`, `category_id`/`category`, `distance`를 초기 URL에서 읽고 상태 변경 때 URL을 `replaceState`로 갱신한다. 초기 거리는 1km이며 초기화는 거리 5km로 설정한다.
- 거리 더미값은 `src/data/items.tsx`의 `withDistanceTestData`에만 존재한다: `item-001` 0.35km, `item-002` 2.5km, `item-003` 1.6km. 그 외 물품은 거리값이 없으며 현재 필터 구현은 거리값이 없는 물품도 결과에 유지한다.
- 물품은 `public/data/items.json`에서 읽은 뒤 Supabase `rental_items` 행과 병합한다. DB 조회 컬럼에는 거리 필드가 없고, DB 행은 `itemid`를 소문자로 파생하며 `usage_precautions`를 빈 문자열로 설정한다.
- 상세 대여 UI는 `rental_days` 숫자 입력이 아니라 시작일/종료일 `type="date"` 입력을 사용한다. 날짜 포함 일수는 `src/utils/rentalDays.ts`의 `getRentalDays`가 1~30일 범위로 검증한다. 예상 요금은 유효한 경우에만 표시된다. 희망 목록 기간은 별도 `gakkai_rental_periods` 키에 저장된다.
- 희망 목록 ID는 `gakkai_wishlist`에 저장하고, 중복 및 손상된 JSON을 정리하며 저장소 접근이 실패하면 메모리 상태로 동작한다. 저장된 ID 중 현재 로드되지 않는 물품은 카드에 나타나지 않지만 ID 자체를 자동 정리하지는 않는다.
- 인증은 기존 클라이언트 파일 [src/lib/supabseClient.ts](../src/lib/supabseClient.ts)를 사용한다. 파일명 철자는 현재 소스와 동일하게 유지한다. Auth Context는 세션 조회/변경 구독을 관리하고, 로그인/가입 폼은 입력 검증과 한국어 오류 안내를 제공한다.
- `/items/new`는 라우트 자체를 가드로 리다이렉트하지 않는다. 비로그인 사용자에게 등록 폼 대신 로그인 안내를 표시한다. 이미지 MIME 타입과 5MiB 제한을 검증하고, Storage 업로드 후 `rental_items`에 저장하며 DB 저장 실패 시 업로드 파일을 삭제한다.

### 권장 도구 및 격리 원칙

- 추후 테스트 의존성을 추가할 때 Vitest + `@testing-library/react` + `@testing-library/user-event` + `@testing-library/jest-dom` + jsdom을 권장한다. 컴포넌트는 접근성 role/label 기반으로 검증하고, 순수 규칙은 단위 테스트로 분리한다.
- 이 단계에서는 의존성, 테스트 코드, Vite 설정을 수정하지 않는다. 테스트 러너 설치 후에는 테스트 명령을 별도로 추가한다.
- CI에서는 실제 Supabase 주소·키, `.env.local`, 실제 네트워크를 요구하지 않는다. `src/lib/supabseClient.ts` 모듈을 Vitest mock으로 대체하고 Auth/Storage/DB 메서드 응답을 테스트마다 제어한다. 해당 모듈은 환경변수가 없으면 생성 시 예외를 던지므로 직접 import하기 전에 반드시 mock한다.
- `loadItems` 테스트는 `fetch`로 정적 JSON 응답을 제어하고 Supabase Query Builder의 `from/select/order/abortSignal` 및 thenable 결과를 mock한다. 모든 네트워크 요청은 테스트에서 차단하고, 누락된 mock 호출은 실패하도록 한다.
- `localStorage`는 격리된 jsdom 저장소를 사용한다. 차단 케이스는 `getItem`/`setItem`이 예외를 던지도록 주입한다. 외부 상태를 가진 `useWishlist` 테스트는 테스트별 모듈 초기화와 저장소 초기화를 수행해 상태가 누출되지 않게 한다.
- 날짜 계산은 고정된 로컬 날짜를 사용하고, 등록 테스트의 `crypto.randomUUID`, 시각, Storage 경로는 mock한다. 이미지 로드 실패는 `error` 이벤트를 명시적으로 발생시킨다.
- 반응형 레이아웃의 실제 가로 넘침과 그리드 열 수는 jsdom에서 검증하지 않는다. 브라우저 기반 E2E/시각 회귀 테스트를 별도 도입하기 전까지 수동 체크리스트에 둔다.

### CI 게이트

| 게이트 | 명령 | 확인 내용 |
|---|---|---|
| 린트 | `npm run lint` | Oxlint 오류가 없어야 한다. |
| 타입 검사 | `npx tsc -b` | TypeScript 프로젝트 참조 빌드가 성공해야 한다. |
| 프로덕션 빌드 | `npm run build` | 타입 검사와 Vite 프로덕션 빌드가 성공해야 한다. 빌드 스크립트에도 `tsc -b`가 포함되어 있어 타입 검사가 중복 실행된다. |
| 단위/컴포넌트 테스트 (테스트 러너 도입 후) | 예: `npm run test:ci` | Vitest를 run 모드로 실행하고, 미실행/skip 테스트가 없는지 확인한다. 현재 해당 스크립트는 없다. |

## 2. 기존 47건 선별 결과

선별 기준 원본은 `가까이_MVP_테스트_케이스.xlsx`의 `테스트 케이스` 시트 47개 행과 `요구사항별 테스트 현황` 시트, `가까이 MVP 요구사항정의서.xlsx`의 `전체 요구사항` 및 `요구사항 추적표` 시트 전체 행이다. 테스트 케이스의 P0/P1은 요구사항 추적표의 우선순위와 대조했다.

분류는 현재 구현과 jsdom에서 결정적으로 검증할 수 있는 범위를 기준으로 한다. `중복 통합`은 지정된 대표 자동화 케이스에 확인 내용을 합친다는 의미다. 숫자 대여일 입력을 전제하는 기존 단계는 현재 날짜 선택 UI와 차이가 있으므로, 같은 요구사항을 날짜 구간 검증으로 바꾸어 테스트하며 숫자 문자열 자체를 입력했다고 주장하지 않는다.

| 기존 TC ID | 항목 | 우선순위 | 분류 | 통합 대상 또는 사유 |
|---|---|---:|---|---|
| TC-COMMON-001 | 공통 메뉴 이동 | P1 | CI 채택 | 공통 헤더에서 목록/희망 목록 이동 및 배지 표시를 컴포넌트 테스트한다. |
| TC-COMMON-002 | 모바일 375px 화면 | P1 | CI 제외 (수동/E2E 보류) | jsdom은 레이아웃/실제 가로 넘침을 계산하지 못한다. |
| TC-COMMON-003 | 데스크톱 1440px 화면 | P1 | CI 제외 (수동/E2E 보류) | 실화면 그리드 열 수와 배치를 jsdom으로 보장할 수 없다. |
| TC-COMMON-004 | 데이터 로드 오류 재시도 | P1 | CI 채택 | 오류 안내와 재시도 callback 동작을 컴포넌트 테스트한다. |
| TC-COMMON-005 | 거래 미지원 안내 | P0 | CI 채택 | 상세 화면의 MVP 제한 문구를 DOM에서 검증한다. |
| TC-DATA-001 | 필수 필드 타입 | P0 | CI 채택 | 정적 JSON 전체 레코드의 필수 키/타입과 데이터 검증을 검사한다. 실제 구현은 기준 정의서의 필수 7개 외 `itemid`, `usage_precautions`도 포함한다. |
| TC-DATA-002 | 물품 ID 중복 감지 | P0 | CI 채택 | 중복 `itemid` 입력 시 `loadItems`가 실패하는지 mock으로 검증한다. |
| TC-DATA-003 | 카테고리/이미지 대체 | P0 | CI 채택 | 코드/상태 유효성과 `ItemImage` 오류 fallback을 검증한다. |
| TC-DETAIL-001 | 상세 필드 표시 | P0 | CI 채택 | 상세 화면 기본 정보와 식별 정보를 검증한다. |
| TC-DETAIL-002 | 없는 물품 ID | P0 | CI 채택 | `ITEM_NOT_FOUND`와 목록 이동 링크를 검증한다. |
| TC-DETAIL-003 | 정상 기간 | P0 | CI 채택 | 날짜 UI에서 유효한 3일 구간을 설정하고 계산 결과를 확인한다. 숫자 `3` 입력 테스트가 아니다. |
| TC-DETAIL-004 | 0일 거부 | P0 | 중복 통합 | `TC-DETAIL-014`의 현재 UI 날짜 범위 오류 테스트에 종료일이 시작일보다 앞선 케이스를 통합한다. |
| TC-DETAIL-005 | 31일 거부 | P0 | 중복 통합 | `TC-DETAIL-014`의 날짜 범위 경계 테스트에 31일 구간을 통합한다. |
| TC-DETAIL-006 | 3일 요금 계산 | P0 | CI 채택 | 5,000원 물품의 유효 3일 요금이 15,000원인지 검증한다. |
| TC-DETAIL-007 | 기간 변경 시 계산 갱신 | P0 | 중복 통합 | `TC-DETAIL-006` 대표 계산 테스트에서 3일→5일 변경과 25,000원 갱신을 함께 검증한다. |
| TC-DETAIL-008 | 희망 목록 추가 | P0 | CI 채택 | 유효한 물품 추가, 저장값과 버튼 상태를 검증한다. |
| TC-DETAIL-009 | 상세에서 중복 추가 방지 | P0 | 중복 통합 | `TC-WISH-007`/`TC-WISH-009`와 `TC-DETAIL-008`의 대표 추가/중복 방지 테스트로 통합한다. |
| TC-DETAIL-010 | 검색 맥락 복귀 | P1 | CI 채택 | 검색/카테고리 조건을 포함한 `returnTo`로 상세에서 목록 복귀를 검증한다. |
| TC-DETAIL-011 | 1.5일 거부 | P0 | CI 제외 (수동/E2E 보류) | 현재 대여 기간 입력은 `type="date"` 두 개라 소수 `1.5` 입력값이 존재하지 않는다. `getRentalDays` 날짜 구간 검증은 별도로 자동화한다. |
| TC-DETAIL-012 | 문자/빈 값 거부 | P0 | 중복 통합 | 빈 날짜 범위와 금액 미표시는 `TC-DETAIL-014`에 포함한다. `abc`는 날짜 입력에서 표현할 수 없어 별도 입력값으로 테스트하지 않는다. |
| TC-DETAIL-013 | 30일 경계 요금 | P0 | CI 채택 | 유효 30일 구간의 합계 150,000원을 검증한다. |
| TC-DETAIL-014 | 잘못된 기간에서 금액 숨김 | P0 | CI 채택 | 유효 구간 이후 빈/역전/31일 구간에서 오류 표시 및 기존 합계 비노출을 검증한다. |
| TC-LIST-001 | 전체 목록 표시 | P0 | CI 채택 | 정상 데이터에서 카드/건수/데이터를 검증한다. UI-001의 목록 필수 요소도 함께 확인한다. |
| TC-LIST-002 | 빈 목록 안내 | P0 | CI 채택 | 목록 컴포넌트에 빈 배열을 주입해 안내 상태를 검증한다. |
| TC-LIST-003 | 물품명 검색 | P0 | CI 채택 | 부분 일치, 공백 trim, 대소문자 무시를 함께 검증한다. |
| TC-LIST-004 | 검색 결과 없음 | P0 | 중복 통합 | `TC-LIST-003`에서 매칭이 없는 검색어를 추가해 빈 결과 안내를 확인한다. |
| TC-LIST-005 | 카테고리 필터 | P0 | CI 채택 | TOOL 선택 결과만 남는지 검증한다. |
| TC-LIST-006 | 검색과 카테고리 AND | P0 | CI 채택 | 검색어와 카테고리를 동시에 적용해 둘 다 만족하는 항목만 남는지 검증한다. |
| TC-LIST-007 | 카드에서 상세 이동 | P0 | CI 채택 | 카드 링크 경로와 물품 상세를 검증한다. |
| TC-LIST-008 | 검색 초기화 | P1 | CI 채택 | 검색어/카테고리 초기화 및 전체 결과 복원을 검증한다. 현재 초기화는 거리값을 5km로 설정한다. |
| TC-LIST-009 | 이미지 로드 실패 대체 | P0 | 중복 통합 | `TC-DATA-003`의 공통 `ItemImage` fallback 검증으로 통합한다. 목록 전용 fallback도 동일 컴포넌트를 사용한다. |
| TC-UI-001 | 목록 필수 UI | P0 | 중복 통합 | `TC-LIST-001`, `TC-LIST-003`, `TC-COMMON-001`의 목록/검색/내비게이션 DOM 검사로 통합한다. |
| TC-UI-002 | 상세 필수 UI | P0 | 중복 통합 | `TC-DETAIL-001`, `TC-DETAIL-006`, `TC-DETAIL-008`의 정보/계산/액션 DOM 검사로 통합한다. |
| TC-UI-003 | 희망 목록 필수 UI | P0 | 중복 통합 | `TC-WISH-001`, `TC-WISH-002`, `TC-WISH-003`의 카드/빈 상태/제거 검증으로 통합한다. |
| TC-WISH-001 | 여러 저장 물품 조회 | P0 | CI 채택 | 여러 ID의 카드/건수와 순서를 검증한다. |
| TC-WISH-002 | 빈 희망 목록 안내 | P0 | CI 채택 | 빈 목록 메시지와 목록 이동 링크를 검증한다. |
| TC-WISH-003 | 물품 제거 | P0 | CI 채택 | 하나를 제거한 뒤 다른 항목 유지 및 UI/배지 즉시 갱신을 확인한다. |
| TC-WISH-004 | 목록에서 상세 이동/기본 1일 | P0 | CI 채택 | 저장 카드 상세 경로와 저장 기간이 없을 때 1일 기본 날짜를 검증한다. 기간이 저장되어 있으면 현재 구현은 저장된 기간을 복원한다. |
| TC-WISH-005 | 새로고침 후 복원 | P0 | CI 채택 | 저장소에서 고유 ID 목록을 초기화하는 동작을 검사한다. |
| TC-WISH-006 | localStorage 차단 | P0 | CI 채택 | 읽기/쓰기 예외에서 메모리 상태 및 저장 제한 안내를 검증한다. |
| TC-WISH-007 | 같은 물품 두 번 추가 | P0 | 중복 통합 | 상세 추가/중복 방지 대표 케이스에 통합한다. |
| TC-WISH-008 | 서로 다른 물품 다건 추가 | P0 | 중복 통합 | `TC-WISH-001`의 여러 저장 물품 케이스로 통합한다. |
| TC-WISH-009 | 이미 저장된 물품 재추가 | P0 | 중복 통합 | 상세 추가/중복 방지 대표 케이스에 통합한다. |
| TC-WISH-010 | 없는 물품 ID 추가 거부 | P0 | CI 채택 | `addWishlistItem`에 알려진 물품 목록에 없는 ID를 전달해 상태가 바뀌지 않는지 검사한다. |
| TC-WISH-011 | 제거 후 즉시 갱신 | P0 | 중복 통합 | `TC-WISH-003`의 저장소/카드/배지 즉시 갱신 검증에 통합한다. |
| TC-WISH-012 | 손상된 JSON 복구 | P0 | CI 채택 | 손상된 JSON에서 빈 ID 배열로 안전하게 초기화되는지 검증한다. |
| TC-WISH-013 | 복원 시 중복 ID 제거 | P0 | CI 채택 | 저장된 대소문자 차이/중복 ID가 고유 소문자 ID로 복원되는지 검사한다. |

### 기존 케이스 분류 집계

| 우선순위 | 전체 | CI 채택 | 중복 통합 | CI 제외 |
|---|---:|---:|---:|---:|
| P0 | 41 | 26 | 14 | 1 |
| P1 | 6 | 4 | 0 | 2 |
| **합계** | **47** | **30** | **14** | **3** |

## 3. 최종 CI 자동화 테스트 명세

각 케이스는 네트워크 없이 fixture와 mock으로 반복 실행 가능해야 한다. 표의 `원본 ID`가 여러 개면 기존 항목을 대표 케이스에 묶은 것이다. TC ID는 설계 식별자이며 이 문서에서 실제 테스트 파일이나 테스트 코드를 만들지는 않는다.

| CI TC ID | 원본 ID (또는 신규) | 테스트 파일명 | 유형 | 사전 조건 / Mock | 입력값·동작 | 기대 결과 |
|---|---|---|---|---|---|---|
| CI-DATA-001 | TC-DATA-001 | `tests/data/items.test.ts` | 단위 | `public/data/items.json` fixture | 모든 fixture 항목과 필드 타입/카테고리/상태/가격/ID 검사 | 필수 데이터 계약을 만족하고 ID가 고유하다. |
| CI-DATA-002 | TC-DATA-002 | `tests/data/items.test.ts` | 단위 | `fetch`로 중복 ID JSON, Supabase 모듈 mock | 중복 `itemid`가 포함된 정적 목록 호출 | `loadItems`가 중복 데이터 오류로 reject한다. |
| CI-DATA-003 | TC-DATA-003, TC-LIST-009 | `tests/data/items.test.ts` 및 `tests/components/ItemImage.test.tsx` | 단위/컴포넌트 | fixture와 React Testing Library/jsdom | 카테고리/상태 코드표 검사 및 이미지에 `error` 이벤트 발생 | 코드표가 유효하고 깨진 원본 대신 `/images/item-placeholder.svg`가 렌더링된다. |
| CI-LIST-001 | TC-LIST-001, TC-UI-001 | `tests/components/HomePage.test.tsx` | 컴포넌트 | 정적 물품 fixture; Supabase Query mock | 전체 목록 렌더링 | 물품 카드, 목록 건수, 검색/카테고리/거리 UI 및 희망 목록 이동 링크가 보인다. |
| CI-LIST-002 | TC-LIST-002, TC-LIST-003, TC-LIST-004 | `tests/components/HomePage.test.tsx` | 컴포넌트 | 다건 fixture와 빈 배열 fixture | 공백 포함 부분 검색, 대소문자 차이 검색, 불일치 검색 및 빈 데이터 표시 | 물품명/설명 검색은 trim/대소문자 무시를 적용하고 불일치는 빈 결과 안내를 표시한다. 빈 목록 안내도 렌더링된다. |
| CI-LIST-003 | TC-LIST-005, TC-LIST-006 | `tests/components/HomePage.test.tsx` | 컴포넌트 | 서로 다른 카테고리 fixture | TOOL 필터와 검색어+TOOL 조합 | 선택 카테고리만 남고 검색과 카테고리는 AND로 적용된다. |
| CI-LIST-004 | TC-LIST-007 | `tests/components/ProductCard.test.tsx` | 컴포넌트 | 단일 물품 fixture, MemoryRouter | 물품 카드 선택 | 링크가 `/items/{itemid}`로 이동하고 해당 물품 상세가 렌더링된다. |
| CI-LIST-005 | TC-LIST-008 | `tests/components/HomePage.test.tsx` | 컴포넌트 | 검색어/카테고리/거리 상태가 있는 페이지 | 초기화 버튼 선택 | 검색어가 비고 카테고리가 전체로 돌아오며 거리값은 현재 동작대로 5km가 된다. |
| CI-DETAIL-001 | TC-DETAIL-001, TC-UI-002 | `tests/components/ItemDetailPage.test.tsx` | 컴포넌트 | 성공 상태 fixture, MemoryRouter `/items/item-001` | 상세 페이지 진입 | 물품명, ID, 카테고리, 상태, 설명, 일일 요금, 이미지와 날짜/계산/희망 목록 액션이 표시된다. |
| CI-DETAIL-002 | TC-DETAIL-002 | `tests/components/ItemDetailPage.test.tsx` | 컴포넌트 | 성공 상태 + 없는 route ID | `/items/item-999` 진입 | `ITEM_NOT_FOUND`, 안내 및 목록 이동 버튼이 나오며 공통 헤더는 유지된다. |
| CI-DETAIL-003 | TC-DETAIL-003/004/005/006/007/012/013/014 | `tests/components/ItemCoreInformation.test.tsx` 및 `tests/utils/rentalDays.test.ts` | 단위/컴포넌트 | `daily_price=5000`, 고정 날짜; mock 없이 날짜 유틸 테스트 | 1/3/5/30일 유효 범위, 종료일이 시작일보다 빠른 기간, 31일 초과, 날짜 비움; 3일에서 5일로 수정 | 계산은 포함 날짜 기준이며 3일 15,000원, 5일 25,000원, 30일 150,000원이다. 유효 기간만 예상 금액이 보이고 잘못된 기간이면 오류 및 이전 금액 숨김. 기존 `0`/`31`은 날짜 구간 오류로 대응하며 `abc`/소수 문자열은 날짜 입력 UI에서 실행하지 않는다. |
| CI-DETAIL-004 | TC-DETAIL-008/009, TC-WISH-007/009 | `tests/hooks/useWishlist.test.ts` | 단위 | `localStorage` mock 및 알려진 물품 fixture | 동일 ID를 여러 번 추가 | 한 ID만 유지하고 `gakkai_wishlist`와 구독자 snapshot이 일치한다. |
| CI-DETAIL-005 | TC-DETAIL-010 | `tests/components/ItemDetailPage.test.tsx` | 컴포넌트 | MemoryRouter의 `returnTo` state에 keyword/category_id/distance 포함 | 상세의 목록 복귀 링크 선택 | 이전 탐색 조건이 포함된 목록 URL로 이동한다. |
| CI-WISH-001 | TC-WISH-001/008, TC-UI-003 | `tests/components/WishlistPage.test.tsx` | 컴포넌트 | 여러 저장 ID와 물품 fixture | 희망 목록 진입 | 카드 이미지/이름, 기간/요금 요약, 총 건수가 표시된다. |
| CI-WISH-002 | TC-WISH-002 | `tests/components/WishlistPage.test.tsx` | 컴포넌트 | 빈 저장 목록 | 희망 목록 진입 | 빈 상태 안내와 물품 목록 이동 링크가 보인다. |
| CI-WISH-003 | TC-WISH-003/011 | `tests/components/WishlistPage.test.tsx` | 컴포넌트 | 저장된 항목 3개 | 가운데 항목 제거 | 해당 항목만 카드/저장소/공통 배지에서 즉시 사라지고 나머지 두 개는 유지된다. |
| CI-WISH-004 | TC-WISH-004 | `tests/components/WishlistPage.test.tsx` 및 `tests/components/ItemCoreInformation.test.tsx` | 컴포넌트 | 기간 저장 없음; 별도 테스트에서 저장 기간 있음 | 희망 카드에서 상세로 이동 | 선택한 ID의 상세로 이동한다. 저장 기간이 없으면 기본 날짜 1일이며, 기간이 있으면 현재 구현대로 해당 기간을 복원한다. |
| CI-WISH-005 | TC-WISH-005/012/013 | `tests/hooks/useWishlist.test.ts` | 단위 | 모듈 상태 초기화; localStorage에 정상/손상/중복 JSON 설정 | hook 구독 및 저장 목록 복원 | 정상 ID는 복원되고, 손상 JSON은 `[]`로 복구되며 대소문자 차이 중복 ID는 한 건으로 정규화된다. |
| CI-WISH-006 | TC-WISH-006 | `tests/hooks/useWishlist.test.ts` | 단위 | `getItem` 또는 `setItem`이 예외를 던지는 storage mock | 목록 초기화/추가 시도 | 앱이 중단되지 않고 메모리에서 상태가 갱신되며 저장소 제한 안내 상태가 설정된다. |
| CI-WISH-007 | TC-WISH-010 | `tests/hooks/useWishlist.test.ts` | 단위 | 알려진 ID 목록과 다른 미존재 ID | 미존재 ID 추가 시도 | 추가를 거부하고 배열/저장 값/건수가 변경되지 않는다. |
| CI-COMMON-001 | TC-COMMON-001 | `tests/components/Header.test.tsx` | 컴포넌트 | Router, Wishlist/Auth mock | 목록과 희망 목록 메뉴 선택, 추가 후 badge 재렌더링 | 메뉴 링크 이동이 가능하고 희망 목록 건수가 상태와 동기화된다. 현재 Header에는 활성 메뉴 강조 로직이 없으므로 이 항목의 통과 조건으로 요구하지 않는다. |
| CI-COMMON-002 | TC-COMMON-004 | `tests/components/DataStateNotice.test.tsx` | 컴포넌트 | 오류 상태 props | 재시도 버튼 선택 | 오류 안내와 재시도 버튼이 보이고 callback이 한 번 호출된다. 반복 실패 시에도 오류 UI가 유지된다. |
| CI-COMMON-003 | TC-COMMON-005 | `tests/components/ItemDetailPage.test.tsx` | 컴포넌트 | 유효 물품 fixture | 상세 화면 렌더링 | “체험용 MVP입니다. 실제 예약·결제·거래는 지원하지 않습니다.” 안내가 노출된다. |
| CI-DIST-001 | 신규 | `tests/data/distance.test.ts` | 단위 | 기존 거리 fixture | 0.35/2.5/1.6km 표시값 포맷; 미등록 ID에 거리 필드 없음 | 각각 `350m`, `2.5km`, `1.6km`이고 테스트 데이터에 없는 항목은 거리를 꾸며내지 않는다. |
| CI-DIST-002 | 신규 | `tests/components/HomePage.test.tsx` | 컴포넌트 | 세 거리 fixture와 거리 없는 DB 물품 fixture | 거리 1~5km를 순서대로 선택 | 거리 있는 물품은 선택 반경 이내만 보이고, 거리가 없는 DB 물품은 현재 predicate에 따라 목록에 남으며 거리 표시를 생략한다. |
| CI-DIST-003 | 신규 | `tests/components/HomePage.test.tsx` | 컴포넌트 | 라우트별 초기 URL 및 `history.replaceState` spy | `keyword`/`q`, `category_id`/`category`, `distance`로 진입; 입력 변경 및 초기화 | query 조건이 초기 상태로 읽히고 변경값이 URL에 동기화된다. `q`/`category` alias는 canonical `keyword`/`category_id`로 정리되며 초기화 후 검색/카테고리가 해제되고 거리는 5km다. |
| CI-AUTH-001 | 신규 | `tests/components/AuthPage.test.tsx` | 컴포넌트 | Supabase Auth mock; `/signup` | 잘못된 이메일, 6자 미만 비밀번호, 불일치 확인값 제출 | 한국어 인라인 오류가 표시되고 `signUp`은 호출되지 않는다. 입력 유효 시 password 표시 토글도 동작한다. |
| CI-AUTH-002 | 신규 | `tests/components/AuthPage.test.tsx` | 컴포넌트 | `signUp`의 세션 null/세션 응답 mock | 가입 제출 후 각 응답 확인 | 세션 null은 이메일 인증 안내를 보여주고, 세션 반환은 로그인 상태를 반영해 안전한 이전 경로로 이동한다. |
| CI-AUTH-003 | 신규 | `tests/components/AuthPage.test.tsx` | 컴포넌트 | `signInWithPassword` 및 실패 응답 mock | 유효 로그인, 잘못된 자격 증명/이메일 미인증/네트워크 오류 응답 | 요청 중 버튼은 비활성화되고 성공은 이전 경로로 이동한다. 오류는 영어 원문이 아닌 대응 한국어 문구로 표시된다. |
| CI-AUTH-004 | 신규 | `tests/contexts/AuthContext.test.tsx` 및 `tests/components/Header.test.tsx` | 단위/컴포넌트 | `getSession`, `onAuthStateChange`, `signOut` mock | 세션 이벤트 전환, 로그아웃, provider 언마운트 | 이메일/로그인·로그아웃 UI가 세션과 함께 바뀌고, 언마운트 시 auth 구독의 `unsubscribe`가 호출된다. |
| CI-AUTH-005 | 신규 | `tests/utils/authErrors.test.ts` | 단위 | 외부 의존성 없음 | invalid credentials, existing user, unconfirmed email, weak password, rate limit, network, unknown 오류 입력 | 모든 메시지가 한국어로 매핑되고 알 수 없는 오류에서도 영어 원문이 노출되지 않는다. |
| CI-REG-001 | 신규 | `tests/components/NewItemPage.test.tsx` | 컴포넌트 | Auth Context의 null/loading/session mock | 비로그인/로딩/로그인 상태로 `/items/new` 진입 | 로딩 중 확인 UI, 비로그인 시 로그인 안내만 표시되고 등록 폼은 숨겨지며, 로그인 사용자는 등록 폼을 볼 수 있다. 기존 `/items/new`는 라우트 리다이렉트 대신 페이지 안에서 차단 안내를 표시한다. |
| CI-REG-002 | 신규 | `tests/components/NewItemPage.test.tsx` | 컴포넌트 | 로그인 상태, File API mock | 빈 폼, 비이미지 파일, 5MiB 초과 파일, 5MiB 경계 이미지 제출 | 필수 필드 오류를 표시한다. 비이미지/5MiB 초과 파일은 거부하고, 5MiB 이하 이미지 파일은 선택 가능하다. 파일 크기 경계는 5×1024×1024 bytes 기준이다. |
| CI-REG-003 | 신규 | `tests/components/NewItemPage.test.tsx` | 컴포넌트 | Supabase Storage/DB 성공 mock, 고정 UUID/시간 | 유효 폼 제출 | `rental-images` 업로드 후 공개 URL을 사용해 `rental_items`에 물품 필드와 user_id를 저장하고 목록 갱신/성공 이동을 수행한다. |
| CI-REG-004 | 신규 | `tests/components/NewItemPage.test.tsx` | 컴포넌트 | Storage upload가 오류를 반환 | 유효 폼 제출 | 한국어 업로드 오류를 표시하고 DB insert는 호출하지 않는다. |
| CI-REG-005 | 신규 | `tests/components/NewItemPage.test.tsx` | 컴포넌트 | Storage upload 성공 후 DB insert 실패; Storage remove mock | 유효 폼 제출 후 DB 오류 반환 | 업로드된 경로를 Storage에서 제거한다. 제거 성공/실패 각각 적절한 오류 안내를 보이고 재시도 가능한 상태를 유지한다. |
| CI-REG-006 | 신규 | `tests/data/items.test.ts` 및 `tests/components/ItemDetailPage.test.tsx` | 단위/컴포넌트 | `rental_items` 응답에 distance 컬럼 없는 DB 물품 1개, 정적 JSON/Supabase mock | `loadItems`, 홈 필터/상세 렌더링 | 거리 컬럼 부재로 로딩/필터/상세가 실패하지 않는다. 홈에서는 테스트 거리값을 표시하지 않고 거리 필터에서 유지되며 상세는 기본 대여 상태와 DB 물품 정보를 표시한다. |
| CI-BUILD-001 | 신규 | CI workflow 단계 (테스트 파일 아님) | 빌드 게이트 | lockfile 기반 `npm ci`; secrets/.env 없이 실행 | `npm run lint`, `npx tsc -b`, `npm run build` 순서 실행 | 세 명령 모두 exit code 0이어야 한다. 아직 workflow 또는 테스트 스크립트는 생성하지 않는다. |

## 4. 생성 예정 테스트 파일 맵

아래는 향후 테스트 인프라를 도입할 때의 배치 제안이며, 이 문서 작성 단계에서 파일을 생성하지 않는다.

| 경로 | 포함할 CI TC |
|---|---|
| `tests/data/items.test.ts` | CI-DATA-001, CI-DATA-002/003, CI-REG-006 |
| `tests/data/distance.test.ts` | CI-DIST-001 |
| `tests/utils/rentalDays.test.ts` | CI-DETAIL-003의 순수 날짜 경계 검증 |
| `tests/utils/authErrors.test.ts` | CI-AUTH-005 |
| `tests/hooks/useWishlist.test.ts` | CI-DETAIL-004, CI-WISH-005, CI-WISH-006, CI-WISH-007 |
| `tests/contexts/AuthContext.test.tsx` | CI-AUTH-004의 구독 수명주기 검증 |
| `tests/components/ItemImage.test.tsx` | CI-DATA-003 |
| `tests/components/ProductCard.test.tsx` | CI-LIST-004 |
| `tests/components/HomePage.test.tsx` | CI-LIST-001/002/003/005, CI-DIST-002/003 |
| `tests/components/ItemDetailPage.test.tsx` | CI-DETAIL-001/002/003, CI-COMMON-003 |
| `tests/components/ItemCoreInformation.test.tsx` | CI-DETAIL-003 |
| `tests/components/WishlistPage.test.tsx` | CI-WISH-001/002/003/004 |
| `tests/components/Header.test.tsx` | CI-COMMON-001, CI-AUTH-004 |
| `tests/components/DataStateNotice.test.tsx` | CI-COMMON-002 |
| `tests/components/AuthPage.test.tsx` | CI-AUTH-001/002/003 |
| `tests/components/NewItemPage.test.tsx` | CI-REG-001/002/003/004/005 |
| workflow의 lint/type/build job | CI-BUILD-001 |

## 5. CI 제외 및 브라우저 수동 확인 체크리스트

### 이번 CI에서 제외

- [ ] **TC-COMMON-002 / 375px:** 브라우저 viewport를 375px로 설정하고 주요 페이지를 확인한다. `document.documentElement.scrollWidth`가 `clientWidth`를 초과하지 않는지, 버튼/텍스트가 겹치거나 잘리지 않는지 본다.
- [ ] **TC-COMMON-003 / 1440px:** 브라우저 viewport를 1440px로 설정해 홈 카드 그리드와 상세의 이미지/정보 2열 배치가 의도대로 보이는지 확인한다.
- [ ] **TC-DETAIL-011 / 1.5일 숫자 입력:** 현재 제품 UI에는 숫자 `rental_days` 입력이 없고 날짜 선택 UI만 있다. 숫자 `1.5` 입력 자체의 거부 여부는 현재 브라우저 UI의 요구사항/구현으로 검증할 수 없다. 숫자 입력 UI가 다시 도입되면 별도 E2E 케이스로 추가한다.

### 브라우저에서 함께 확인할 회귀 항목

- [ ] 홈의 거리 표시(350m/2.5km/1.6km)와 1~5km 필터, URL 쿼리 변경 및 초기화 후 검색 조건을 직접 확인한다.
- [ ] 날짜 입력에서 1일/30일 계산, 종료일 역전, 기간 30일 초과 시 오류 및 금액 비노출을 확인한다. HTML date picker의 브라우저별 입력 제약은 jsdom 테스트만으로 대체하지 않는다.
- [ ] 등록 이미지 선택/미리보기/교체/제거, 5MiB 제한 안내를 실제 파일로 확인한다. 실제 Supabase Storage/DB 연동은 CI에서 실행하지 않는다.
- [ ] 모바일 메뉴 및 인증 UI의 터치/키보드 사용성, 오류 안내와 저장소 경고가 핵심 버튼을 가리지 않는지 확인한다.

