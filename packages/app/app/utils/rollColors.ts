/** Low results are blue, high ones gold, the rest in between: a scale, not good and bad */
export const stepColor = (height: number) => `color-mix(in oklch, #5a8fe0, #e6b437 ${Math.round(height * 100)}%)`
export const TRUTH_COLORS = { true: '#3fa777', half: '#d19a2a', false: '#d9534f', flavor: '#4f8fe0' }
