import { Link } from 'react-router-dom'
import {
  categoryLabels,
  conditionClassNames,
  type BrowsableItem,
} from '../types/item'
import { formatDistance, formatPrice } from '../data/items'
import ItemImage from './ItemImage'

type ProductCardProps = {
  item: BrowsableItem
  returnTo: string
}

function ProductCard({ item, returnTo }: ProductCardProps) {
  return (
    <article className="product-card">
      <Link
        className="product-card-link"
        to={`/items/${encodeURIComponent(item.itemid)}`}
        state={{ returnTo }}
      >
        <ItemImage
          key={item.itemid}
          className="product-image"
          src={item.image_url}
          alt={`${item.item_name} 대표 이미지`}
        />
        <div className="product-card-content">
          <div className="product-meta">
            <span className="product-category">
              {categoryLabels[item.category_id]}
            </span>
            <span
              className={`condition-badge condition-${conditionClassNames[item.condition]}`}
            >
              {item.condition}
            </span>
            {item.is_rented && (
              <span className="rental-status-badge rental-status-rented">
                대여중
              </span>
            )}
            {item.distanceKm !== undefined && (
              <span className="product-distance">
                {formatDistance(item.distanceKm)}
              </span>
            )}
          </div>
          <h3>{item.item_name}</h3>
          <p className="product-description">{item.description}</p>
          <div className="product-card-footer">
            <p className="product-price">{formatPrice(item.daily_price)} / 일</p>
            <span className="product-card-action">상세 보기</span>
          </div>
        </div>
      </Link>
    </article>
  )
}

export default ProductCard
