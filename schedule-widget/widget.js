const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);

// Departure board: deep navy, white ink, amber time tags.
const AMBER = "#FCA311", NAVY = "#14213D";
const { ground, well, ink, gray, t, second, round, root: base } = system({ ground: { light: NAVY, dark: "#0B1220" }, well: { light: "#1D2F55", dark: "#16213A" }, ink: "#FFFFFF", gray: "#FFFFFFB3", accent: AMBER, muted: "#FFFFFF8C" });
const EVERY = 30, LATE = (EVERY - 1) * 60000, TEN = 600000, HOUR = 3600000, LEFT = { maxWidth: "infinity", frameAlign: "leading" }, P = { privacy: true };
const CALL = /^https:\/\/(meet\.google\.com\/[a-z]+-[a-z]+-[a-z]+|zoom\.us\/j\/\d+)(\?|$)/, EVENT = /^https:\/\/www\.google\.com\/calendar\/event\?/, safe = (u, form) => (typeof u === "string" && form.test(u) && !/[\\\s]/.test(u) ? u : "");
// Meetings and events from mail (flights, bookings). No focus time, out of office or all-day events.
const rowsOf = ({ data: d }) => { if (d && d.timeZone && d.events === undefined && !d.nextPageToken) return [];
  if (!d || !Array.isArray(d.events)) throw new Error("list_events gave another shape");
  return d.events.filter(e => e && e.status !== "cancelled" && /^(default|from_gmail)$/i.test(e.eventType || "default") && !e.attendees?.some?.(p => p?.self && p.responseStatus === "declined"))
    .map(e => ({ title: String(e.summary || "Busy").slice(0, 120), place: String(e.location || "").slice(0, 80), a: Date.parse(e.start?.dateTime), b: Date.parse(e.end?.dateTime), join: safe(e.hangoutLink || e.conferenceUrl, CALL), open: safe(e.htmlLink, EVENT) }))
    .filter(e => e.b > e.a).sort((x, y) => x.a - y.a); };
const pick = (list, now) => { const on = list.findLast(e => e.a <= now && e.b > now), next = list.find(e => e.a > now); return on && !(next && next.a - now <= TEN && now - on.a >= TEN) ? on : next; };
// A day number as the local midnight that the tool takes: "2026-12-19T00:00:00".
const isoOfDay = d => new Date(d * DAY).toISOString().slice(0, 10) + "T00:00:00";

const view = ctx => {
  const s = ctx.state, now = ctx.now, zone = ctx.timeZone, day = x => dayOf(x, zone), today = day(now);
  // Each widget keeps its own day: today, or tomorrow after "Next day". After midnight it is today again.
  const next = (s.days?.[ctx.family] ?? 0) > today, shown = next ? today + 1 : today, word = next ? "tomorrow" : "today";
  const todays = s.events.filter(e => (next ? day(e.a) === shown : day(e.a) <= today)), it = pick(todays, now);
  const clock = formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: zone });
  const hm = x => clock.format(new Date(x)), wd = e => sayDay(day(e.a), ctx.locale, { weekday: "short" });
  const rows = it ? [it, ...todays.filter(e => e.b > now && e !== it)] : [];
  const when = e => (e.a <= now ? "Now" : hm(e.a));
  const mins = e => { const m = Math.round((e.b - e.a) / 60000); return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : ""); };
  const meta = e => [day(e.a) !== shown && e.a > now ? wd(e) : "", e.a <= now ? "to " + hm(e.b) : mins(e)].filter(Boolean).join(" · ");
  return { s, now, today, shown, next, word, it, rows, hm, wd, when, meta, day, zone };
};

const tag = (word, next, o = {}) => Text(word, { font: 13, weight: "bold", monospacedDigit: true, color: next ? NAVY : AMBER, background: next ? AMBER : "clear", border: next ? undefined : { color: AMBER, width: 2 }, cornerRadius: 8, width: 72, height: 28, lineLimit: 1, minScale: 0.8, ...P, ...o });

