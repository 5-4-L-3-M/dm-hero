import { LOOKS, lookFor } from './looks'

/** Every kind of weather there is right now, with the DM's own (see looks.ts) */
export const isWeatherType = (v: unknown): v is string => !!lookFor('weather', v)
export const weatherTypes = () => LOOKS.weather.filter(l => !l.hidden)
