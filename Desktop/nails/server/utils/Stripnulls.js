// Drop null columns so the API output matches the shape the client expects.
export const stripNulls = (row) => Object.fromEntries(Object.entries(row).filter(([, v]) => v != null))