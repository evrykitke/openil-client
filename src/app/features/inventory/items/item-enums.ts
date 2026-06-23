/** Item enums mirrored from the backend. */
export const ITEM_TYPES = [
  { label: 'Finished good', value: 'FinishedGood' },
  { label: 'Raw material', value: 'RawMaterial' },
  { label: 'Work in progress', value: 'WorkInProgress' },
  { label: 'Consumable', value: 'Consumable' },
  { label: 'Service', value: 'Service' },
  { label: 'Asset', value: 'Asset' },
];

export const COSTING_METHODS = [
  { label: 'Weighted average', value: 'WeightedAverage' },
  { label: 'FIFO', value: 'FIFO' },
  { label: 'Standard cost', value: 'StandardCost' },
];

export const TRACKING_METHODS = [
  { label: 'None', value: 'None' },
  { label: 'Batch / lot', value: 'BatchLot' },
  { label: 'Serial number', value: 'SerialNumber' },
  { label: 'Both (batch + serial)', value: 'Both' },
];

export const VALUATION_METHODS = [
  { label: 'Perpetual', value: 'Perpetual' },
  { label: 'Periodic', value: 'Periodic' },
];
