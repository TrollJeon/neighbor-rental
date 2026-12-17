import { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import Footer from './components/Footer'
import Header from './components/Header'
import HeroSection from './components/HeroSection'
import ItemDetailPage from './components/ItemDetailPage'
import ItemSearchSection from './components/ItemSearchSection'
import NeighborhoodItemsSection from './components/NeighborhoodItemsSection'
import RecommendedItemsSection from './components/RecommendedItemsSection'
import DataStateNotice from './components/DataStateNotice'
import AuthPage from './components/AuthPage'
import WishlistPage from './components/WishlistPage'
import NewItemPage from './components/NewItemPage'
import { AuthProvider } from './contexts/AuthContext'
import { loadItems, withDistanceTestData } from './data/items'
import { useWishlist } from './hooks/useWishlist'
import {
  distanceOptions,
  itemCategories,
  type CategoryFilter,
  type ItemRecord,
  type LoadStatus,
  type RentalPeriod,
} from './types/item'
import './App.css'

type PageDataProps = {
  status: LoadStatus
  items: ItemRecord[]
  onRetry: () => void
}

function initialSearchQuery() {
  const params = new URLSearchParams(window.location.search)
  return params.get('keyword') ?? params.get('q') ?? ''
}

function initialCategory(): CategoryFilter {
  const params = new URLSearchParams(window.location.search)
  const categoryId = params.get('category_id')
  const selectedCategory = itemCategories.find(
    (category) => category.id === categoryId,
  )
  if (selectedCategory) return selectedCategory.id

  const legacyCategory = params.get('category')
  return itemCategories.find((category) => category.label === legacyCategory)
    ?.id ?? 'ALL'
}

function initialMaxDistance() {
  const distance = new URLSearchParams(window.location.search).get('distance')
  return distanceOptions.find((option) => option === distance) ?? '1'
}

function HomePage({ status, items, onRetry }: PageDataProps) {
  const location = useLocation()
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery)
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>(initialCategory)
  const [maxDistance, setMaxDistance] = useState(initialMaxDistance)

  useEffect(() => {
    const url = new URL(window.location.href)

    if (searchQuery) {
      url.searchParams.set('keyword', searchQuery)
    } else {
      url.searchParams.delete('keyword')
    }
    url.searchParams.delete('q')

    if (selectedCategory !== 'ALL') {
      url.searchParams.set('category_id', selectedCategory)
    } else {
      url.searchParams.delete('category_id')
    }
    url.searchParams.delete('category')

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

  const browsableItems = withDistanceTestData(items)
  const locationState: unknown = location.state
  const registrationSuccess =
    typeof locationState === 'object' &&
    locationState !== null &&
    'registrationSuccess' in locationState &&
    typeof locationState.registrationSuccess === 'string'
      ? locationState.registrationSuccess
      : null
  const normalizedSearchQuery = searchQuery.trim().toLocaleLowerCase()
  const filteredItems = browsableItems.filter(
    (item) =>
      `${item.item_name} ${item.description}`
        .toLocaleLowerCase()
        .includes(normalizedSearchQuery) &&
      (selectedCategory === 'ALL' || item.category_id === selectedCategory) &&
      (item.distanceKm === undefined ||
        item.distanceKm <= Number(maxDistance)),
  )
  const returnParams = new URLSearchParams()
  if (searchQuery) returnParams.set('keyword', searchQuery)
  if (selectedCategory !== 'ALL') {
    returnParams.set('category_id', selectedCategory)
  }
  if (maxDistance !== '1') returnParams.set('distance', maxDistance)
  const returnQuery = returnParams.toString()
  const returnTo = `/${returnQuery ? `?${returnQuery}` : ''}#items`

  return (
    <main>
      <HeroSection />
      {registrationSuccess && (
        <p className="registration-success" role="status">
          {registrationSuccess}
        </p>
      )}
      {status !== 'success' ? (
        <section className="item-search-section">
          <div className="item-search-content">
            <DataStateNotice status={status} onRetry={onRetry} />
          </div>
        </section>
      ) : (
        <>
          <RecommendedItemsSection
            items={browsableItems}
            returnTo={returnTo}
          />
          <ItemSearchSection
            searchQuery={searchQuery}
            selectedCategory={selectedCategory}
            maxDistance={maxDistance}
            onSearchQueryChange={setSearchQuery}
            onSearchSubmit={() => setSearchQuery((query) => query.trim())}
            onCategoryChange={setSelectedCategory}
            onDistanceChange={setMaxDistance}
            onReset={() => {
              setSearchQuery('')
              setSelectedCategory('ALL')
              setMaxDistance('5')
            }}
          />
          <NeighborhoodItemsSection
            items={filteredItems}
            returnTo={returnTo}
          />
        </>
      )}
    </main>
  )
}

function ScrollToHash({ status }: { status: LoadStatus }) {
  const { hash, pathname } = useLocation()

  useEffect(() => {
    if (!hash) return

    const frame = window.requestAnimationFrame(() => {
      document.getElementById(hash.slice(1))?.scrollIntoView()
    })

    return () => window.cancelAnimationFrame(frame)
  }, [hash, pathname, status])

  return null
}

function App() {
  const [items, setItems] = useState<ItemRecord[]>([])
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [retryCount, setRetryCount] = useState(0)
  const {
    wishlistIds,
    rentalPeriods,
    storageLimited,
    addWishlistItem,
    setWishlistRentalPeriod,
    removeWishlistItem,
  } = useWishlist()

  useEffect(() => {
    const controller = new AbortController()

    loadItems(controller.signal)
      .then((loadedItems) => {
        if (controller.signal.aborted) return
        setItems(loadedItems)
        setStatus('success')
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStatus('error')
        }
      })

    return () => controller.abort()
  }, [retryCount])

  const retryLoading = () => {
    setStatus('loading')
    setRetryCount((count) => count + 1)
  }

  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollToHash status={status} />
        <Header wishlistCount={wishlistIds.length} />
        <Routes>
          <Route
            path="/"
            element={
              <HomePage
                status={status}
                items={items}
                onRetry={retryLoading}
              />
            }
          />
          <Route
            path="/items/:itemId"
            element={
              <ItemDetailPage
                status={status}
                items={items}
                onRetry={retryLoading}
                wishlistIds={wishlistIds}
                rentalPeriods={rentalPeriods}
                storageLimited={storageLimited}
                onAddToWishlist={(itemId, rentalPeriod: RentalPeriod) =>
                  addWishlistItem(itemId, items, rentalPeriod)
                }
                onSaveRentalPeriod={(itemId, rentalPeriod) =>
                  setWishlistRentalPeriod(itemId, rentalPeriod)
                }
                onRemoveFromWishlist={removeWishlistItem}
              />
            }
          />
          <Route
            path="/items/new"
            element={<NewItemPage onItemCreated={retryLoading} />}
          />
          <Route
            path="/wishlist"
            element={
              <WishlistPage
                status={status}
                items={items}
                wishlistIds={wishlistIds}
                rentalPeriods={rentalPeriods}
                storageLimited={storageLimited}
                onRemoveFromWishlist={removeWishlistItem}
                onRetry={retryLoading}
              />
            }
          />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Footer />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
