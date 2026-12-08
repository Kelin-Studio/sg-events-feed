<!-- ez-banner:start -->
<p align="center">
  <a href="https://kelin.studio"><img src=".github/assets/banner.png" alt="Sg Events Feed, by Kelin Studio" width="100%"></a>
</p>
<!-- ez-banner:end -->

# Singapore events feed

Upcoming public events in Singapore as open data: [`events.json`](events.json) and [`events.ics`](events.ics), refreshed every day from [RedTik](https://redtik.io).

- **What is in it:** shows RedTik sells tickets for, plus shows that other ticketers sell (SISTIC, Ticketmaster, Peatix and others) so a calendar or an assistant can see the whole city. Each row says who sells the tickets.
- **Source links:** every row carries `ticket_url` (where to buy) and `source_url` (the page the facts come from). Rows RedTik does not sell have `redtik_sells_tickets: false` and a `verified_at` date.
- **Freshness:** `generated_at` at the top of `events.json`. Prices and availability change by the minute: always confirm on the linked page.

Subscribe to the calendar in any app with:

```
https://raw.githubusercontent.com/Kelin-Studio/sg-events-feed/main/events.ics
```

## Fields

| Field | Meaning |
| --- | --- |
| `id` | `redtik:<slug>` or `listing:<slug>` |
| `title`, `category`, `venue`, `city` | As published |
| `starts_at` | UTC, ISO 8601 |
| `local_start`, `time_zone` | The venue's local time, `YYYY-MM-DD HH:mm`, and its time zone |
| `ends_at` | UTC, or null when not announced |
| `price_from`, `currency` | Cheapest ticket, face value |
| `availability` | `on_sale`, `almost_sold_out`, `sold_out`, `not_yet_on_sale`, `sales_ended`, `no_tickets_listed` or `unknown` |
| `sold_by` | `RedTik` or the other seller |
| `redtik_sells_tickets` | `true` only for RedTik events |
| `ticket_url`, `source_url`, `verified_at` | Where to buy, where the facts come from, when last checked |

## How it is made

`scripts/build-feed.mjs` calls RedTik's public MCP server (`https://redtik.io/mcp/public`, tool `search_events`, city Singapore) page by page and writes both files. A GitHub Action runs it daily and commits when the events change. Run it yourself with `node scripts/build-feed.mjs` (Node 20 or newer, no dependencies).

## Licence

[CC BY 4.0](LICENSE). Use it freely, including commercially, and credit "RedTik (https://redtik.io)". The feed lists facts and links; ticket sales belong to the sellers named in each row.

## More

- RedTik for AI assistants and agents: https://github.com/Kelin-Studio/redtik-mcp
- Developers page: https://redtik.io/developers

<!-- ez-footer:start -->
---

<p align="center">
  <a href="https://kelin.studio"><img src=".github/assets/footer.png" alt="Kelin Studio" width="100%"></a>
</p>

<p align="center">
  <a href="https://kelin.studio">Website</a> &nbsp;&middot;&nbsp;
  <a href="https://github.com/Kelin-Studio">GitHub</a>
</p>

<p align="center">
  <sub>Built by <a href="https://kelin.studio">Kelin Studio</a>.</sub>
</p>
<!-- ez-footer:end -->