widget = {
  layout: 2,
  initialState: { events: [], more: false, at: 0, days: {} }, refreshMinutes: EVERY,
  leftOut: { small: ["refresh", "nextDay"] },
  async load(ctx) {
    const r = await connector.call("list_events", { calendarId: "primary", startTime: isoOfDay(dayOf(ctx.now, ctx.timeZone)), endTime: isoOfDay(dayOf(ctx.now, ctx.timeZone) + 2), timeZone: ctx.timeZone, orderBy: "startTime", pageSize: 25 }), ahead = rowsOf(r).filter(e => e.b > ctx.now);
    ctx.state.events = ahead.slice(0, 20); ctx.state.more = ahead.length > 20 || !!r.data?.nextPageToken; ctx.state.at = ctx.now;
  },
  timeline(ctx) { const at = ctx.state.events.filter(e => e.b > ctx.now).slice(0, 4).flatMap(e => [e.a - HOUR, e.a - TEN, e.a, e.a + TEN, e.b]);
    return [...new Set([...at, new Date(ctx.now).setHours(24, 0, 1), ctx.loadError ? ctx.state.at + LATE + 1000 : 0])].filter(x => x > ctx.now).sort((x, y) => x - y).slice(0, 20).map(at => ({ at, state: {} })); },
  relevantNow(ctx) { return ctx.state.events.some(e => ctx.now >= e.a - TEN && ctx.now < e.a + TEN); },
  actions: {
    async refresh(ctx) { await widget.load(ctx); },
    async nextDay(ctx) { const today = dayOf(ctx.now, ctx.timeZone), d = ctx.state.days ?? {}; ctx.state.days = { ...d, [ctx.family]: d[ctx.family] > today ? today : today + 1 }; },
  },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    const f = ctx.family, small = f === "small", v = view(ctx), { s, now, it, rows, hm, when, meta, next, word } = v;
    const again = side => round("arrow-clockwise", "Refresh", "refresh", {}, { frameAlign: side });
    const turn = () => round(next ? "arrow-left" : "arrow-right", next ? "Back to today" : "Next day", "nextDay", {});
    const controls = HStack({ spacing: 8, height: 32 }, turn(), again("trailing"));
    if (!it) { const [big, note] = s.more || (ctx.loadError && now - s.at > LATE) ? ["No events now", "Not loaded"] : !s.at ? ["Opening", "Today's schedule"] : next ? ["Free day", "Nothing tomorrow"] : ["All clear", "Nothing more today"];
      // The day and refresh buttons stand where the list has them, so a second tap finds them.
      const pad = small ? {} : { padding: { top: f === "extraLarge" ? 4 : 0, bottom: 4, horizontal: 4 } };
      return VStack({ ...base, ...pad, align: "leading", spacing: 2 }, HStack({ align: "top", maxWidth: "infinity" }, Icon("airplane-takeoff", { font: 20, color: AMBER, width: 36, height: 36, background: well, cornerRadius: 12, label: "Schedule", padding: { top: small ? 0 : 4 } }), Spacer(), small ? null : HStack({ padding: { top: f === "extraLarge" ? 120 : 0 } }, controls)), Spacer(),
        second(note, 15, { lineLimit: 2 }), t(big, small ? 17 : 28, "bold", { lineLimit: 2 })); }
    const soon = it.a > now && it.a - now <= HOUR;
    const live = (font, o = {}) => it.a <= now ? second("Now · to " + hm(it.b), font, { ...P, ...o })
      : soon ? HStack({ spacing: 4, ...LEFT, ...o }, second("Starts in", font, { fixedSize: true }), Text({ date: it.a, style: "timer" }, { font, color: gray, lineLimit: 1, monospacedDigit: true, fixedSize: true, ...P }), Spacer({ minLength: 0 }))
      : second(meta(it), font, { ...P, lineLimit: 2, ...o });
    const go = (e, font, o) => { const url = e.join || e.open; return url ? Link(url, HStack({ background: ink, clip: "capsule", ...o }, t(e.join ? "Join" : "Open", font, "semibold", { color: ground, fixedSize: true }))) : null; };
    const head = word => Header({ height: 32, padding: { trailing: small ? 0 : 72 } }, t(word, small ? 15 : 17, "semibold", { ...LEFT, minScale: 0.8 }));
    const total = count(rows.length, "event") + (s.more ? "+" : "");
    if (small) return List({ ...base, id: "events", spacing: 0, padding: { horizontal: 4 } }, head(rows.length + (s.more ? "+" : "") + " today"),
      rows.map(e => VStack({ align: "leading", spacing: 4, height: ctx.height - 64, ...LEFT },
        tag(when(e), e === it), t(e.title, 15, "semibold", { ...P, lineLimit: 2 }), Spacer({ minLength: 0 }), e === it ? live(13) : second(meta(e), 13, { ...P, lineLimit: 2 }))));
    // A row: the amber time tag, then the title over its day, place or end. A long title takes both lines.
    const row = (e, h) => { const long = e.title.length > 28, other = v.day(e.a) !== v.today && e.a > now ? v.wd(e) + " · " : "";
      const words = VStack({ align: "leading", spacing: 4, maxHeight: "infinity", ...LEFT }, t((long ? other : "") + e.title, 13, "semibold", { ...P, lineLimit: long ? 2 : 1 }),
        long ? null : e === it && f === "medium" ? live(13, { lineLimit: 1 }) : second(meta(e), 13, P));
      return HStack({ spacing: 12, height: h, ...LEFT }, tag(when(e), e === it), e.open ? Link(e.open, words) : words, e === it && e.join && f !== "medium" ? go(e, 13, { height: 32, padding: { horizontal: 14 } }) : null); };
    const listed = (list, word, h) => ZStack({ align: "topTrailing", ...FULL }, List({ id: "events", spacing: 0 }, head(word), list.map(e => row(e, h))), controls);
    const top0 = { ...base, padding: { top: 0, bottom: 4, horizontal: 4 } };
    if (f === "medium") return VStack(top0, listed(rows, next ? "Tomorrow" : "Today", Math.floor((ctx.height - 68) / 2)));
    if (f === "large") return VStack(top0, listed(rows, (next ? "Tomorrow · " : "Today · ") + total, Math.floor((ctx.height - 68) / 5)));
    // Extra large, iPad: the next event as a board sign on top, the rest, and the week's count by day.
    const signH = 104, sign = VStack({ align: "leading", spacing: 6, padding: 12, height: signH, background: well, cornerRadius: "concentric", ...LEFT },
      HStack({ spacing: 8, ...LEFT }, tag(when(it), true), live(15, { lineLimit: 1, ...LEFT }), go(it, 15, { height: 32, padding: { horizontal: 14 } })),
      t(it.title, 17, "bold", { ...P, lineLimit: 2, accentable: true }));
    // The day in 3 numbers: meetings left, time still in them, and when the last one ends.
    const left = rows.filter(e => e.a > now).length, busy = rows.reduce((m, e) => m + (e.b - Math.max(e.a, now)), 0) / 60000, last = Math.max(...rows.map(e => e.b));
    const stat = (value, label) => VStack({ align: "leading", spacing: 6, maxWidth: "infinity", frameAlign: "leading" }, t(value, 15, "bold", { color: AMBER, monospacedDigit: true, ...P }), second(label, 13));
    const strip = VStack({ align: "leading", spacing: 8, height: 76, ...LEFT }, second(next ? "Tomorrow" : "Rest of today", 15), HStack({ spacing: 8, ...LEFT },
      stat(String(left), "To start"), stat(busy < 60 ? Math.round(busy) + " min" : (Math.round(busy / 6) / 10) + " h", "Busy"), stat(hm(last), "Free from")));
    const rest = rows.slice(1), later = rest.length ? "Later " + word + " · " + count(rest.length, "event") + (s.more ? "+" : "") : "Nothing else " + word;
    if (f === "extraWide") return HStack({ ...base, align: "top", spacing: 32 }, VStack({ align: "leading", spacing: 16, maxWidth: "infinity", maxHeight: "infinity" }, sign, Spacer({ minLength: 0 }), strip),
      VStack({ maxWidth: "infinity", maxHeight: "infinity", margin: { top: -4 } }, listed(rest, later, Math.floor((ctx.height - 64) / 5))));
    return VStack({ ...base, align: "leading", spacing: 16 }, sign, listed(rest, later, 56), strip);
  },
  lockScreen: {
    circular: ctx => { const { it, when } = view(ctx); return VStack({ spacing: 0 }, Icon("calendar", { font: 15, label: "Next event" }), Text(it ? when(it) : "Free", { font: 13, weight: "semibold", lineLimit: 1, minScale: 0.6, ...P })); },
    rectangular: ctx => { const { it, when, meta } = view(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text(it ? "Next · " + when(it) : "Schedule", { font: 15, weight: "semibold", lineLimit: 1, ...P }), Text(it ? it.title : "Nothing more today", { font: 15, lineLimit: 1, ...P }), it ? Text(meta(it), { font: 15, color: "secondary", lineLimit: 1, ...P }) : null); },
    inline: ctx => { const { it, when } = view(ctx); return Text(it ? when(it) + " " + it.title   : "Nothing more today", { lineLimit: 1, ...P }); },
  },
};
