// Builds events.json and events.ics from RedTik's public MCP server.
// No dependencies, Node 20+. Usage: node scripts/build-feed.mjs [--out .]
import { writeFile } from "node:fs/promises";

const ENDPOINT = process.env.REDTIK_MCP_URL ?? "https://redtik.io/mcp/public";
const OUT = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : ".";
const PAGE = 25;
const CITY = process.env.REDTIK_CITY ?? "Singapore";

let rpcId = 0;
async function call(name, args) {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json", "user-agent": "sg-events-feed/1.0 (+https://github.com/Kelin-Studio/sg-events-feed)" },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method: "tools/call", params: { name, arguments: args } }),
  });
  if (res.status === 429) {
    await new Promise((r) => setTimeout(r, 31_000));
    return call(name, args);
  }
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const body = await res.json();
  if (body.error) throw new Error(`${name}: ${body.error.message}`);
  if (body.result.isError) throw new Error(`${name}: ${body.result.content?.[0]?.text}`);
  return body.result.structuredContent;
}

async function fetchAll() {
  const rows = [];
  let offset = 0;
  for (;;) {
    const page = await call("search_events", { city: CITY, limit: PAGE, offset });
    rows.push(...page.events);
    offset += PAGE;
    if (page.events.length < PAGE || offset >= page.total || offset > 1000) return { rows, total: page.total };
  }
}

function toRow(e) {
  if (e.type === "redtik_event") {
    const d = e.next_date;
    return {
      id: `redtik:${e.slug}`,
      title: e.title,
      category: e.category,
      starts_at: d?.starts_at ?? null,
      local_start: d?.local_start ?? null,
      time_zone: d?.time_zone ?? "Asia/Singapore",
      ends_at: d?.ends_at ?? null,
      venue: e.venue,
      city: e.city,
      price_from: e.price_from,
      currency: e.currency,
      availability: e.availability,
      sold_by: "RedTik",
      redtik_sells_tickets: true,
      ticket_url: e.buy_url,
      source_url: e.event_url,
      verified_at: null,
    };
  }
  return {
    id: `listing:${e.slug}`,
    title: e.title,
    category: e.categories?.[0] ?? null,
    starts_at: e.starts_at,
    local_start: e.local_start,
    time_zone: "Asia/Singapore",
    ends_at: e.ends_at,
    venue: e.venue,
    city: e.city,
    price_from: e.price_min,
    currency: e.currency,
    availability: e.sold_out ? "sold_out" : "unknown",
    sold_by: e.sold_by,
    redtik_sells_tickets: false,
    ticket_url: e.ticket_url,
    source_url: e.source_url,
    verified_at: e.verified_at,
  };
}

const esc = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const stamp = (iso) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
// RFC 5545: fold at 75 octets (not characters), never inside a multi-byte character.
function fold(line) {
  const out = [];
  let cur = "";
  let used = 0;
  let limit = 75;
  for (const ch of line) {
    const n = Buffer.byteLength(ch);
    if (used + n > limit) {
      out.push(cur);
      cur = " ";
      used = 1;
      limit = 75;
    }
    cur += ch;
    used += n;
  }
  out.push(cur);
  return out.join("\r\n");
}

function toIcs(rows, generatedAt) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//RedTik//sg-events-feed//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Singapore events (RedTik feed)"];
  for (const r of rows) {
    if (!r.starts_at) continue;
    const start = new Date(r.starts_at);
    const end = r.ends_at ? new Date(r.ends_at) : new Date(start.getTime() + 3 * 3600 * 1000);
    const note = r.redtik_sells_tickets ? `Tickets: ${r.ticket_url}` : `Sold by ${r.sold_by}, not RedTik. Tickets: ${r.ticket_url ?? r.source_url}`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${r.id}@sg-events-feed.redtik.io`,
      `DTSTAMP:${stamp(generatedAt)}`,
      `DTSTART:${stamp(start)}`,
      `DTEND:${stamp(end)}`,
      `SUMMARY:${esc(r.title)}`,
      `LOCATION:${esc([r.venue, r.city].filter(Boolean).join(", "))}`,
      `DESCRIPTION:${esc(note)}`,
      `URL:${r.ticket_url ?? r.source_url}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

const { rows: raw, total } = await fetchAll();
const rows = raw.map(toRow).sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at)));
const generatedAt = new Date().toISOString();
const feed = {
  name: "Singapore events (RedTik)",
  licence: "CC BY 4.0",
  attribution: "Data from RedTik (https://redtik.io), CC BY 4.0",
  generated_at: generatedAt,
  count: rows.length,
  total_reported: total,
  note: "Upcoming public Singapore shows. Rows with redtik_sells_tickets=false are shows RedTik does not sell: ticket_url is the official seller. Check price and availability on the page before buying.",
  events: rows,
};
await writeFile(`${OUT}/events.json`, JSON.stringify(feed, null, 2) + "\n");
await writeFile(`${OUT}/events.ics`, toIcs(rows, generatedAt));
console.log(`wrote ${rows.length} events`);
