import { useSyncExternalStore } from 'react'
import type { ItemRecord, RentalPeriod } from '../types/item'
import { getRentalDays } from '../utils/rentalDays'

function getScopeKeys(userId: string | null) {
  const scope = encodeURIComponent(userId ?? 'guest')
  return {
    wishlist: `gakkai_wishlist:${scope}`,
    rentalPeriods: `gakkai_rental_periods:${scope}`,
  }
}

type RentalPeriodMap = Record<string, RentalPeriod>

type WishlistSnapshot = {
  ids: string[]
  rentalPeriods: RentalPeriodMap
  storageLimited: boolean
}

const emptySnapshot: WishlistSnapshot = {
  ids: [],
  rentalPeriods: {},
  storageLimited: false,
}
const snapshots = new Map<string, WishlistSnapshot>()
const initializedScopes = new Set<string>()
const listeners = new Map<string, Set<() => void>>()

function getScopeId(userId: string | null) {
  return userId ?? 'guest'
}

function getWishlistSnapshot(userId: string | null) {
  return snapshots.get(getScopeId(userId)) ?? emptySnapshot
}

function setWishlistSnapshot(
  userId: string | null,
  nextSnapshot: WishlistSnapshot,
) {
  snapshots.set(getScopeId(userId), nextSnapshot)
}

