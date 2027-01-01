const tz = "Asia/Kolkata";
export const clock = (d: string | Date) => new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: tz }).format(new Date(d));
export const weekday = (d: string | Date) => new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: tz }).format(new Date(d));
export const dayMonth = (d: string | Date) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: tz }).format(new Date(d));
export const hourIST = (d: Date) => Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: tz }).format(d));
