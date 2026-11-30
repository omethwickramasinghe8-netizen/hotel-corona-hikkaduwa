import { addDays, differenceInCalendarDays, format, parseISO, startOfDay } from 'date-fns'

export const toISODate = (date: Date) => format(date, 'yyyy-MM-dd')

export const todayISO = () => toISODate(startOfDay(new Date()))

export const addNights = (date: string, nights: number) => toISODate(addDays(parseISO(date), nights))

export const nightsBetween = (checkIn: string, checkOut: string) => differenceInCalendarDays(parseISO(checkOut), parseISO(checkIn))

export const dateRange = (start: string, endExclusive: string) => {
  const dates: string[] = []
  let cursor = parseISO(start)
  const end = parseISO(endExclusive)
  while (cursor < end) {
    dates.push(toISODate(cursor))
    cursor = addDays(cursor, 1)
  }
  return dates
}

export const prettyDate = (date: string, options?: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', options ?? { day: 'numeric', month: 'short', year: 'numeric' }).format(parseISO(`${date}T12:00:00`))

export const defaultDates = () => {
  const checkIn = addDays(startOfDay(new Date()), 7)
  const checkOut = addDays(checkIn, 2)
  return { checkIn: toISODate(checkIn), checkOut: toISODate(checkOut) }
}
