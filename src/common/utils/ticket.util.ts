/**
 * Generates a ticket number in the format: CMP-YYYY-XXXXXX
 * e.g. CMP-2026-000001
 */
export function generateTicketNumber(sequence: number): string {
  const year = new Date().getFullYear();
  const padded = String(sequence).padStart(6, '0');
  return `CMP-${year}-${padded}`;
}
