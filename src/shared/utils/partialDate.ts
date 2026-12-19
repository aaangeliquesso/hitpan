export function formatPartialDate(
  year: number | string,
  month?: number | string | null,
  day?: number | string | null,
): string {
  const parsedYear = Number(year);
  if (!Number.isInteger(parsedYear)) return '';

  const parsedMonth = month === null || month === undefined || month === ''
    ? undefined
    : Number(month);
  const parsedDay = day === null || day === undefined || day === ''
    ? undefined
    : Number(day);

  if (
    parsedMonth !== undefined &&
    (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12)
  ) {
    return String(parsedYear);
  }

  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  if (parsedMonth === undefined) return String(parsedYear);

  if (
    parsedDay !== undefined &&
    (!Number.isInteger(parsedDay) || parsedDay < 1)
  ) {
    return `${monthNames[parsedMonth - 1]} ${parsedYear}`;
  }

  if (parsedDay !== undefined) {
    return `${monthNames[parsedMonth - 1]} ${parsedDay}, ${parsedYear}`;
  }

  return `${monthNames[parsedMonth - 1]} ${parsedYear}`;
}

export function partialDateFromAcquiredOn(value?: string | null): {
  year: number;
  month?: number;
  day?: number;
} | null {
  if (!value) return null;
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = match[2] ? Number(match[2]) : undefined;
  const day = match[3] ? Number(match[3]) : undefined;
  return {
    year,
    ...(month ? { month } : {}),
    ...(day ? { day } : {}),
  };
}
