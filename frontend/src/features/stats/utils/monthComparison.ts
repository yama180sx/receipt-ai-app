export function previousYearMonth(month: string): string {
  const [year, number] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, number - 2, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function compareMonthlyTotals(current: number, previous: number) {
  const difference = current - previous;
  return {
    difference,
    // 前月が0円以下の場合、支出の増減率として扱わない。
    percentage: previous <= 0 ? null : Math.round((difference / previous) * 1000) / 10,
  };
}
