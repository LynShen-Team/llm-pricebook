# LLM API Prices

> **Moved.** This project is now part of [AI Almanac](https://github.com/LynShen-Team/ai-almanac) (`prices/`), site https://lynshen-team.github.io/ai-almanac/prices/ . This repository is archived and no longer updated.

Official API prices of large language models from Anthropic, OpenAI, Google, xAI, Mistral, DeepSeek, Alibaba (Qwen),
ByteDance (Doubao), Zhipu (GLM), Moonshot (Kimi), MiniMax, StepFun and more, plus reference prices from cloud platforms
and API routers (Amazon Bedrock, Alibaba Cloud, Tencent Cloud, OpenRouter, SiliconFlow …), as an open dataset with a
source link for every price.

**Site:** https://lynshen-team.github.io/llm-pricebook/ · **中文:** [README.zh-CN.md](README.zh-CN.md)

- Prices come only from each provider's own pricing page or docs. Each model records the page it came from and the
  date it was last checked.
- Prices stay in the currency the provider publishes: USD for most international providers, CNY for Chinese
  providers. Converted amounts are kept in a separate, clearly labelled field.
- A scheduled job reads every official pricing page once a day. When a page changes it opens an issue that shows
  the change for a person to review. It never edits prices by itself.

## Use the data

| file | stable URL |
|---|---|
| JSON (all models) | `https://lynshen-team.github.io/llm-pricebook/v1/models.json` |
| CSV (one row per price) | `https://lynshen-team.github.io/llm-pricebook/v1/models.csv` |
| JSON Schema for `models.json` | `https://lynshen-team.github.io/llm-pricebook/v1/models.schema.json` |
| JSON Schema for source files | `https://lynshen-team.github.io/llm-pricebook/v1/provider.schema.json` |
| Platform reference prices (JSON) | `https://lynshen-team.github.io/llm-pricebook/v1/offers.json` |
| Platform reference prices (CSV) | `https://lynshen-team.github.io/llm-pricebook/v1/offers.csv` |
| JSON Schema for `offers.json` | `https://lynshen-team.github.io/llm-pricebook/v1/offers.schema.json` |
| models.dev-compatible export | `https://lynshen-team.github.io/llm-pricebook/v1/models-dev.json` |

- `models.json` holds only the makers' own official prices.
- `offers.json` holds prices that cloud platforms and API routers publish for other companies' models. Each offer
  has `canonical` (maker/id) pointing at the model in `models.json`. These are reference prices from each platform's
  own page or price API. OpenRouter and DeepInfra are synced from their official price APIs every 6 hours.
- `models-dev.json` has the same shape as `https://models.dev/api.json` (costs in USD; non-USD prices converted at
  the `fx` rate), so tools built on that format can read this dataset.

The `v1` path will not change shape in a breaking way. A breaking change would ship under `v2` with `v1` kept.

```sh
curl -s https://lynshen-team.github.io/llm-pricebook/v1/models.json \
  | jq '.models[] | select(.id == "deepseek-flash") | .prices[0]'
```

```js
const data = await fetch('https://lynshen-team.github.io/llm-pricebook/v1/models.json').then((r) => r.json());
const model = data.models.find((m) => m.provider === 'openai' && (m.id === id || m.aliases.includes(id)));
const p = model.prices[0]; // main price: standard tier, no region
const cost = (inputTokens * p.input + outputTokens * p.output) / 1e6; // in p.currency
```

### Shape of `models.json`

```jsonc
{
  "version": 1,
  "generated_at": "2026-11-30T00:00:00Z",
  "unit": "per 1M tokens",
  "fx": { "date": "2026-11-27", "per_usd": { "USD": 1, "CNY": 6.65, "EUR": 0.91 }, "source": "European Central Bank ..." },
  "providers": [{ "id": "deepseek", "name": "DeepSeek", "region": "cn", "pricing_pages": ["https://..."], ... }],
  "models": [{
    "key": "deepseek/deepseek-flash",          // provider/id, unique
    "provider": "deepseek",
    "id": "deepseek-flash",                   // the id you send to the API
    "aliases": [],
    "status": "active",                       // active | preview | legacy | deprecated
    "context_window": 1000000,
    "max_output": 384000,
    "capabilities": { "tools": true, "vision": true, "reasoning": true, "prompt_caching": true },
    "prices": [{
      "tier": "standard",                     // standard | batch | flex | priority | fast
      "region": null,                         // set only when price depends on region
      "currency": "CNY",                      // as published
      "input": 2, "output": 8, "cache_read": 0.04, "cache_write": null, "cache_write_ttl": null,
      "cache_write_long": null, "cache_write_long_ttl": null,
      "cache_storage_per_hour": null,
      "when": { "time": "peak: Mon-Fri 09:00-12:00 and 14:00-18:00 UTC+8, ..." },  // or e.g. { "input_tokens_gt": 200000 }
      "from": null, "until": null,            // set when a price change or promotion is dated
      "note": null,
      "source": "https://api-docs.deepseek.com/...",
      "converted": { "fx_date": "2026-11-27", "USD": { "rate": 0.15, "input": 0.3, ... } }  // display only
    }],
    "upcoming": [],                           // announced prices that start later (each has "from")
    "sources": { "pricing": "https://...", "specs": "https://..." },
    "verified": "2026-11-30",                 // date a person last checked the source
    "unverified": [],                         // fields not found on an official page (left null)
    "notes": null
  }]
}
```

(Abridged from the DeepSeek record on 2026-11-30; check the live file for current values.)

Rules that help when computing cost:

- `prices[0]` is always the main price: standard tier, no region. Rows with `when` apply only inside that band, for
  example prompts over 200K tokens.
- `null` means the provider does not offer that price, unless the field name is listed in `unverified`, which means
  it exists but could not be confirmed on an official page.
- Every price is per 1,000,000 tokens. `cache_storage_per_hour` is per 1M tokens per hour.
- `prices` holds only rows in force on the build date (the site rebuilds daily). Announced changes wait in
  `upcoming` until their `from` date.

## What the data covers

- **Models:** text-generation models that a provider sells through its own API, including reasoning, coding and
  image-input models. Not included for now: embeddings, rerankers, image or video generation, speech, realtime audio,
  fine-tuning and hosting fees, built-in tool fees, and third-party models a provider resells.
- **Prices:** list prices for pay-as-you-go API use. Input, output, cache write (default TTL and 1 hour), cache read,
  long-context bands, batch and other service tiers, regional prices, thinking and non-thinking modes, off-peak prices.
  Not included: negotiated or volume discounts, free tiers, coupons, taxes.
- **Currency:** the currency on the official page. Chinese providers that publish RMB prices are recorded in CNY even
  if an international site exists. When an international site publishes its own USD price for the same model, it is
  added as a separate row with `region: intl`.
- **Conversion:** display conversion uses the European Central Bank reference rates (cross rate via EUR). The rate and
  its date are in `fx` and in every `converted` object. A converted amount is never an official price.
- **Specs:** context window, maximum output and capabilities come from the provider's model docs when they state them.

## Correct a price

1. Find the provider file in [`data/providers/`](data/providers/).
2. Change the value, set `verified` to today, and make sure `sources.pricing` points to the official page that shows it.
3. Run `npm ci && npm run build`. The build validates every file against the schema.
4. Open a pull request.

If you would rather not edit YAML, [open an issue](https://github.com/LynShen-Team/llm-pricebook/issues/new?template=price-correction.yml)
with the official link. Values from resellers, aggregators, blog posts or screenshots without a source cannot be
accepted. The full format is in [CONTRIBUTING.md](CONTRIBUTING.md).

## How the daily check works

[`watch.yml`](.github/workflows/watch.yml) runs every day. It opens each URL in `pricing_pages` with a headless browser,
keeps the lines that contain numbers, and compares them with the snapshot in [`watch/snapshots/`](watch/snapshots/).

- A page changed: the new snapshot is pushed to the branch `watch/price-pages` and an issue labelled
  `price-change` shows the diff. A maintainer checks the page, updates the data on that branch if a price really
  moved, and merges it through a pull request.
- A page could not be read (blocked, moved, empty): an issue labelled `fetch-failure` lists it. The issue closes
  itself once every page is read again.

## FAQ

**Which model is the cheapest?**
It depends on how many input and output tokens you send. Sort the table on the site by input or output price, or
switch the currency to compare across providers. For a typical chat workload, output tokens often dominate; for long
documents or retrieval, input and cache prices matter more. Cost per request is
`(input_tokens × input + output_tokens × output) ÷ 1,000,000`.

**What is a cache price?**
With prompt caching, a provider stores a repeated prefix of your prompt (system prompt, documents, tool definitions).
Later requests that reuse it pay the lower `cache_read` price for those tokens instead of the full `input` price.
Some providers charge extra the first time the prefix is written (`cache_write`, and `cache_write_long` for a
longer-lived cache such as 1 hour, with its lifetime in `cache_write_long_ttl`); others charge nothing for writing, or bill storage per hour.

**What are batch, flex and priority prices?**
Batch means you submit many requests and accept results later, usually within 24 hours, at a discount. Flex is a
cheaper tier with slower or less predictable responses. Priority costs more for faster, more reliable service. Each
is a separate row in `prices` with its own `tier`.

**What does a long-context band mean?**
Some models charge more per token once a prompt passes a threshold, such as 200K tokens. Those prices are rows with
`when.input_tokens_gt`; the main row carries `when.input_tokens_lte`.

**Why are Chinese models shown in CNY?**
Because that is the official price. Converting it to USD would invent a number the provider never published. Use the
currency switch on the site, or the `converted` field, if you need a rough comparison.

**Is this exactly what I will be billed?**
It is the public list price. Your bill can differ because of taxes, negotiated discounts, free quotas, promotions,
regional endpoints, or because a price changed after the `verified` date. The provider's own page always wins.

**A model is missing or a price is out of date.**
Please open an issue or pull request with the official link. Models are added when they appear on a provider's
pricing page and removed when they leave it.

**How fresh is the data?**
Each model has a `verified` date. The daily check flags page changes within a day; a person still reviews every change
before the data is updated.

**Can I use this commercially?**
Yes. The data is CC BY 4.0 and the code is MIT. See the licence section.

## Licence

- Data (`data/`, and the generated `models.json` and `models.csv`): [CC BY 4.0](DATA_LICENSE.md).
- Code (scripts, site, workflows): [MIT](LICENSE).
- Third-party files in the site keep their own licences: provider icons from LobeHub Icons (MIT, `site/icons/LICENSE.md`),
  Inter and DM Mono fonts (OFL, `site/src/fonts/`), and two components adapted from React Bits
  (MIT + Commons Clause, `site/src/vendor/react-bits/LICENSE.md`).

Made by LynShen-Team
