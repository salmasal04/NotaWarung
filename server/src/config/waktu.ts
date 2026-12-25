// Batas hari mengikuti zona waktu Asia/Jakarta (UTC+7, tanpa DST).
export function jakartaDateString(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

export function jakartaDayBounds(dateStr: string): { mulai: Date; akhir: Date } {
  return {
    mulai: new Date(`${dateStr}T00:00:00.000+07:00`),
    akhir: new Date(`${dateStr}T23:59:59.999+07:00`)
  };
}

export function jakartaDateTimeString(date: Date): string {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });
  const bagian = Object.fromEntries(
    formatter.formatToParts(date).map((p) => [p.type, p.value])
  );
  return `${bagian.year}-${bagian.month}-${bagian.day} ${bagian.hour}:${bagian.minute}:${bagian.second}`;
}

export function todayJakarta(): string {
  return jakartaDateString(new Date());
}

export function tanggalValid(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const tanggal = new Date(`${dateStr}T00:00:00.000+07:00`);
  return !Number.isNaN(tanggal.getTime()) && jakartaDateString(tanggal) === dateStr;
}
