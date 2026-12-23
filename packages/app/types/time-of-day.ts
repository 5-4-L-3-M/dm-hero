import { LOOKS, lookFor } from './looks'

/** The time dial: steps through the day, shown on the party bar and the stream (see looks.ts) */
export type TimeOfDay = string
export const isTimeOfDay = (v: unknown): v is TimeOfDay => !!lookFor('times', v)
export const timesOfDay = () => LOOKS.times.filter(l => !l.hidden)
