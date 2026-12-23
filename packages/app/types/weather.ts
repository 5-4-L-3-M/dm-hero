/** Every kind of weather the calendar knows, with its icon */
export const WEATHER_ICONS = {
  sunny: 'mdi-weather-sunny',
  partlyCloudy: 'mdi-weather-partly-cloudy',
  cloudy: 'mdi-weather-cloudy',
  rain: 'mdi-weather-rainy',
  heavyRain: 'mdi-weather-pouring',
  thunderstorm: 'mdi-weather-lightning-rainy',
  snow: 'mdi-weather-snowy',
  heavySnow: 'mdi-weather-snowy-heavy',
  fog: 'mdi-weather-fog',
  windy: 'mdi-weather-windy',
  hail: 'mdi-weather-hail',
} as const
export type WeatherType = keyof typeof WEATHER_ICONS
export const WEATHER_TYPES = Object.keys(WEATHER_ICONS) as WeatherType[]
export const isWeatherType = (v: unknown): v is WeatherType => typeof v === 'string' && Object.hasOwn(WEATHER_ICONS, v)
