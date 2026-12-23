import { recordOutsideChange } from '../utils/importSignal'

/**
 * Pages open in the app refresh themselves when something else saves a change
 * (Claude's connector, a script), so nobody has to press F5. A browser marks
 * its own requests with Sec-Fetch-Site; anything without it came from outside.
 */
export default defineEventHandler((event) => {
  if (event.method === 'GET' || event.method === 'HEAD' || event.method === 'OPTIONS') return
  if (!event.path.startsWith('/api/') || event.node.req.headers['sec-fetch-site']) return
  event.node.res.once('finish', () => {
    if (event.node.res.statusCode < 400) recordOutsideChange()
  })
})
