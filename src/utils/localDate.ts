/** `YYYY-MM-DD` in the device's time zone; `toISOString()` would give the UTC day. */
export function toLocalDateString(date: Date): string {
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
