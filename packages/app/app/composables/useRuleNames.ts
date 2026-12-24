import { buildRuleNames, type RuleNames } from '~/utils/rules'

let shared: ComputedRef<RuleNames> | null = null

/** Every spell and ability name, worked out once for the whole app */
export function useRuleNames(): ComputedRef<RuleNames> {
  if (import.meta.server) return computed(() => ({ match: null, find: new Map() }))
  shared ??= effectScope(true).run(() => {
    const rules = useRulesStore()
    return computed(() => buildRuleNames(rules.index))
  })!
  return shared
}
