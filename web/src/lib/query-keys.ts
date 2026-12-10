/** Cache keys shared by every screen that reads or writes these resources. */
export const queryKeys = {
  catalog: ["catalog"] as const,
  vehicle: ["vehicle"] as const,
  health: ["health"] as const,
  records: ["service-records"] as const,
  componentHistory: ["component-history"] as const,
  costs: ["costs"] as const,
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
