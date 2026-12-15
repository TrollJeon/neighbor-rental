export function validateRentalDays(value: unknown): number | null {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 30
  ) {
    return null
  }

  return value
}

function getUtcDayNumber(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null

  const [, yearText, monthText, dayText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const date = new Date(Date.UTC(year, month - 1, day))

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }

  return Math.floor(date.getTime() / 86_400_000)
}

export function getRentalDays(startDate: string, endDate: string): number | null {
  const start = getUtcDayNumber(startDate)
  const end = getUtcDayNumber(endDate)
  if (start === null || end === null || end < start) return null

  return validateRentalDays(end - start + 1)
}

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDaysToDate(dateString: string, days: number): string {
  const dayNumber = getUtcDayNumber(dateString)
  if (dayNumber === null) return ''

  return new Date((dayNumber + days) * 86_400_000)
    .toISOString()
    .slice(0, 10)
}

export function formatRentalPeriod(
  startDate: string,
  endDate: string,
): string | null {
  if (getRentalDays(startDate, endDate) === null) return null

  const formatDate = (value: string) => {
    const [year, month, day] = value.split('-').map(Number)
    return new Date(year, month - 1, day).toLocaleDateString('ko-KR')
  }

  return `${formatDate(startDate)} ~ ${formatDate(endDate)}`
}
