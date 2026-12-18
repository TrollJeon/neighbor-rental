import { describe, expect, it } from 'vitest'
import {
  getRentalDays,
  validateRentalDays,
} from '../../src/utils/rentalDays'

describe('대여 기간 계산', () => {
  it('[CI-DETAIL-002][TC-DETAIL-003~007,012~014] 유효한 1~30일 경계만 계산한다', () => {
    expect(validateRentalDays(1)).toBe(1)
    expect(validateRentalDays(3)).toBe(3)
    expect(validateRentalDays(5)).toBe(5)
    expect(validateRentalDays(30)).toBe(30)
    for (const value of [0, -1, 31, 1.5, '3', '', null]) {
      expect(validateRentalDays(value)).toBeNull()
    }

    expect(getRentalDays('2026-12-18', '2026-12-18')).toBe(1)
    expect(getRentalDays('2026-12-18', '2026-12-20')).toBe(3)
    expect(getRentalDays('2026-12-18', '2027-01-16')).toBe(30)
    expect(getRentalDays('2026-12-20', '2026-12-18')).toBeNull()
    expect(getRentalDays('2026-12-18', '2027-01-17')).toBeNull()
    expect(getRentalDays('', '')).toBeNull()
  })
})
