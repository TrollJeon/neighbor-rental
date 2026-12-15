import type { BrowsableItem } from '../types/item'
import ProductCard from './ProductCard'

type NeighborhoodItemsSectionProps = {
  items: BrowsableItem[]
  returnTo: string
}

function NeighborhoodItemsSection({
  items,
  returnTo,
}: NeighborhoodItemsSectionProps) {
  return (
    <section
      className="neighborhood-items-section"
      id="items"
      aria-labelledby="neighborhood-items-heading"
    >
      <div className="neighborhood-items-content">
        <div className="neighborhood-items-heading">
          <div>
            <span className="section-eyebrow">검색 결과</span>
            <h2 id="neighborhood-items-heading">물품 목록</h2>
          </div>
          <p role="status">총 {items.length}개</p>
        </div>

        {items.length > 0 ? (
          <div className="neighborhood-item-grid">
            {items.map((item) => (
              <ProductCard
                item={item}
                key={item.itemid}
                returnTo={returnTo}
              />
            ))}
          </div>
        ) : (
          <p className="search-empty-state" role="status">
            검색 조건에 맞는 물품이 없습니다.
          </p>
        )}
      </div>
    </section>
  )
}

export default NeighborhoodItemsSection
