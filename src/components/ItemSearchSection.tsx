import {
  distanceOptions,
  itemCategories,
  type CategoryFilter,
  type DistanceFilter,
} from '../types/item'

type ItemSearchSectionProps = {
  searchQuery: string
  selectedCategory: CategoryFilter
  maxDistance: DistanceFilter
  onSearchQueryChange: (query: string) => void
  onSearchSubmit: () => void
  onCategoryChange: (category: CategoryFilter) => void
  onDistanceChange: (distance: DistanceFilter) => void
  onReset: () => void
}

function ItemSearchSection({
  searchQuery,
  selectedCategory,
  maxDistance,
  onSearchQueryChange,
  onSearchSubmit,
  onCategoryChange,
  onDistanceChange,
  onReset,
}: ItemSearchSectionProps) {
  return (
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
            onSearchSubmit()
          }}
        >
          <div className="search-field">
            <input
              type="search"
              aria-label="찾는 물건 이름"
              placeholder="찾는 물건 이름을 입력하세요."
              value={searchQuery}
              onChange={(event) => onSearchQueryChange(event.target.value)}
            />
            <button className="search-submit-button" type="submit">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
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
              {itemCategories.map(({ id, label }) => (
                <button
                  className={`category-filter${selectedCategory === id ? ' is-selected' : ''}`}
                  type="button"
                  key={id}
                  aria-pressed={selectedCategory === id}
                  onClick={() => onCategoryChange(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="distance-filter">
              <label htmlFor="max-distance">거리</label>
              <select
                id="max-distance"
                value={maxDistance}
                onChange={(event) => {
                  const distance = distanceOptions.find(
                    (option) => option === event.target.value,
                  )
                  if (distance) onDistanceChange(distance)
                }}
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
              onClick={onReset}
            >
              초기화
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}

export default ItemSearchSection
