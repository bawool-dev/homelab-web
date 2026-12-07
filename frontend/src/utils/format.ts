export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

export function formatYearMonth(date: string | null | undefined): string {
  if (!date) return '';
  return date.slice(0, 7).replace('-', '.');
}

export function formatPeriod(startDate: string | null, endDate: string | null): string {
  if (!startDate && !endDate) return '';
  const start = startDate ? formatYearMonth(startDate) : '';
  const end = endDate ? formatYearMonth(endDate) : '진행 중';
  return start ? `${start} ~ ${end}` : end;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
