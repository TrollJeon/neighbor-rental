import { useSyncExternalStore } from 'react'
import type { ItemRecord, RentalPeriod } from '../types/item'
import { getRentalDays } from '../utils/rentalDays'

const WISHLIST_STORAGE_KEY = 'gakkai_wishlist'
const RENTAL_PERIOD_STORAGE_KEY = 'gakkai_rental_periods'

type RentalPeriodMap = Record<string, RentalPeriod>

type WishlistSnapshot = {
  ids: string[]
  rentalPeriods: RentalPeriodMap
  storageLimited: boolean
}

let snapshot: WishlistSnapshot = {
  ids: [],
  rentalPeriods: {},
  storageLimited: false,
}
const serverSnapshot: WishlistSnapshot = {
  ids: [],
  rentalPeriods: {},
  storageLimited: false,
}
let isInitialized = false
const listeners = new Set<() => void>()

function notifyListeners() {
  listeners.forEach((listener) => listener())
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

function writeWishlist(ids: string[]) {
  try {
    window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(ids))
    return false
  } catch {
    return true
  }
}

function writeRentalPeriods(periods: RentalPeriodMap) {
  try {
    window.localStorage.setItem(
      RENTAL_PERIOD_STORAGE_KEY,
      JSON.stringify(periods),
    )
    return false
  } catch {
    return true
  }
}

function persistSnapshot(ids: string[], rentalPeriods: RentalPeriodMap) {
  const wishlistWriteFailed = writeWishlist(ids)
  const rentalPeriodsWriteFailed = writeRentalPeriods(rentalPeriods)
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

function initializeWishlist() {
  if (isInitialized) return
  isInitialized = true

  let storedWishlist: string | null
  let storedRentalPeriods: string | null
  try {
    storedWishlist = window.localStorage.getItem(WISHLIST_STORAGE_KEY)
    storedRentalPeriods = window.localStorage.getItem(RENTAL_PERIOD_STORAGE_KEY)
  } catch {
    snapshot = { ids: [], rentalPeriods: {}, storageLimited: true }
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
    (storedWishlist !== null && normalizedWishlist !== storedWishlist)
  const shouldRepairRentalPeriods =
    parsedRentalPeriods.corrupted ||
    (storedRentalPeriods !== null &&
      normalizedRentalPeriods !== storedRentalPeriods)

  let storageLimited = false
  if (shouldRepairWishlist) storageLimited = writeWishlist(ids)
  if (shouldRepairRentalPeriods) {
    storageLimited = writeRentalPeriods(rentalPeriods) || storageLimited
  }

  snapshot = { ids, rentalPeriods, storageLimited }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  initializeWishlist()
  listener()
  return () => listeners.delete(listener)
}

function getSnapshot() {
  return snapshot
}

function getServerSnapshot(): WishlistSnapshot {
  return serverSnapshot
}

function addWishlistItem(
  itemId: string,
  availableItems: readonly ItemRecord[],
  rentalPeriod: RentalPeriod,
) {
  if (
    !availableItems.some((item) => item.itemid === itemId) ||
    snapshot.ids.includes(itemId) ||
    getRentalDays(rentalPeriod.startDate, rentalPeriod.endDate) === null
  ) {
    return
  }

  const ids = [...snapshot.ids, itemId]
  const rentalPeriods = { ...snapshot.rentalPeriods, [itemId]: rentalPeriod }
  snapshot = {
    ids,
    rentalPeriods,
    storageLimited: persistSnapshot(ids, rentalPeriods),
  }
  notifyListeners()
}

function setWishlistRentalPeriod(
  itemId: string,
  rentalPeriod: RentalPeriod | null,
) {
  if (!snapshot.ids.includes(itemId)) return

  const rentalPeriods = { ...snapshot.rentalPeriods }
  if (
    rentalPeriod &&
    getRentalDays(rentalPeriod.startDate, rentalPeriod.endDate) !== null
  ) {
    rentalPeriods[itemId] = rentalPeriod
  } else {
    delete rentalPeriods[itemId]
  }

  snapshot = {
    ...snapshot,
    rentalPeriods,
    storageLimited: persistSnapshot(snapshot.ids, rentalPeriods),
  }
  notifyListeners()
}

function removeWishlistItem(itemId: string) {
  if (!snapshot.ids.includes(itemId)) return

  const ids = snapshot.ids.filter((savedItemId) => savedItemId !== itemId)
  const rentalPeriods = { ...snapshot.rentalPeriods }
  delete rentalPeriods[itemId]
  snapshot = {
    ids,
    rentalPeriods,
    storageLimited: persistSnapshot(ids, rentalPeriods),
  }
  notifyListeners()
}

export function useWishlist() {
  const wishlist = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  )

  return {
    wishlistIds: wishlist.ids,
    rentalPeriods: wishlist.rentalPeriods,
    storageLimited: wishlist.storageLimited,
    addWishlistItem,
    setWishlistRentalPeriod,
    removeWishlistItem,
  }
}