function notifyListeners(userId: string | null) {
  listeners.get(getScopeId(userId))?.forEach((listener) => listener())
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isRentalPeriod(value: unknown): value is RentalPeriod {
  return (
    isRecord(value) &&
    typeof value.startDate === 'string' &&
    typeof value.endDate === 'string' &&
    getRentalDays(value.startDate, value.endDate) !== null
  )
}

function writeWishlist(ids: string[], storageKeys: ReturnType<typeof getScopeKeys>) {
  try {
    window.localStorage.setItem(storageKeys.wishlist, JSON.stringify(ids))
    return false
  } catch {
    return true
  }
}

function writeRentalPeriods(
  periods: RentalPeriodMap,
  storageKeys: ReturnType<typeof getScopeKeys>,
) {
  try {
    window.localStorage.setItem(
      storageKeys.rentalPeriods,
      JSON.stringify(periods),
    )
    return false
  } catch {
    return true
  }
}

function persistSnapshot(
  ids: string[],
  rentalPeriods: RentalPeriodMap,
  storageKeys: ReturnType<typeof getScopeKeys>,
) {
  const wishlistWriteFailed = writeWishlist(ids, storageKeys)
  const rentalPeriodsWriteFailed = writeRentalPeriods(rentalPeriods, storageKeys)
  return wishlistWriteFailed || rentalPeriodsWriteFailed
}

function parseWishlist(value: string | null) {
  if (value === null) return { ids: [], corrupted: false }

  try {
    const parsed: unknown = JSON.parse(value)
    if (
      !Array.isArray(parsed) ||
      !parsed.every(
        (itemId) =>
          typeof itemId === 'string' && itemId.trim().length > 0,
      )
    ) {
      return { ids: [], corrupted: true }
    }

    return {
      ids: [...new Set(parsed.map((itemId: string) => itemId.toLowerCase()))],
      corrupted: false,
    }
  } catch {
    return { ids: [], corrupted: true }
  }
}

function parseRentalPeriods(value: string | null, ids: string[]) {
  if (value === null) return { rentalPeriods: {}, corrupted: false }

  try {
    const parsed: unknown = JSON.parse(value)
    if (!isRecord(parsed)) return { rentalPeriods: {}, corrupted: true }

    const rentalPeriods: RentalPeriodMap = {}
    for (const [storedId, period] of Object.entries(parsed)) {
      const itemId = storedId.toLowerCase()
      if (!ids.includes(itemId)) continue
      if (!isRentalPeriod(period)) {
        return { rentalPeriods: {}, corrupted: true }
      }
      rentalPeriods[itemId] = {
        startDate: period.startDate,
        endDate: period.endDate,
      }
    }

    return { rentalPeriods, corrupted: false }
  } catch {
    return { rentalPeriods: {}, corrupted: true }
  }
}

function initializeWishlist(userId: string | null) {
  const scopeId = getScopeId(userId)
  if (initializedScopes.has(scopeId)) return
  initializedScopes.add(scopeId)
  const storageKeys = getScopeKeys(userId)

  let storedWishlist: string | null
  let storedRentalPeriods: string | null
  try {
    storedWishlist = window.localStorage.getItem(storageKeys.wishlist)
    storedRentalPeriods = window.localStorage.getItem(storageKeys.rentalPeriods)
  } catch {
    setWishlistSnapshot(userId, {
      ids: [],
      rentalPeriods: {},
      storageLimited: true,
    })
    return
  }

  const parsedWishlist = parseWishlist(storedWishlist)
  const ids = parsedWishlist.ids
  const parsedRentalPeriods = parsedWishlist.corrupted
    ? { rentalPeriods: {}, corrupted: storedRentalPeriods !== null }
    : parseRentalPeriods(storedRentalPeriods, ids)
  const rentalPeriods = parsedRentalPeriods.rentalPeriods
  const normalizedWishlist = JSON.stringify(ids)
  const normalizedRentalPeriods = JSON.stringify(rentalPeriods)
  const shouldRepairWishlist =
    parsedWishlist.corrupted ||
    (storedWishlist !== null && normalizedWishlist !== storedWishlist) ||
    storedWishlist === null
  const shouldRepairRentalPeriods =
    parsedRentalPeriods.corrupted ||
    (storedRentalPeriods !== null &&
      normalizedRentalPeriods !== storedRentalPeriods) ||
    storedRentalPeriods === null

  let storageLimited = false
  if (shouldRepairWishlist) storageLimited = writeWishlist(ids, storageKeys)
  if (shouldRepairRentalPeriods) {
    storageLimited =
      writeRentalPeriods(rentalPeriods, storageKeys) || storageLimited
  }

  setWishlistSnapshot(userId, { ids, rentalPeriods, storageLimited })
}

function subscribeForUser(userId: string | null, listener: () => void) {
  const scopeId = getScopeId(userId)
  const scopeListeners = listeners.get(scopeId) ?? new Set<() => void>()
  scopeListeners.add(listener)
  listeners.set(scopeId, scopeListeners)
  initializeWishlist(userId)
  listener()
  return () => {
    scopeListeners.delete(listener)
    if (scopeListeners.size === 0) listeners.delete(scopeId)
  }
}

function getSnapshot(userId: string | null) {
  return getWishlistSnapshot(userId)
}

function getServerSnapshot(): WishlistSnapshot {
  return emptySnapshot
}

function addWishlistItem(
  itemId: string,
  availableItems: readonly ItemRecord[],
  rentalPeriod: RentalPeriod,
  userId: string | null,
) {
  const current = getWishlistSnapshot(userId)
  if (
    !availableItems.some((item) => item.itemid === itemId) ||
    current.ids.includes(itemId) ||
    getRentalDays(rentalPeriod.startDate, rentalPeriod.endDate) === null
  ) {
    return
  }

  const ids = [...current.ids, itemId]
  const rentalPeriods = { ...current.rentalPeriods, [itemId]: rentalPeriod }
  setWishlistSnapshot(userId, {
    ids,
    rentalPeriods,
    storageLimited: persistSnapshot(ids, rentalPeriods, getScopeKeys(userId)),
  })
  notifyListeners(userId)
}

function setWishlistRentalPeriod(
  itemId: string,
  rentalPeriod: RentalPeriod | null,
  userId: string | null,
) {
  const current = getWishlistSnapshot(userId)
  if (!current.ids.includes(itemId)) return

  const rentalPeriods = { ...current.rentalPeriods }
  if (
    rentalPeriod &&
    getRentalDays(rentalPeriod.startDate, rentalPeriod.endDate) !== null
  ) {
    rentalPeriods[itemId] = rentalPeriod
  } else {
    delete rentalPeriods[itemId]
  }

  setWishlistSnapshot(userId, {
    ...current,
    rentalPeriods,
    storageLimited: persistSnapshot(
      current.ids,
      rentalPeriods,
      getScopeKeys(userId),
    ),
  })
  notifyListeners(userId)
}

function removeWishlistItem(itemId: string, userId: string | null) {
  const current = getWishlistSnapshot(userId)
  if (!current.ids.includes(itemId)) return

  const ids = current.ids.filter((savedItemId) => savedItemId !== itemId)
  const rentalPeriods = { ...current.rentalPeriods }
  delete rentalPeriods[itemId]
  setWishlistSnapshot(userId, {
    ids,
    rentalPeriods,
    storageLimited: persistSnapshot(ids, rentalPeriods, getScopeKeys(userId)),
  })
  notifyListeners(userId)
}

export function useWishlist(userId: string | null = null) {
  const wishlist = useSyncExternalStore(
    (listener) => subscribeForUser(userId, listener),
    () => getSnapshot(userId),
    getServerSnapshot,
  )

  return {
    wishlistIds: wishlist.ids,
    rentalPeriods: wishlist.rentalPeriods,
    storageLimited: wishlist.storageLimited,
    addWishlistItem: (
      itemId: string,
      availableItems: readonly ItemRecord[],
      rentalPeriod: RentalPeriod,
    ) => addWishlistItem(itemId, availableItems, rentalPeriod, userId),
    setWishlistRentalPeriod: (
      itemId: string,
      rentalPeriod: RentalPeriod | null,
    ) => setWishlistRentalPeriod(itemId, rentalPeriod, userId),
    removeWishlistItem: (itemId: string) =>
      removeWishlistItem(itemId, userId),
  }
}
