import type { BrowsableItem } from '../types/item'
import ProductCard from './ProductCard'

type RecommendedItemsSectionProps = {
  items: BrowsableItem[]
  returnTo: string
}

function RecommendedItemsSection({
  items,
  returnTo,
}: RecommendedItemsSectionProps) {
  return (
    <section
      className="recommended-section"
      aria-labelledby="recommended-items-heading"
    >
      <div className="recommended-content">
        <div className="recommended-heading">
          <div>
            <span className="section-eyebrow">가까이에서 나눠요</span>
            <h2 id="recommended-items-heading">추천 물품</h2>
          </div>
          <p>필요한 순간, 가까운 곳에서 빌려보세요.</p>
        </div>
        <div className="product-grid">
          {items.slice(0, 8).map((item) => (
            <ProductCard
              item={item}
              key={item.itemid}
              returnTo={returnTo}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

export default RecommendedItemsSection
