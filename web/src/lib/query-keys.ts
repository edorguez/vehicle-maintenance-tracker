/** Cache keys shared by every screen that reads or writes these resources. */
export const queryKeys = {
  catalog: ["catalog"] as const,
  vehicle: ["vehicle"] as const,
  health: ["health"] as const,
  records: ["service-records"] as const,
  componentHistory: ["component-history"] as const,
  costs: ["costs"] as const,
  renewals: ["renewals"] as const,
};

/**
 * A record mutation can move the odometer and every derived view with it, so
 * these are invalidated together after a create or an update.
 */
export const RECORD_MUTATION_KEYS = [
  queryKeys.records,
  queryKeys.health,
  queryKeys.vehicle,
  queryKeys.componentHistory,
  queryKeys.costs,
] as const;

/**
 * A renewal never changes a component status, but it does enter and leave the
 * Needs attention list, so health is read again after every renewal mutation.
 */
export const RENEWAL_MUTATION_KEYS = [queryKeys.renewals, queryKeys.health] as const;
