import { Link } from 'react-router-dom'
import type { ItemRecord, LoadStatus } from '../types/item'
import { useAuth } from '../hooks/useAuth'
import DataStateNotice from './DataStateNotice'
import ProductCard from './ProductCard'

type MyItemsPageProps = {
  status: LoadStatus
  items: ItemRecord[]
  onRetry: () => void
}

function MyItemsPage({ status, items, onRetry }: MyItemsPageProps) {
  const { session, isLoading } = useAuth()
  const ownedItems = session
    ? items.filter(
        (item) =>
          item.owner_id?.toLowerCase() === session.user.id.toLowerCase(),
      )
    : []

  return (
    <main className="my-items-page">
      <section className="my-items-content" aria-labelledby="my-items-heading">
        <div className="my-items-heading">
          <span className="section-eyebrow">내가 등록한 물품</span>
          <h1 id="my-items-heading">내 물품</h1>
          <p>등록한 물품 {ownedItems.length}개</p>
        </div>

        {isLoading ? (
          <p className="my-items-state" role="status">
            로그인 상태를 확인하고 있습니다.
          </p>
        ) : !session ? (
          <div className="my-items-state">
            <p>로그인 후 내가 등록한 물품을 확인할 수 있습니다.</p>
            <Link
              className="rental-primary-link"
              to="/login"
              state={{ from: '/my-items' }}
            >
              로그인하기
            </Link>
          </div>
        ) : status !== 'success' ? (
          <DataStateNotice status={status} onRetry={onRetry} />
        ) : ownedItems.length > 0 ? (
          <div className="product-grid my-items-grid">
            {ownedItems.map((item) => (
              <ProductCard
                item={item}
                key={item.itemid}
                returnTo="/my-items"
              />
            ))}
          </div>
        ) : (
          <div className="my-items-state">
            <p>아직 등록한 물품이 없습니다.</p>
            <Link className="rental-primary-link" to="/items/new">
              물품 등록하기
            </Link>
          </div>
        )}
      </section>
    </main>
  )
}

export default MyItemsPage
