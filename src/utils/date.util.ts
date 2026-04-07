export function formatEpochToDate(epochSeconds: number, formatStr: string = 'MM/dd/yyyy'): string {
  try {
    const date = new Date(epochSeconds * 1000);
    if (isNaN(date.getTime())) return '';
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    const yyyy = date.getFullYear();
    return formatStr === 'MM/dd/yyyy' ? `${mm}/${dd}/${yyyy}` : `${yyyy}-${mm}-${dd}`;
  } catch {
    return '';
  }
}

export function getCurrentTimestamp(): string {
  return new Date().toISOString();
}

export function getCurrentDateForApi(): string {
  const date = new Date();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${mm}-${dd}-${yyyy}`;
}
