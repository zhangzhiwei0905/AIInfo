# AI Radar Source Center Design

Date: 2026-06-02

## Goal

Build a Source Center for AI Radar so the project can reliably collect fresh AI information across English and Chinese sources. The page should make source failures understandable and actionable, support editing source addresses and configuration, and provide recommended source templates for core and exploratory coverage.

The desired product outcome is a balanced AI radar: company announcements, technical blogs, Chinese AI media, open-source/community signals, and research-oriented sources are all represented without flooding the default experience with noisy sources.

## Current Context

The project already has:

- A `Source` model with `type`, `name`, `url`, `config`, `enabled`, `lastFetchedAt`, and `lastError`.
- Fetchers for `RSS`, `HACKERNEWS`, `REDDIT`, and `GITHUB_TRENDING`.
- A fetch pipeline that stores `lastFetchedAt` and `lastError` on each source.
- A sources page that supports adding, enabling/disabling, and deleting sources.

Observed local failures include:

- `fetch failed` for Reddit, GitHub Trending, Google AI Blog, and Hugging Face Blog. This is too generic and likely includes local network/proxy, TLS, target-site restriction, or timeout failures.
- `Attribute without value` for Anthropic RSS parsing, which indicates parser incompatibility or non-standard feed content.
- OpenAI Blog and Hacker News were able to fetch successfully in the local run.

## Scope

First version includes:

- A diagnostic-first source management page.
- Editable source name, URL, enabled state, and typed config.
- Recommended source templates grouped by language, tier, and category.
- Source tiers: core and explore.
- Source channels: official, third-party feed, API, and community.
- One-click source test endpoints for saved and unsaved sources.
- Better fetcher error classification and user-facing guidance.

First version excludes:

- Self-maintained custom web crawlers for sites without RSS/API.
- Automatic RSSHub deployment.
- Enabling every recommended source by default.
- Complex source ranking or quality scoring.
- Major scheduler changes.

## Source Strategy

Use official RSS/API where available. For Chinese sources such as QbitAI, Jiqizhixin, Xinzhiyuan, and InfoQ AI, support official feeds when available and allow full third-party feed or RSSHub URLs when official RSS is not clear or stable.

Do not implement custom site-specific HTML crawling in the first version. If a source has no stable official feed, represent it as a configurable third-party feed template instead of silently scraping its website.

## Source Tiers

Core sources are few, stable, and enabled by default when known-good. They should provide a high-signal daily reading experience.

Explore sources are useful but noisier or more network-sensitive. They are available from templates and can be enabled manually.

Community sources, including GitHub Trending, Hacker News, Reddit, arXiv, Papers with Code, and Product Hunt AI, belong in the explore tier by default.

## Recommended Source Templates

Each template should be represented as structured data:

```ts
{
  key: string
  name: string
  tier: 'CORE' | 'EXPLORE'
  type: 'RSS' | 'HACKERNEWS' | 'REDDIT' | 'GITHUB_TRENDING'
  channel: 'OFFICIAL' | 'THIRD_PARTY' | 'API' | 'COMMUNITY'
  language: 'zh' | 'en' | 'mixed'
  category: 'company' | 'media' | 'research' | 'open_source' | 'community'
  url?: string
  urlTemplate?: string
  requiresUrl?: boolean
  enabledByDefault: boolean
  description: string
}
```

Suggested core templates:

- OpenAI News or Blog.
- Google AI Blog.
- Hugging Face Blog.
- DeepMind Blog, if a stable feed is verified.
- Microsoft AI or Microsoft Research AI.
- QbitAI, as official feed if found or configurable third-party feed/RSSHub template.
- Jiqizhixin, as official feed if found or configurable third-party feed/RSSHub template.
- Xinzhiyuan, as official feed if found or configurable third-party feed/RSSHub template.
- InfoQ AI or artificial intelligence channel.

Suggested explore templates:

- GitHub Trending.
- Hacker News with AI keyword filtering.
- Reddit `r/LocalLLaMA`.
- Reddit `r/MachineLearning`.
- arXiv AI/ML feeds.
- Papers with Code.
- Product Hunt AI.
- Leiphone AI or AI Technology Review.
- DeepTech or MIT Technology Review AI.

Templates with uncertain RSS availability should not be silently enabled by default. They should appear as `requiresUrl` or `needs verification` so the user can provide a feed URL.

## Diagnostics

Fetch failures should be classified into actionable categories:

- `NETWORK`: DNS, TLS, timeout, local network restrictions, proxy issues, or generic fetch failure.
- `HTTP`: non-2xx responses such as 403, 404, or 500.
- `PARSE`: RSS/XML/JSON parsing failures.
- `EMPTY`: request succeeded but no items were parsed.
- `CONFIG`: missing URL or required source config.

For the first version, preserve the existing database shape by encoding the category in `lastError` text, for example:

```text
[NETWORK] fetch failed
[HTTP] HTTP 403 Forbidden: https://example.com/feed.xml
[PARSE] Attribute without value...
[EMPTY] No items parsed from feed
[CONFIG] Missing RSS URL
```

The UI should parse this prefix into a status badge, suggested action, and readable message. A future migration can add `lastErrorCode` if diagnostics become central to analytics.

## Fetcher Behavior

RSS fetcher should:

- Require a URL.
- Send a reasonable `User-Agent`.
- Check `res.ok` before parsing.
- Report HTTP status and status text.
- Detect obvious HTML pages mistakenly configured as feeds.
- Report `EMPTY` if no feed items are parsed.

Reddit fetcher should:

- Check `res.ok`.
- Include subreddit context in errors.
- Classify local network or blocked requests as `NETWORK`.

GitHub Trending fetcher should:

- Check `res.ok`.
- Report `EMPTY` if markup changes or no repositories are parsed.
- Remain an explore source by default.

Hacker News fetcher should:

- Keep the existing API approach.
- Surface API failures with HTTP or network categories.

## API Design

Existing endpoints remain:

- `GET /api/sources`
- `POST /api/sources`
- `PATCH /api/sources/:id`
- `DELETE /api/sources/:id`

Enhance them so:

- `POST /api/sources` can create a custom source or create from a template key.
- `PATCH /api/sources/:id` can update `name`, `url`, `enabled`, and `config`.
- Validation understands type-specific config.

Add endpoints:

- `GET /api/source-templates`: returns recommended templates.
- `POST /api/sources/test`: tests an unsaved source payload without writing items.
- `POST /api/sources/:id/test`: tests a saved source without writing items.

Test response shape:

```ts
{
  ok: boolean
  itemCount: number
  samples: Array<{ title: string; url: string }>
  diagnostic?: {
    code: 'NETWORK' | 'HTTP' | 'PARSE' | 'EMPTY' | 'CONFIG'
    message: string
    rawError?: string
  }
}
```

Test fetches should not persist fetched items. They may update no source fields, or only update diagnostic metadata if that is explicitly chosen during implementation.

## Source Config

Store flexible metadata in `Source.config`:

```ts
{
  tier?: 'CORE' | 'EXPLORE'
  channel?: 'OFFICIAL' | 'THIRD_PARTY' | 'API' | 'COMMUNITY'
  language?: 'zh' | 'en' | 'mixed'
  category?: 'company' | 'media' | 'research' | 'open_source' | 'community'
  templateKey?: string
  subreddit?: string
  githubLanguage?: string
  notes?: string
}
```

Consumers should tolerate missing config because older sources already exist.

## Page Design

The sources page becomes a Source Center with three areas.

### Top Status Bar

Show counts for:

- Total sources.
- Successful sources.
- Failed sources.
- Never fetched sources.
- Disabled sources.

Keep `立即抓取`. Add `添加推荐来源`.

### Failure Diagnostics

Failed sources appear first. Each failed source shows:

- Name and type.
- Core/explore tier.
- Error category badge.
- Short raw error message.
- Suggested action.
- Actions: edit, test fetch, enable/disable, delete.

Suggested actions map from diagnostic codes:

- `NETWORK`: check local network or proxy, or switch feed URL.
- `HTTP`: inspect status code, replace feed, or disable.
- `PARSE`: replace feed with a valid RSS/Atom URL.
- `EMPTY`: verify the URL points to a feed and that filters are not too narrow.
- `CONFIG`: fill required URL/config.

### Grouped Source List

Show remaining sources grouped by:

- Core sources.
- Explore sources.
- Disabled sources.

Each source supports:

- Edit name.
- Edit URL.
- Edit type-specific config.
- Enable/disable.
- Delete.
- Test fetch.

### Template Add Panel

The panel lists source templates grouped by:

- English official.
- Chinese media.
- Technical blogs.
- Community hotspots.
- Research/open-source.

Each template shows:

- Name.
- Tier.
- Channel.
- Language.
- Category.
- Whether it needs a user-provided URL.
- One-click add action.

## User Experience Principles

Default reading should be high-signal. Core sources are balanced between English official sources and Chinese AI media. Explore sources are available but not pushed into the default flow unless enabled.

Failures should stay visible. A broken source should not silently disappear; it should explain what failed and provide a repair path.

Editing should be direct. A user should not need to delete and recreate a source just to change a feed URL.

## Testing Plan

Unit tests:

- Template keys are unique.
- Template grouping and default enabled flags are correct.
- Type-specific source validation accepts and rejects expected payloads.
- Diagnostic helper maps network, HTTP, parse, empty, and config errors correctly.
- RSS fetcher handles non-2xx responses, HTML mistaken as feed, empty feeds, and valid feeds.
- Reddit and GitHub fetchers handle non-2xx and empty results.

API tests:

- Create source from template.
- Create custom RSS source.
- Patch source name, URL, enabled, and config.
- Test unsaved source success and failure.
- Test saved source success and failure.

Page tests:

- Sources load and group correctly.
- Failed sources appear in the diagnostics section.
- Editing URL saves and updates the list.
- Template add flow creates a source.
- Test fetch displays success samples or diagnostic guidance.

Manual verification:

- Run local Postgres through Docker.
- Run migrations and seed.
- Start the app on port 3001.
- Use Source Center to test known successful and known failing sources.
- Confirm pipeline still persists items for enabled sources.

## Implementation Order

1. Fix script and environment loading issues needed for local diagnostics.
2. Add diagnostic helper utilities.
3. Improve fetcher HTTP/error/empty handling.
4. Add source template module.
5. Expand source API validation and test endpoints.
6. Redesign sources page into Source Center.
7. Update seed defaults and docs.
8. Add focused tests and run local verification.

## Approval State

The user approved the following design choices:

- Build a combined Source Center instead of only a table or only templates.
- Support official RSS/API and configurable third-party Feed/RSSHub URLs.
- Do not build custom web crawlers in the first version.
- Cover a comprehensive AI radar: industry news, technical blogs, research, open source, and community signals.
- Use a tiered model: core sources by default and explore sources as optional.
- Place community/hotspot sources in the explore tier.
- Keep Chinese and English sources balanced.
