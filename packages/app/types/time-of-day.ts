/** The time dial: six steps through the day, shown on the party bar and the stream */
export const TIMES_OF_DAY = ['dawn', 'morning', 'midday', 'afternoon', 'dusk', 'night'] as const
export type TimeOfDay = typeof TIMES_OF_DAY[number]

export const TIME_ICONS: Record<TimeOfDay, string> = {
  dawn: 'mdi-weather-sunset-up',
  morning: 'mdi-white-balance-sunny',
  midday: 'mdi-weather-sunny',
  afternoon: 'mdi-sun-angle-outline',
  dusk: 'mdi-weather-sunset-down',
  night: 'mdi-weather-night',
}

export const isTimeOfDay = (v: unknown): v is TimeOfDay => (TIMES_OF_DAY as readonly unknown[]).includes(v)
