import { useEffect, useState, type ReactNode } from 'react'
import { Camera, MessageCircle } from 'lucide-react'
import heroIllustration from './assets/neighborhood-hero.svg'
import './App.css'

const navigationItems = [
  { label: '홈', href: '#home' },
  { label: '물품 둘러보기', href: '#items' },
  { label: '대여 희망 목록', href: '#wanted' },
]

const itemCategories = ['전체', '공구', '캠핑', '전자기기', '생활용품'] as const
const distanceOptions = ['1', '2', '3', '4', '5'] as const
const currentYear = new Date().getFullYear()
type ItemCategory = Exclude<(typeof itemCategories)[number], '전체'>
type CategoryFilter = (typeof itemCategories)[number]

type NeighborhoodItem = {
  id: string
  name: string
  category: ItemCategory
  neighborhood: string
  distanceKm: number
  description: string
  price: string
  status: string
  statusType: 'available' | 'reserved' | 'rented'
  imageAlt: string
  artwork: ReactNode
}

const recommendedItems: NeighborhoodItem[] = [
  {
    id: 'drill-set',
    name: '가정용 전동 드릴 세트',
    category: '공구',
    neighborhood: '정릉동',
    distanceKm: 0.35,
    description: '가벼운 조립과 수리에 필요한 구성',
    price: '4,000원',
    status: '대여가능',
    statusType: 'available',
    imageAlt: '전동 드릴과 공구가 담긴 공구함 일러스트',
    artwork: (
      <svg viewBox="0 0 400 300" aria-hidden="true">
        <rect width="400" height="300" fill="#E9F1E9" />
        <circle cx="200" cy="147" r="104" fill="#D6E7D7" />
        <path d="M92 159h216v90H92z" fill="#2D6A4F" />
        <path d="M92 159h216v24H92z" fill="#245640" />
        <path d="M161 159v-27c0-11 9-20 20-20h38c11 0 20 9 20 20v27" fill="none" stroke="#1F2937" strokeWidth="12" />
        <path d="M133 194h134v55H133z" fill="#F5F1E8" />
        <rect x="170" y="210" width="60" height="24" rx="4" fill="#E3B75A" />
        <path d="M182 210v-13h36v13" fill="none" stroke="#B77B3C" strokeWidth="7" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'camping-tent',
    name: '2인용 캠핑 텐트',
    category: '캠핑',
    neighborhood: '돈암동',
    distanceKm: 0.62,
    description: '주말 캠핑에 좋은 가벼운 텐트',
    price: '10,000원',
    status: '예약가능',
    statusType: 'reserved',
    imageAlt: '초록 잔디 위에 세워진 캠핑 텐트 일러스트',
    artwork: (
      <svg viewBox="0 0 400 300" aria-hidden="true">
        <rect width="400" height="300" fill="#EAF1E7" />
        <circle cx="286" cy="76" r="30" fill="#F2C874" />
        <path d="M0 224c56-30 118-24 173-5 75 26 132 18 227-14v95H0z" fill="#B7D5B4" />
        <path d="m76 229 125-151 124 151H76Z" fill="#D77B50" />
        <path d="m111 229 90-151 92 151H111Z" fill="#F5F1E8" />
        <path d="m201 78 1 151" stroke="#B75E39" strokeWidth="7" />
        <path d="M177 229 201 175l25 54" fill="#7DAF86" />
        <path d="M75 231h252" stroke="#2D6A4F" strokeWidth="8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'bluetooth-speaker',
    name: '블루투스 스피커',
    category: '전자기기',
    neighborhood: '길음동',
    distanceKm: 0.48,
    description: '작지만 선명한 사운드의 휴대용 스피커',
    price: '3,000원',
    status: '대여중',
    statusType: 'rented',
    imageAlt: '휴대용 블루투스 스피커 일러스트',
    artwork: (
      <svg viewBox="0 0 400 300" aria-hidden="true">
        <rect width="400" height="300" fill="#E9EEF8" />
        <circle cx="202" cy="151" r="105" fill="#D9E4F6" />
        <rect x="105" y="94" width="190" height="126" rx="28" fill="#34445E" />
        <rect x="124" y="110" width="152" height="94" rx="20" fill="#485C7A" />
        <circle cx="168" cy="157" r="31" fill="#E5ECF7" />
        <circle cx="168" cy="157" r="20" fill="#9BAEC9" />
        <circle cx="232" cy="157" r="31" fill="#E5ECF7" />
        <circle cx="232" cy="157" r="20" fill="#9BAEC9" />
        <path d="M157 235h87" stroke="#2563EB" strokeWidth="8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'table-lamp',
    name: '포근한 무드 테이블 램프',
    category: '생활용품',
    neighborhood: '월곡동',
    distanceKm: 0.71,
    description: '침실이나 거실에 잘 어울리는 조명',
    price: '2,000원',
    status: '대여가능',
    statusType: 'available',
    imageAlt: '따뜻한 빛을 내는 테이블 램프 일러스트',
    artwork: (
      <svg viewBox="0 0 400 300" aria-hidden="true">
        <rect width="400" height="300" fill="#F5EEE1" />
        <circle cx="200" cy="145" r="105" fill="#F1E2C7" />
        <path d="m140 123 22-65h76l22 65H140Z" fill="#D9A94F" />
        <path d="m157 117 18-46h56l18 46h-92Z" fill="#F2C874" />
        <path d="m187 123-18 83h62l-18-83" fill="#2D6A4F" />
        <path d="M153 214h94l19 19H134l19-19Z" fill="#245640" />
        <path d="M200 45v13" stroke="#B77B3C" strokeWidth="7" strokeLinecap="round" />
        <path d="M123 149h-15m184 0h-15" stroke="#E4B75A" strokeWidth="5" strokeLinecap="round" />
      </svg>
    ),
  },
]

const categoryArtwork: Record<ItemCategory, ReactNode> = {
  공구: recommendedItems[0].artwork,
  캠핑: recommendedItems[1].artwork,
  전자기기: recommendedItems[2].artwork,
  생활용품: recommendedItems[3].artwork,
}

const createNeighborhoodItem = (
  item: Omit<NeighborhoodItem, 'artwork' | 'imageAlt'>,
): NeighborhoodItem => ({
  ...item,
  imageAlt: `${item.category} 물품을 나타내는 일러스트`,
  artwork: categoryArtwork[item.category],
})

const additionalNeighborhoodItems: NeighborhoodItem[] = [
  createNeighborhoodItem({
    id: 'adjustable-wrench',
    name: '몽키스패너 세트',
    category: '공구',
    neighborhood: '정릉동',
    distanceKm: 1.2,
    description: '수도꼭지와 가구 조립에 유용한 스패너',
    price: '2,000원',
    status: '대여가능',
    statusType: 'available',
  }),
  createNeighborhoodItem({
    id: 'hammer-kit',
    name: '망치와 못 세트',
    category: '공구',
    neighborhood: '돈암동',
    distanceKm: 1.8,
    description: '액자와 작은 선반 설치에 필요한 도구',
    price: '1,500원',
    status: '예약가능',
    statusType: 'reserved',
  }),
  createNeighborhoodItem({
    id: 'electric-screwdriver',
    name: '충전식 전동 드라이버',
    category: '공구',
    neighborhood: '길음동',
    distanceKm: 2.4,
    description: '가구를 빠르게 조립할 수 있는 드라이버',
    price: '3,500원',
    status: '대여중',
    statusType: 'rented',
  }),
  createNeighborhoodItem({
    id: 'folding-handcart',
    name: '접이식 손수레',
    category: '공구',
    neighborhood: '월곡동',
    distanceKm: 4.7,
    description: '무거운 짐을 옮길 때 편리한 손수레',
    price: '5,000원',
    status: '대여가능',
    statusType: 'available',
  }),
  createNeighborhoodItem({
    id: 'sleeping-bag',
    name: '사계절 침낭',
    category: '캠핑',
    neighborhood: '정릉동',
    distanceKm: 1.1,
    description: '봄부터 가을까지 포근하게 사용할 침낭',
    price: '3,000원',
    status: '대여가능',
    statusType: 'available',
  }),
  createNeighborhoodItem({
    id: 'camping-chairs',
    name: '경량 캠핑 의자 2개',
    category: '캠핑',
    neighborhood: '돈암동',
    distanceKm: 2.5,
    description: '휴대하기 편한 접이식 의자 한 쌍',
    price: '2,500원',
    status: '예약가능',
    statusType: 'reserved',
  }),
  createNeighborhoodItem({
    id: 'camping-burner',
    name: '휴대용 캠핑 버너',
    category: '캠핑',
    neighborhood: '길음동',
    distanceKm: 3.6,
    description: '야외에서 간편하게 조리할 수 있는 버너',
    price: '4,000원',
    status: '대여중',
    statusType: 'rented',
  }),
  createNeighborhoodItem({
    id: 'camping-lantern',
    name: '충전식 캠핑 랜턴',
    category: '캠핑',
    neighborhood: '월곡동',
    distanceKm: 4.8,
    description: '밝기 조절이 가능한 휴대용 랜턴',
    price: '2,000원',
    status: '대여가능',
    statusType: 'available',
  }),
  createNeighborhoodItem({
    id: 'mini-projector',
    name: '미니 빔프로젝터',
    category: '전자기기',
    neighborhood: '정릉동',
    distanceKm: 1.3,
    description: '집에서 영화 감상하기 좋은 소형 프로젝터',
    price: '12,000원',
    status: '대여가능',
    statusType: 'available',
  }),
  createNeighborhoodItem({
    id: 'action-camera',
    name: '액션캠',
    category: '전자기기',
    neighborhood: '돈암동',
    distanceKm: 2.7,
    description: '여행과 야외 활동을 촬영하기 좋은 카메라',
    price: '8,000원',
    status: '예약가능',
    statusType: 'reserved',
  }),
  createNeighborhoodItem({
    id: 'tablet',
    name: '휴대용 태블릿',
    category: '전자기기',
    neighborhood: '길음동',
    distanceKm: 3.4,
    description: '영상 시청과 간단한 작업에 적합한 태블릿',
    price: '7,000원',
    status: '대여가능',
    statusType: 'available',
  }),
  createNeighborhoodItem({
    id: 'dslr-camera',
    name: '입문용 DSLR 카메라',
    category: '전자기기',
    neighborhood: '월곡동',
    distanceKm: 5,
    description: '가족 행사와 여행 사진을 남겨보세요',
    price: '15,000원',
    status: '대여중',
    statusType: 'rented',
  }),
  createNeighborhoodItem({
    id: 'cordless-vacuum',
    name: '무선 핸디 청소기',
    category: '생활용품',
    neighborhood: '정릉동',
    distanceKm: 1.6,
    description: '차량과 소파를 간편하게 청소하는 핸디형 청소기',
    price: '5,000원',
    status: '대여가능',
    statusType: 'available',
  }),
  createNeighborhoodItem({
    id: 'humidifier',
    name: '초음파 가습기',
    category: '생활용품',
    neighborhood: '돈암동',
    distanceKm: 2.2,
    description: '건조한 방에 두기 좋은 조용한 가습기',
    price: '3,000원',
    status: '예약가능',
    statusType: 'reserved',
  }),
  createNeighborhoodItem({
    id: 'folding-table',
    name: '높이 조절 접이식 테이블',
    category: '생활용품',
    neighborhood: '길음동',
    distanceKm: 3.2,
    description: '작업대나 야외 테이블로 활용할 수 있어요',
    price: '3,500원',
    status: '대여중',
    statusType: 'rented',
  }),
  createNeighborhoodItem({
    id: 'air-fryer',
    name: '소형 에어프라이어',
    category: '생활용품',
    neighborhood: '월곡동',
    distanceKm: 4.3,
    description: '간단한 간식과 요리를 만들기 좋은 조리기기',
    price: '4,500원',
    status: '대여가능',
    statusType: 'available',
  }),
]

const neighborhoodItems = [...recommendedItems, ...additionalNeighborhoodItems]

const formatDistance = (distanceKm: number) =>
  distanceKm < 1
    ? `${Math.round(distanceKm * 1000)}m`
    : `${Number.isInteger(distanceKm) ? distanceKm : distanceKm.toFixed(1)}km`

function App() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState(
    () => new URLSearchParams(window.location.search).get('q') ?? '',
  )
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>(
    () => {
      const category = new URLSearchParams(window.location.search).get('category')
      return itemCategories.find((itemCategory) => itemCategory === category) ?? '전체'
    },
  )
  const [maxDistance, setMaxDistance] = useState<string>(() => {
    const distance = new URLSearchParams(window.location.search).get('distance')
    return distanceOptions.find((option) => option === distance) ?? '1'
  })

  useEffect(() => {
    const url = new URL(window.location.href)

    if (searchQuery) {
      url.searchParams.set('q', searchQuery)
    } else {
      url.searchParams.delete('q')
    }

    if (selectedCategory !== '전체') {
      url.searchParams.set('category', selectedCategory)
    } else {
      url.searchParams.delete('category')
    }

    if (maxDistance !== '1') {
      url.searchParams.set('distance', maxDistance)
    } else {
      url.searchParams.delete('distance')
    }

    window.history.replaceState(
      window.history.state,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    )
  }, [searchQuery, selectedCategory, maxDistance])

  const normalizedSearchQuery = searchQuery.trim().toLocaleLowerCase()
  const filteredNeighborhoodItems = neighborhoodItems.filter(
    (item) =>
      `${item.name} ${item.description}`
        .toLocaleLowerCase()
        .includes(normalizedSearchQuery) &&
      (selectedCategory === '전체' || item.category === selectedCategory) &&
      item.distanceKm <= Number(maxDistance),
  )

  const resetSearch = () => {
    setSearchQuery('')
    setSelectedCategory('전체')
    setMaxDistance('5')
  }

  return (
    <>
      <header className="site-header" id="home">
        <div className="header-content">
          <a
            className="brand"
            href="#home"
            onClick={() => setIsMenuOpen(false)}
          >
            우리동네 물건 대여
          </a>

          <nav
            className={`primary-navigation${isMenuOpen ? ' is-open' : ''}`}
            aria-label="주 메뉴"
          >
            {navigationItems.map((item) => (
              <a
                className="navigation-link"
                href={item.href}
                key={item.label}
                onClick={() => setIsMenuOpen(false)}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="header-actions">
            <a className="register-button" href="#register">
              물품 등록
            </a>
            <button
              aria-controls="mobile-navigation"
              aria-expanded={isMenuOpen}
              aria-label={isMenuOpen ? '메뉴 닫기' : '메뉴 열기'}
              className={`menu-toggle${isMenuOpen ? ' is-open' : ''}`}
              onClick={() => setIsMenuOpen((isOpen) => !isOpen)}
              type="button"
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
        <nav
          className={`mobile-navigation${isMenuOpen ? ' is-open' : ''}`}
          id="mobile-navigation"
          aria-label="모바일 주 메뉴"
          aria-hidden={!isMenuOpen}
        >
          {navigationItems.map((item) => (
            <a
              className="navigation-link"
              href={item.href}
              key={item.label}
              onClick={() => setIsMenuOpen(false)}
              tabIndex={isMenuOpen ? 0 : -1}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-content">
            <div className="hero-copy">
              <span className="hero-eyebrow">필요할 때 가까운 이웃과 함께</span>
              <h1>필요한 물건, 우리 동네에서 빌려요</h1>
              <p>
                가까운 이웃에게 필요한 물건을 합리적인 가격으로 빌려보세요.
              </p>
              <a className="hero-button" href="#items">
                물품 둘러보기
                <span aria-hidden="true">→</span>
              </a>
            </div>
            <div className="hero-artwork">
              <img
                src={heroIllustration}
                alt="이웃과 필요한 물건을 나누는 모습을 그린 일러스트"
              />
            </div>
          </div>
        </section>

        <section className="recommended-section">
          <div className="recommended-content">
            <div className="recommended-heading">
              <div>
                <span className="section-eyebrow">우리 동네 이웃들이 나눠요</span>
                <h2>추천 물품</h2>
              </div>
              <p>필요한 순간, 가까운 곳에서 빌려보세요.</p>
            </div>
            <div className="product-grid">
              {recommendedItems.map((item) => (
                <article className="product-card" key={item.id}>
                  <div
                    className="product-image"
                    role="img"
                    aria-label={item.imageAlt}
                  >
                    {item.artwork}
                  </div>
                  <div className="product-card-content">
                    <div className="product-meta">
                      <span className="product-category">{item.category}</span>
                      <span className="product-location">
                        {item.neighborhood}
                      </span>
                      <span className="product-distance">
                        {formatDistance(item.distanceKm)}
                      </span>
                    </div>
                    <h3>{item.name}</h3>
                    <p className="product-description">{item.description}</p>
                    <div className="product-card-footer">
                      <p className="product-price">
                        {item.price}
                        <span> / 일</span>
                      </p>
                      <span
                        className={`product-status ${item.statusType}`}
                      >
                        {item.status}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          className="item-search-section"
          aria-labelledby="item-search-heading"
        >
          <div className="item-search-content">
            <div className="item-search-heading">
              <span className="section-eyebrow">우리 동네 물품 찾기</span>
              <h2 id="item-search-heading">어떤 물건이 필요하세요?</h2>
            </div>

            <form
              className="item-search-form"
              role="search"
              onSubmit={(event) => {
                event.preventDefault()
                setSearchQuery((query) => query.trim())
              }}
            >
              <div className="search-field">
                <input
                  type="search"
                  aria-label="찾는 물건 이름"
                  placeholder="찾는 물건 이름을 입력하세요."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
                <button className="search-submit-button" type="submit">
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <circle
                      cx="10.8"
                      cy="10.8"
                      r="6.3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <path
                      d="m15.5 15.5 4 4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                  검색
                </button>
              </div>

              <div className="search-filter-row">
                <div className="category-filters" role="group" aria-label="카테고리">
                  {itemCategories.map((category) => (
                    <button
                      className={`category-filter${selectedCategory === category ? ' is-selected' : ''}`}
                      type="button"
                      key={category}
                      aria-pressed={selectedCategory === category}
                      onClick={() => setSelectedCategory(category)}
                    >
                      {category}
                    </button>
                  ))}
                </div>

                <div className="distance-filter">
                  <label htmlFor="max-distance">거리</label>
                  <select
                    id="max-distance"
                    value={maxDistance}
                    onChange={(event) => setMaxDistance(event.target.value)}
                  >
                    {distanceOptions.map((distance) => (
                      <option value={distance} key={distance}>
                        {distance}km
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  className="search-reset-button"
                  type="button"
                  onClick={resetSearch}
                >
                  초기화
                </button>
              </div>
            </form>
          </div>
        </section>

        <section
          className="neighborhood-items-section"
          id="items"
          aria-labelledby="neighborhood-items-heading"
        >
          <div className="neighborhood-items-content">
            <div className="neighborhood-items-heading">
              <div>
                <span className="section-eyebrow">조건에 맞는 동네 물품</span>
                <h2 id="neighborhood-items-heading">우리 동네 물품</h2>
              </div>
              <p role="status">
                총 {filteredNeighborhoodItems.length}개
              </p>
            </div>

            {filteredNeighborhoodItems.length > 0 ? (
              <div className="neighborhood-item-grid">
                {filteredNeighborhoodItems.map((item) => (
                  <article className="product-card" key={item.id}>
                    <div
                      className="product-image"
                      role="img"
                      aria-label={item.imageAlt}
                    >
                      {item.artwork}
                    </div>
                    <div className="product-card-content">
                      <div className="product-meta">
                        <span className="product-category">{item.category}</span>
                        <span className="product-location">
                          {item.neighborhood}
                        </span>
                        <span className="product-distance">
                          {formatDistance(item.distanceKm)}
                        </span>
                      </div>
                      <h3>{item.name}</h3>
                      <p className="product-description">{item.description}</p>
                      <div className="product-card-footer">
                        <p className="product-price">
                          {item.price}
                          <span> / 일</span>
                        </p>
                        <span
                          className={`product-status ${item.statusType}`}
                        >
                          {item.status}
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="search-empty-state" role="status">
                {neighborhoodItems.length === 0
                  ? '등록된 물품이 없습니다.'
                  : '검색 조건에 맞는 물품이 없습니다.'}
              </p>
            )}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-content">
          <div className="footer-main">
            <section className="footer-brand">
              <a className="footer-service-name" href="#home">
                우리동네 물건 대여
              </a>
              <p>이웃과 필요한 물건을 나누는 서비스</p>
            </section>

            <nav className="footer-links" aria-label="바로가기">
              <h2>바로가기</h2>
              <ul className="footer-social-list">
                <li>
                  <a
                    className="footer-social-link"
                    href="https://www.instagram.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="인스타그램"
                    title="인스타그램"
                  >
                    <Camera aria-hidden="true" size={24} strokeWidth={2} />
                  </a>
                </li>
                <li>
                  <a
                    className="footer-social-link"
                    href="https://pf.kakao.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="카카오채널"
                    title="카카오채널"
                  >
                    <MessageCircle aria-hidden="true" size={24} strokeWidth={2} />
                  </a>
                </li>
              </ul>
            </nav>

            <section className="footer-contact">
              <h2>연락처</h2>
              <address>
                <p>대전광역시 서구 나눔로 24, 2층</p>
                <a href="tel:042-633-8976">042-633-8976</a>
                <a href="mailto:contect@kakai.com">contect@kakai.com</a>
              </address>
            </section>
          </div>

          <div className="footer-copyright">
            © {currentYear} 우리동네 물건 대여
          </div>
        </div>
      </footer>
    </>
  )
}

export default App
