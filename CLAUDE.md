@AGENTS.md

# Sentarte — project notes

Marketing/catalog site for a handmade beach-chair atelier (Next.js 16 App
Router, Tailwind v4). As of 2026-09-21 the site has an admin panel (`/admin`)
that edits site content live (see "Content model"/"Admin panel" below) and a
client-only shopping cart (see "Cart & search" below) — every order still
ends as a WhatsApp message, there's no payment processing.

## Design system

- Tokens live in `app/globals.css` under `@theme inline` (`canvas`, `canvas-deep`,
  `paper`, `ink`, `ink-soft`, `wood`, `clay`, `rattan`, `espresso`, `line`). Use
  these Tailwind classes (`bg-wood`, `text-ink-soft`, etc.) — never hardcode
  hex colors in components except where `WeavePattern`/`Configurator` need raw
  hex strings for SVG fills. Palette history: brightened 2026-09-21 (user felt
  the original read as "apagado"); recolored to a warm "rustic ateliê" scheme
  later that day (`marine`→`wood` coffee-brown, `navy`→`espresso` near-black
  brown); then recolored a *third* time same day to a pale minimal palette
  (`canvas`/`canvas-deep`/`paper`/`ink`/`ink-soft`/`line` sampled pixel-for-
  pixel from a reference screenshot the user sent, wanting "essa mesma
  paleta" applied site-wide). That third pass is current — `canvas` is now
  very pale off-white (`#faf7f2`), `ink` near-black, `line` a muted tan
  border. It also **removed `wood`/`clay`/`rattan` from customer-facing site
  chrome** (nav hover, WhatsApp button, link colors, decorative rules/dashed
  borders) in favor of plain `ink`/`line` — those three tokens' hex values
  are kept only for literal product-color representation (`WeavePattern`
  swatches, `lib/palette.ts` `FIOS`, admin `<input type="color">`) and for
  `/admin`'s own UI (not reskinned to match, it's staff-only). Don't
  reintroduce teal or true navy-blue (old `marine`/`navy`), and don't add
  saturated accent color back into customer-facing chrome without the user
  asking — the current look is intentionally close to monochrome.
- Fonts: `font-serif` (Bodoni Moda — a high-contrast display serif, swapped
  2026-09-21 from Frank Ruhl Libre which the user found unappealing) for
  headings/display, `font-sans` (Archivo, the default body font) for
  everything else. Don't add another typeface.
  - Bodoni Moda is loaded with only weights `500/600/700` (see
    `app/layout.tsx`). Every `font-serif` heading must carry an explicit
    Tailwind weight class (`font-medium`/`font-semibold`) — leaving it off
    let Tailwind Preflight's heading reset fall back to a weight the font
    never loaded, which read as thin/rough (user's 2026-09-21 "as fontes de
    letras estão ruins" complaint). Fixed sitewide 2026-09-21 by adding
    `font-medium tracking-tight` to secondary `font-serif` headings and
    `font-semibold tracking-tight` to the carousel's big display title; also
    added a subtle text-shadow to the carousel copy for legibility over
    photos. Keep this convention for any new `font-serif` heading.
- The recurring visual motif is `components/weave-pattern.tsx`, a basket-weave
  SVG built from two colors — the fallback shown for any model/category that
  has no real photo yet. `components/framed-weave.tsx` wraps it (or a real
  photo, via `imagemUrl`) in a matted "gallery frame" for showcase spots
  (hero, material-spec, sobre, configurator preview). `ModeloCard` renders
  photos un-matted (catalog-card convention) instead.
- Rope color palette for the homepage configurator lives in `lib/palette.ts`
  (`FIOS`) — a fixed brand palette, not admin-editable.
- The homepage opens with `components/home/carousel.tsx` (added 2026-09-21,
  replacing the old two-column `hero.tsx`), a full-viewport-height
  auto-advancing photo carousel ("Bem-vindo ao {hero.titulo}") — a fixed
  "portal" welcome moment the user asked for by name. `hero.titulo`/
  `subtitulo`/`tags` are still the admin-editable fields (via the "Boas-vindas"
  section in `/admin`), just relabeled/repurposed for this new layout.
- `public/photos/` — real Unsplash photos (Unsplash License — free for
  commercial use, no permission/attribution required; always check the photo
  page says "free" — Unsplash also sells paid "Unsplash+" photos mixed into
  search results, skip those). Don't add more site imagery by scraping
  arbitrary web/Pinterest results — same reasoning as
  [[feedback-no-scraped-stock-photos]]: only pull from a clearly
  commercial-use-licensed source like this, and record the source below.
  - hero-beach.jpg, sand-texture.jpg — used in the old two-column
    hero/sobre (2026-09-21). Sources: unsplash.com/photos/9Itl-03hLao,
    /n5HOJGtYt4Q.
  - rope-texture.jpg — superseded 2026-09-25 by thread-spools.jpg below,
    no longer referenced; left on disk in case a future section wants a
    plain texture again.
  - thread-spools.jpg — `components/home/material-spec.tsx`'s photo
    (2026-09-25). Not stock — cropped from a screenshot the user supplied
    of an old site/Instagram post of their own branded thread spools
    (their "@ateliesentarte" tag is visible in it); the original file no
    longer exists anywhere, this crop is the only copy.
  - carousel-times.jpg, carousel-boho.jpg, carousel-boho-2.jpg — the three
    `components/home/carousel.tsx` slides (2026-09-25, replacing the
    original Unsplash carousel-palms/wave/sunset). Real product lifestyle
    photos the user supplied directly (one AI-generated mockup of the
    team chairs, two real photos of the boho chairs) — not stock, no
    license needed.
- `public/videos/monte-sua-cadeira.mp4` — the user's own clip (480x848,
  ~3.5s, a chair being woven), shown looping/muted/autoplay in the
  /personalizar header and on the "Monte a sua trama" CoverLinkCard (`videoUrl`
  prop, homepage + /categoria/cadeiras) since 2026-09-29 ("sempre fica
  rodando"). Source:
  `~/Pictures/cadeiras de praias/Video monte sua cadeira/`.
- `public/brand/` — the atelier's own brand assets, supplied directly by the
  user (not sourced/licensed by Claude): `logo.png` (circular "SA" mark,
  transparent background, 1024×1024), used next to the "Sentarte" wordmark in
  `components/site-header.tsx`'s sticky nav row. `bem-vindo.png` (a 1792×592
  "Bem vindo ao Ateliê" photo banner of crochet thread/wooden bowls) sat above
  the nav as a short non-sticky ribbon from 2026-09-21 until 2026-09-26, when
  the user asked to remove it and shrink the header down to just the nav row
  ("o espaço está muito grande") — left on disk unreferenced in case a future
  section wants it again.
- Avoid generic AI-page tells: no ALL-CAPS labels, no middle-dot-joined meta
  strings, no arrow-suffixed link text, no uniform rounded-card-with-grey-shadow
  kit. Hover states use a hard offset shadow (`hover:shadow-[6px_6px_0_0_var(--rattan)]`)
  to read as a stamped/print card, not a soft SaaS shadow.

## Storage — repo, not Vercel Blob (2026-10-02, supersedes Blob notes below)

The free Vercel Blob store was suspended for exceeding usage limits twice
(old account 09-24, this one ~10-01: `limits-exceeded-suspended`, every
photo 403). Everything moved into the repo:
- `content/site-content.json` — the site content (same `SiteContent` shape).
  `getContent()` imports it at build time; no storage calls on page views.
- `public/catalogo/*.jpg` — all catalog photos (converted ≤1400px).
- `content/admin.json` — `revogadoEm` for "Sair de todos os aparelhos".
- Admin saves commit to GitHub through `lib/github-store.ts` (Contents
  API, needs `GITHUB_TOKEN` env var, fine-grained, Contents read/write on
  guitrindd3/sentarte). Each commit redeploys → changes show in ~1-2 min.
  Writes use the file sha from `getContentForWrite()` so a stale save is
  rejected (409) instead of overwriting. Without the token, /admin shows a
  banner and saving fails.
- `@vercel/blob` was uninstalled. The suspended Blob store `sentarte-content`
  was emptied and DELETED by the user on 2026-10-05 (with its
  `BLOB_READ_WRITE_TOKEN`); the account has no Blob stores. Notes below about Blob propagation/caching are
  historical.

## Content model

Site content (hero copy, site settings, categories and their models/photos)
lives as one JSON document in Vercel Blob (`content/site-content.json`), not
in git. `lib/content-schema.ts` defines the shape (`SiteContent`) and
`DEFAULT_CONTENT` (used as a fallback before the admin ever saves anything,
and to backfill missing fields on read). `lib/content-store.ts` exports
`getContent()` (React `cache()`-wrapped — safe to call from multiple
components in one request, only one Blob read happens) and `saveContent()`.

`getContent()` busts the blob's CDN cache with `?v=<Date.now()>` on every
read (fixed 2026-09-21 — an earlier attempt busted with `list()`'s own
`uploadedAt` instead, but that metadata can itself lag behind the write by
10-30s, so the query stayed identical and the stale response kept being
served; `Date.now()` has no such dependency). Without cache-busting at all,
`fetch(match.url, {cache:"no-store"})` only skips Next's own Data Cache —
the blob's public URL still sits behind a CDN edge cache.

**Even with the fix, treat writes to this blob as eventually consistent —
NOT immediately read-your-writes.** Every save does a read-modify-write of
the *whole* content object, so if a second save's `getContent()` runs
before the first save has propagated, the second save's write will
silently revert the first save's change (confirmed empirically: the
propagation window is variable, seen anywhere from ~8s to ~25-30s, and
longer — up to ~40s — for a save that also uploads a photo). When making
several category/model edits back to back (by hand or via automation),
wait for each save to be confirmed live (**hard-reload**, e.g.
ctrl+shift+r — a plain reload can itself serve a browser-cached `/admin`
response and show stale data even once the blob write really has landed;
this cost real time misdiagnosing propagation delay on 2026-09-21 when it
was actually just browser cache) before starting the next one — don't fire
them in quick succession.

**Server Actions default to a 1MB body limit** (`experimental.serverActions
.bodySizeLimit` in `next.config.ts`, raised to `10mb` on 2026-09-21). A
~2.9MB promo photo uploaded via the "Time do coração" Foto field silently
failed for close to two minutes before this was diagnosed — the action
never ran, so there was nothing to wait out, and no error surfaced through
the admin UI or the browser-automation flow used to drive it. If a future
photo upload never confirms no matter how long you wait, suspect this
limit before suspecting Blob propagation delay again.

2026-09-21: added six real "Cadeiras de praia" models, one per soccer team
(Flamengo, Corinthians, Botafogo, Fluminense, Palmeiras, Vasco), each with a
customer-supplied WhatsApp photo the user sorted into per-team folders under
`~/Pictures/cadeiras de praias/` and asked to have "cadastradas" — uploaded
via the real `/admin` file-upload flow (not committed to the repo, they live
in Blob under `modelos/` like any other admin-uploaded photo). These sit
alongside the earlier generic "Time do coração" model rather than replacing
it. Each team also got a second admin-panel model named `"<Time>
personalizado"` (e.g. "Vasco personalizado") holding a photo with a real
customer name woven in.

**"<Nome> personalizado" is a naming convention, not a schema field** —
`lib/modelo-pairs.ts` (`pairPersonalizados()`) scans a category's flat
`modelos` array and folds any `"<Nome> personalizado"` entry into its
`"<Nome>"` sibling, so they render as *one* `ModeloCard` with a "Sem
nome"/"Personalizado" toggle instead of two separate cards. This was a
direct revision 2026-09-21 — building them as 12 separate cards (per the
user's own earlier choice) read as cluttered once live ("não gostei
muito"), so the toggle replaced it. `ModeloCard` is a client component now
(it needs the toggle's local state) — always pass the *base* model as
`modelo` and the sibling (if any) as `personalizado`, never the reverse.
The toggle only appears when a personalizado sibling exists; a model with
no pair (e.g. "Trama lisa") renders exactly as before.

**The six team models are curated out of "Cadeiras de praia"'s general grid
and centralized at `/times`** (`app/times/page.tsx`) — also a same-day
revision: showing all 6 teams inline in the category grid *and* behind
"Time do coração" read as redundant once both existed. `lib/team-models.ts`
is now the single source of truth for the team name list (`TIMES`) and
`getTeamPairs(categorias)` (base+personalizado lookup); `components/
team-grid.tsx` renders that list as a `ModeloCard` grid and is reused by
both `/times` and the homepage's `TeamShowcase` section. In
`app/categoria/[slug]/page.tsx`, the six team models (base + personalizado)
are filtered out of the general grid entirely, and the "Time do coração"
model renders as `components/cover-link-card.tsx` (`CoverLinkCard`) — a
card styled like `ModeloCard` but that's just a `Link` (to whatever `href`
it's given), no add-to-cart. `/busca` still surfaces individual team
models on a matching search — only the *browsing* grid excludes them, not
search.

If a 7th team gets added via `/admin` later, add its name to `TIMES` in
`lib/team-models.ts` — that's the only place the list lives.

**"Cadeiras boho" ended up mirroring the team pattern exactly, after two
false starts on 2026-09-21/22** — worth reading in order since each was a
direct user correction:
1. First built as a *single* `Modelo` using the `variantes` photo picker
   (6 patterns as one product with a color-swatch selector), shown inline
   in the general grid with its own "Adicionar ao carrinho".
2. User compared it to "Time do coração" (screenshot, circled) and wanted
   the same "just a cover + link" card in the grid — so the picker+cart
   moved to a dedicated `/boho` page, but *still as one single `Modelo`*
   with 6 photo variants selected by swatch.
3. User sent two more screenshots: `/times` (six separate cards, each its
   own product) vs. `/boho` (one card with a swatch picker) and said
   "separa elas" — they wanted the *teams* structure, not the variant-
   picker structure: **six standalone `Modelo`s**, not one model with
   `variantes`.

Current state matches step 3 / the teams exactly: `lib/boho-model.ts`
exports `BOHO_NOME` ("Cadeiras boho", the cover-only model that renders
via `CoverLinkCard` in the general grid, same as `TIME_DO_CORACAO_NOME`)
and `BOHO_PADROES` (the six pattern names — "Diamante verde", "Degradê
pôr do sol", "Diamante multicolor", "Totem espiral", "Losango terracota",
"Sol" — each its own `Modelo`, no `personalizado` sibling, no
`variantes`). `app/categoria/[slug]/page.tsx` hides both `TEAM_MODEL_NAMES`
and `BOHO_PADROES` from the general grid (`HIDDEN_FROM_GRID`); `app/boho/
page.tsx` renders `BOHO_PADROES` as a `ModeloCard` grid, structurally
identical to `app/times/page.tsx` (that one uses `getTeamPairs()` for the
personalizado pairing boho doesn't need — otherwise the same shape). If a
7th boho pattern gets added, add its name to `BOHO_PADROES`, same as
adding a team to `TIMES`. The `variantes` field/UI (photo-swatch picker)
is still real and still used elsewhere — it just turned out to be the
wrong fit for this specific "several distinct standalone products" case;
reach for it only when there's genuinely *one* product in different
colorways (Flamengo's alternate layouts), not a family of separate
products.

**This is now the confirmed standard for any future product group**
(2026-09-22: "ficou certo agora... quero que você mantenha isso como
padrão para as coisas que vou te pedir" — after the boho detour above).
When the user asks to add a new *group* of related products, go straight
to: separate `Modelo`s + a curated name list in `lib/` + a generic cover
`Modelo` rendered via `CoverLinkCard` in the general grid + a dedicated
`app/<group>/page.tsx` grid page + excluding the group's names from
`HIDDEN_FROM_GRID` in `app/categoria/[slug]/page.tsx`. Don't propose the
`variantes` picker for a new group and don't re-derive this structure from
scratch — copy `/times` or `/boho`.

**`Modelo.variantes?: string[]` (added 2026-09-21)** holds extra photos of
the same model in other color arrangements (e.g. Flamengo's alternate
red/black layouts) — `imagemUrl` stays the primary/cover photo, `variantes`
are additional ones. Admin support is capped at 5 extra slots
(`fotoVariante2`..`fotoVariante6` fields in `updateModeloAction`, generated
via a `[2,3,4,5,6].map(...)` in `app/admin/page.tsx`, so 6 total photos per
model) rather than an open-ended list — raised from an initial cap of 2 the
same day to fit "Cadeiras boho" (6 distinct patterns). Bump the array
literal in both files together if a model ever needs more than 6.
`ModeloCard` shows the variants as a gallery on the photo itself (prev/next arrows plus a thumbnail row overlaid at the bottom, hover previews; redesigned 2026-09-29 after the user found the old below-the-photo "Cor: Variação 1" swatch row "estranho" — kept on the photo so cards with/without variants stay the same height),
but **only in the "Sem nome" state** — a personalizado model always shows
its own single photo, no variant picker, since no personalizado model has
more than one photo yet.

**`Modelo.fotosExtras?: string[]` (added 2026-09-29)** holds extra photos
that are NOT a choice — other angles, or other customers' names on a
"personalizado" model. The card gallery shows `imagemUrl`, then `variantes`
(counted as "N cores", sent with the order as "Opção N"), then
`fotosExtras` (counted as "N fotos", never sent as a choice). A
personalizado sibling's gallery is its own `imagemUrl` + `fotosExtras`.
First populated by a script from `~/Pictures/cadeiras de praias/` (the
user: "faz do mesmo jeito para todas as cadeiras");
editable in /admin since 2026-09-29 ("Mais fotos": thumbnails with a remover checkbox + a multi-file input, capped at 8 per model in updateModeloAction).

**Personalizado now has a real name input.** When "Personalizado" is
selected, `ModeloCard` shows a text field for the customer's name/apelido;
it's threaded into both the cart (`CartItem.nomePersonalizado`, shown in
`CartDrawer` and included in the consolidated WhatsApp message) and the
card's own quick "Pedir direto pelo WhatsApp" link. The cart item's `id`
incorporates the typed name (`${categoriaSlug}:${modeloId}:${nome}`) so two
different names for the same model become separate line items instead of
just bumping quantity on one.

`app/admin/actions.ts` Server Actions default to a 1MB body limit in
Next.js — raised to `10mb` in `next.config.ts`'s
`experimental.serverActions.bodySizeLimit` after a ~2.9MB photo silently
failed to upload for close to two minutes with no error surfaced anywhere
(see "Content model" above for the incident). If a future upload never
confirms, suspect this before Blob propagation delay.

Categories are flat (no parent/subcategory nesting) — each has its own
`modelos` array. `/categoria/[slug]` and the homepage are `force-dynamic` and
read live from `getContent()`, so there's no `generateStaticParams`/build-time
category list anymore. A `Modelo` shows its uploaded photo (`imagemUrl`,
served via `next/image` — remote pattern for
`*.public.blob.vercel-storage.com` is in `next.config.ts`) when present, else
falls back to the `WeavePattern` swatch built from its `corA`/`corB`.

`lib/nav.ts` still holds `SITE_URL` and the static nav/footer link lists —
those aren't admin-editable (nav structure isn't "content" the same way text
is), but note the nav hardcodes `/categoria/cadeiras|bolsas|espreguicadeiras`
— if the admin renames or deletes one of those three category slugs, that nav
link 404s. `lib/urls.ts` has `whatsappUrl(numero, mensagem)` /
`instagramUrl(handle)` — both now take the number/handle as an argument
(sourced from `content.site`) rather than a hardcoded constant.

Copy is in Brazilian Portuguese, informal but not sloppy ("você", not "tu"
or formal "senhor(a)"). Policy pages (`politica-de-*`, `termos-de-uso`) are
intentionally honest about being a small WhatsApp-order business — don't add
fabricated legal identifiers (CNPJ, address) unless the user supplies them.

## Offer, SEO & caching (2026-09-29 improvement pass)

- **Commercial terms live in `lib/offer.ts`**, not in admin content: chair
  price R$ 449,90, up to 4x on card (with the card fee, so never write "sem
  juros"), shipping quoted by CEP (see "Shipping" below — no more free shipping), production in up to 5 business
  days, coupons are managed in the admin (see "Coupons"; SENTARTE = 5% off from 2 chairs), 2% off paying with Pix (stacked on the final total). Only the `cadeiras`
  category shows a price (`CATEGORIA_COM_PRECO`). A chair with a woven name
  costs `PRECO_CADEIRA_COM_NOME` (R$ 489,90) — `precoCadeira(comNome)`; the
  cart prices each line by whether it has `nomePersonalizado`, and every
  chair card offers the Sem nome/Personalizado toggle (name required to add
  to cart), not only models with a "<Nome> personalizado" sibling photo.
  Exception: `DESENHO_TEMAS` models (animes/desenhos) are already a
  personalized design — always the personalized price, no name toggle
  (`ehDesenho` in `ModeloCard`, `CartItem.personalizada`,
  `precoItemCadeira()`); /desenhos uses `<OfferStrip soPersonalizada />`. Used by `OfferStrip`
  (homepage band + compact under catalog headers), `ModeloCard`, the cart
  drawer totals/WhatsApp message, the FAQ and `politica-de-envio`.
- **`CATEGORIAS_OCULTAS` (bolsas, espreguicadeiras)** are filtered out inside
  `getContent()` itself, so every public page/nav/sitemap/search drops them
  while the data stays in Blob and editable in `/admin` (which reads via
  `getAdminContent()`, unfiltered and uncached). User: "ainda não" — they may
  come back; remove the slug from the set to restore.
- **Public content reads are cached across requests** (`unstable_cache`, tag
  `site-content`, 5 min) — see the comment in `lib/content-store.ts`. Admin
  saves call `updateTag` via `revalidateSite()`, so edits still appear on the
  next request. Functions are pinned to `gru1` (São Paulo) in `vercel.json`.
- SEO: no canonical/og:url in the root layout (it made every page claim to
  be the homepage); each page uses `pageMetadata()` from `lib/seo.ts`.
  JSON-LD via `components/json-ld.tsx`: `Store` in the layout, `FAQPage` on
  /faq, product `ItemList` with the price on /times, /boho, /desenhos.
  Search Console is verified (2026-10-05) by the file `public/google590b889b4b231e43.html` — never delete it. `GOOGLE_SITE_VERIFICATION` env var (optional, unused) feeds the Search Console
  meta tag. `@vercel/analytics` is mounted in the layout.
- Brand is spelled **SentArte** (matches `site.nome` in the admin content).
- The header's admin (person) icon was removed — it read as a customer
  login. Reach the panel at `/admin` — "Área do ateliê" lock link at the end of the phone ☰ menu and in the footer's "Institucional" list (2026-10-06; it was in the footer's bottom corner, under the WhatsApp button). The floating WhatsApp button (`components/whatsapp-float.tsx`) hides while the footer (`#rodape`) is on screen.
- Homepage: `CategoryBento` now shows the four collection cover cards
  (times/boho/desenhos/monte a sua) instead of category tiles. (A homepage
  mini live preview, `PreviewPromo`, was added and then removed the same day
  at the user's request — the flat chair illustration didn't look good.) `WhatsAppFloat` is the fixed bottom-right contact button.

## Monte a sua trama builder (2026-09-29)

**2026-10-02 update:** the base photo is now a frame of the user's second
clip (`public/monte/cadeira-trancada.{jpg,png}`, 464x832, higher camera so
the seat is visible) — regions in `lib/chair-render.ts` were re-measured
for it (ENCOSTO + ENCOSTO_QUAD trapezoid, LATERAIS, ASSENTO polygon), crop
CORTE_Y0=150. The seat takes a pattern too (`Opcoes.formaAssento`, detail
color, cells mapped in the seat's perspective by row edges); "Desenho do
assento" chips in step 1; link param `fa`. The intro clip/empty frame are
still from the first video (different angle) — a better matching clip would
make the transition seamless. Shape grid has Encosto / Assento tabs (one grid,
`parte` decides which shape it sets). Backrest pattern/name x is measured
between the trapezoid's edges on each row, so pattern columns follow the
slanted strands; backrest pattern area = MARGEM_TOPO 80 / MARGEM_BASE 30 /
MARGEM_LADO 14 (user-marked box, 2026-10-02) — patterns, figures and the
name stay inside it (meio-a-meio excepted); the seat's back band (y<504) and front band (y>=628) never
get pattern — only the vertical strands' color (user 2026-10-02). Seat pattern
and name only go on the flat panel between the side tubes
(`ASSENTO_PAINEL`, kept inside the curved side margins and slanted with the
seat), size `escalaAssento` 0.4-2 (link `ea`; above 1 the figure is cut at the panel edge), on a fixed 60x27 grid so figures fit whole and
centered; the name can go on the seat instead of the backrest
(`Opcoes.nomeAssento`, link param `na`) and then replaces the seat figure.
Shape thumbnails are flat (`desenharMiniatura`), not photo crops. **150 shapes per tab (600 visible) since 2026-10-03** — the user asked to remove everything that looked alike: `FORMAS_OCULTAS` in `lib/formas-extras-3.ts` hides 87 near-duplicates (numbered variants of stripes/checks/dots/zigzags, extra numbers...) from the grid only; their tests stay so old `/c` links still render — never delete a shape key, hide it. Batch 3 (`lib/formas-extras-3.ts`) adds generated team crests (7 outlines × interiors, 45 — "mais variações de escudo"), geometric figures, boho kilims/medallions/figures/textures, and 149 pixel icons in `lib/formas-icones.ts` converted from Phosphor Icons (MIT — license text kept in that file's header; regenerate with the scratchpad rasterizer, don't hand-edit). Before adding shapes, check new ones against the existing grid for look-alikes. The original ones are
`case`s in `celulaDaForma`; the 120 added 2026-10-02 live in
`lib/formas-extras.ts` (`FORMAS_EXTRAS` tests + `ROTULOS_EXTRAS` labels, and 200 more in `lib/formas-extras-2.ts` — repeated sprites/cells there draw only whole pieces,
pixel figures auto-fitted and centered). The seat grid is 61 columns (odd)
so centered shapes have a true middle; the seat panel is centered on the
chair's middle x=223 (ASSENTO_MEIO_X), which is also the 3-color split.

`/personalizar` is `components/chair-builder.tsx`, a 4-step builder
(trançado, cores, nome, pronto) built on the REAL chair from the user's
weaving clip instead of a drawn illustration (the old flat SVG
`Configurator`/`ChairPreview` and the Press Start 2P font were removed —
the user said it "não ta legal" and didn't want anything paid, e.g. AI 3D
services). Flow (since 2026-10-06 the builder OPENS directly on step 1 with the woven chair — the empty frame `cadeira-vazia.jpg` and the "Começar a montar" intro were removed, user) — before that: empty frame → "Começar a montar" went STRAIGHT to step 1 (since 2026-10-05 the
weaving clip no longer plays inside the builder — user didn't want to wait; it
still loops in the page header) → from then on a canvas repaints `public/monte/cadeira-trancada.jpg`
(clip frame at ~1.75s, black/white weave, no name) via
`lib/chair-render.ts` `pintarCadeira()`: every webbing pixel keeps the
photo's brightness (strand texture, light) and is recolored as main thread
(A, originally black) or detail thread (B, originally white); the backrest
panel also gets the weave shape and the name (`lib/pixel-font.ts`, 5x7
bitmap; size slider; position set by dragging on the canvas in the Nome
step — `posicaoNoEncosto()`, clamped to the area between the plain
MARGEM_TOPO/MARGEM_BASE bands, which the weave shape never enters either
(except "meio-a-meio", split top to bottom like real team chairs);
optional third color (`Opcoes.corC`, "Usar 3 cores" toggle in the Cores
step) splits the main/vertical thread down the middle (the seat is always
the main color only — no detail-color stripes, user 2026-10-02) (left corA, right
corC) on the backrest and seat — works with every shape; "triangulo-grande"
reproduces the three-color chair the user showed (a separate side-strap
color was added and then removed at the user's request, 2026-09-30 —
side straps always use corB); shape size `escalaForma` (0.35-1, draws a scaled copy in a box of
the name area) + `posForma` set by dragging in step 1 when reduced — a
reduced shape is not cleared by the name band, and a new name starts on
the opposite half; shapes
are grouped in tabs (Básicos / Estilo time / Estilo boho / Divertidos) via
`FORMAS[].grupo` in the builder;
). Regions (ENCOSTO/LATERAIS/ASSENTO) are hand-measured pixel
coordinates of that 480x848 frame — re-measure if the base photo changes.
The clip's frames aren't pixel-aligned (it's AI-generated; the background
shifts), so the webbing can't be found by diffing the two frames.
Frames were extracted with `ffmpeg-static` (npm, free) — not a project
dependency. A sharper pair of real photos (empty frame + fully white-woven,
same camera position) would look better; the user was told this.

## Seat side straps (2026-10-13)

User: the backrest's horizontal side straps are the detail color, the seat's should match. `ladoDoAssento()` in `lib/chair-render.ts` paints the seat webbing left/right of the pattern panel (the panel's slanted edges extended, y 488–626) in `corB`, like `LATERAIS` on the backrest. The front/back bands of exposed vertical strands stay the main color.

## Mobile & navigation (2026-09-30)

- Every inner page has a "Voltar" (`components/back-link.tsx`) at the top —
  `PageHeader` renders it (prop `voltarPara` = fallback when the visitor
  didn't come from another page of the site; /times, /boho, /desenhos fall
  back to /categoria/cadeiras). The user had been tapping the logo to go back.
- The site header is `sticky` on the `<header>` element itself (before this
  the sticky class sat on its only child, so it never actually stuck).
- Phone layout choices: homepage collection cards 2 per row (`CoverLinkCard
  compacto`), homepage team showcase is a sideways-swipe row
  (`TeamGrid deslizar`), product photos square below `sm`, smaller section
  padding below `md`, /personalizar hides its header clip below `md` and the
  builder keeps the chair full size (a shrinking pinned band felt jumpy —
  user video 2026-09-30) and instead fades in a small live mini preview at
  the bottom-right while the big chair is scrolled out of view (phones only;
  on desktop the chair column is sticky and sized to the viewport height). Size controls (− % +) live under the chair and under the mini
  preview, editing the backrest shape / seat figure (step 1) or the name
  (step 3); seat name size `tamanhoNomeAssento` (link `tna`) never cuts the name.
- The one saturated color allowed in customer-facing chrome is `verde`
  (`--verde` in globals.css), and only on the builder's go-buttons
  (Começar a montar with the `.pulso-verde` ring, Próximo, Pedir pelo
  WhatsApp) — the user asked for a "cor chamativa verde, de validação".
- Homepage carousel: 4s per photo, order boho-2 / boho / times (user's
  pick); phones show a square photo frame (object-cover — the user wanted
  every slide to fill it like the square times photo, no letterbox) with
  the phrase/buttons below it; desktop unchanged.
- Homepage "Nossas cadeiras" row (every team, boho and desenho chair, all
  screen sizes, since 2026-10-02) drifts by itself and loops (`AutoScrollRow`:
  a duplicated, `inert` second set marked `data-loop-start`; pauses 3.5s
  after touch). No scroll-snap there — snap fights the sub-pixel drift.
- Mobile check workflow: Playwright (installed only in the session
  scratchpad, not a project dependency) with the iPhone 13 profile at
  deviceScaleFactor 1 — full-page shots at 3x blank out past ~16k px.

## Shipping (2026-10-03)

Free shipping was removed from the whole site (user). Shipping is quoted by CEP: `lib/frete-servidor.ts` calls Melhor Envio's calculate API (cheapest carrier) from `FRETE_CEP_ORIGEM` with the packed-chair size in `FRETE_CAIXA` ("altura,largura,comprimento,pesoKg") and `MELHORENVIO_TOKEN`. **Espírito Santo CEPs (29xxx) ship free, but this must never be announced on the site** — the customer only sees "Grátis" after typing an ES CEP. `/api/frete` serves the cart (CEP field under the subtotal, remembered in localStorage) and the checkout form (`lib/use-frete.ts`); `/api/checkout` recomputes it and adds a "Frete" item to the Mercado Pago preference (the Pix 2% applies to the chairs only). Until the Melhor Envio env vars exist, non-ES CEPs show "Combinado pelo WhatsApp" and can't pay online.

## Chair sizes (2026-10-03)

`lib/medidas.ts` holds the specs (on /personalizar shown INSIDE the header under the text since 2026-10-06 — `<MedidasCadeiras embutido>`, folded in a details box on phones; the header logo scrolls to the top when already on the homepage) from the atelier's own card (infantil, fixa 1 posição, reclinável 8 posições — also 4 and 6): shown by `components/medidas-cadeiras.tsx` on the homepage (after MaterialSpec), /categoria/cadeiras and /personalizar, plus a FAQ entry. The homepage "Escolha a sua cadeira" block no longer has a "Ver todos os modelos" link (user: the 4 cards already cover everything). `FRETE_CAIXA` on Vercel is the folded fixed chair shipped in a plastic bag (no box — user): weight 2.1 kg (2 kg chair + 100 g plastic, user), size 10x56x76 cm (started as an estimate; the user said to keep it, 2026-10-03).

## Shape search & testimonials (2026-10-03)

- The builder has a "Buscar trançado" box above the style tabs: accent-insensitive match on the shape label across all four tabs (tabs show unselected while searching; clicking a tab clears the search).
- `SiteContent.depoimentos` (customer name, optional city/photo, text), managed in /admin ("Depoimentos de clientes", needs GITHUB_TOKEN to save). The homepage section `components/home/depoimentos.tsx` renders only when there is at least one — at the bottom, just before the contact CTA, as small square thumbnails beside the quote (user 2026-10-05). Only real customer messages — never invent testimonials.

## Chair picture in the cart (2026-10-03)

The builder's cart item uses `imagemUrl: /api/cadeira?<choices>` (the same server render as the WhatsApp preview), so the cart shows the exact chair instead of a weave swatch; `CartDrawer` loads `/api/` images `unoptimized` with object-contain. The cart item id is the encoded design, so two different chairs never merge.

## Chair picture in the WhatsApp message (2026-10-02)

wa.me links can't attach images, so the builder's WhatsApp message carries
`/c?<choices>` (`lib/chair-link.ts` packs the design into the query
string). `/c` sets og:image to `/api/cadeira?<choices>`, which re-renders the
chair server-side with the same `pintarCadeira()` on
`public/monte/cadeira-trancada.png` (pngjs) — WhatsApp shows it as the link
preview. Nothing is stored. Catalog card photos use object-cover (fill the
frame, no white bands — user 2026-10-02).

## Online payment — Mercado Pago Checkout Pro (2026-09-30)

- The cart drawer shows "Pagar agora (Pix ou cartão)" only when the
  `MERCADOPAGO_ACCESS_TOKEN` env var is set on Vercel AND the cart has only
  chairs (fixed price). It opens `CheckoutForm` (delivery details, ViaCEP
  lookup) → POST `/api/checkout` → Mercado Pago preference → redirect.
  Pix: Pix-only preference at `totalPix`; card: card-only, up to
  `PARCELAS_MAX` installments at `total` (installment interest is whatever
  the Mercado Pago account is set to charge the buyer).
- `/api/checkout` recomputes every amount from `lib/pedido.ts`
  (`calcularPedido`) — never trusts browser prices.
- Mercado Pago sends the buyer back to `/pedido?payment_id=…`; that page
  confirms the status with `GET /v1/payments/{id}` before saying "aprovado",
  clears the cart, and offers a WhatsApp message with items + paid amount +
  payment id + delivery address (summary kept in localStorage under
  `sentarte-pedido` before redirect). WhatsApp stays the confirmation
  channel (user's choice). No order database and no webhook yet — the
  Mercado Pago dashboard is the record of payments.

## Cart & search

- Added 2026-09-21 (user: "quero a lupinha para as pessoas pesquisarem, o
  carrinho... e o negócio de usuário adm"). Both are intentionally simple —
  no backend, no accounts.
- **Cart**: `lib/cart-context.tsx` (`CartProvider`/`useCart`, "use client")
  holds cart state in memory and mirrors it to `localStorage` — there is no
  server-side cart, no database table, nothing admin-editable. `CartProvider`
  wraps everything in `app/layout.tsx`. `components/add-to-cart-button.tsx`
  is the primary CTA on `ModeloCard` (adds one item, opens the drawer);
  `components/cart-drawer.tsx` is the slide-over (qty steppers, remove,
  "Esvaziar carrinho"). Checking out ("Finalizar pedido no WhatsApp") builds
  *one* consolidated message listing every line item and opens
  `whatsappUrl()`, then clears the cart — there's still no payment step, the
  cart only changes how the WhatsApp message gets composed (one order vs.
  one message per model). `ModeloCard` also keeps a small secondary "Ou
  pedir direto pelo WhatsApp" link for a single-item order that skips the
  cart entirely.
- **Search**: `/busca?q=...` (`app/busca/page.tsx`, `force-dynamic`) flattens
  every category's `modelos`, accent-insensitive-substring-matches against
  `nome`/`descricao`/category `titulo`, and renders results with the same
  `ModeloCard`. The page's own search box is a plain `<form method="get">` —
  no client JS needed for the search itself. The header's search icon is
  just a `Link` to `/busca`.
- **Admin icon**: the header's admin-panel link icon was `LockIcon`, swapped
  to `UserIcon` (a plain person glyph) to match the reference screenshot's
  icon row (search / user / cart). It's still just a `Link` to `/admin` —
  no customer accounts exist, this icon is staff-only, same as before.

## Admin panel

- `/admin/login` — single-admin password login (no username, no user table).
  `ADMIN_PASSWORD_HASH` env var holds `salt:scrypt-hash` (see `lib/auth.ts`);
  `SESSION_SECRET` signs a JWT session cookie (`jose`, HS256, 30-day expiry).
  Both are set on the Vercel project (production/preview/development) —
  they are not in git and there's no `.env.local` for local admin testing;
  test admin changes against the deployed site.
- `proxy.ts` (Next 16's renamed `middleware.ts`) redirects any `/admin/*`
  request without a valid session cookie to `/admin/login`. Every mutating
  Server Action in `app/admin/actions.ts` also re-checks the session itself
  (defense in depth, per Next's own auth guide) — don't remove those checks
  even though proxy already gates the route.
- All mutations are plain Server Actions (`app/admin/actions.ts`) posting
  straight to `/admin`, no separate `/api/admin/*` routes. Photo upload goes
  through the same `updateModeloAction` (a `<form encType="multipart/form-data">`
  with a `File` field) — it `put()`s to Blob under `modelos/` and stores the
  resulting URL on the model.
- To reset the admin password: generate a new `scrypt` hash the same way
  `SESSION_SECRET`/`ADMIN_PASSWORD_HASH` were originally generated (see git
  history around 2026-09-21), then update the env var on Vercel — there's no
  in-app "change password" flow.

## Admin panel redesign (2026-10-05)

The user found the one-page /admin "muito minimalista" and confusing (saved, looked at the site, nothing yet). Now a route group `app/admin/(painel)/` with its own shell (espresso sidebar on desktop, bottom tab bar on phones; the public header/footer are hidden on /admin via `components/fora-do-admin.tsx`): Início (counts, shortcuts, "Últimas alterações" from GitHub commits starting with "Painel:", models missing a photo), Cadeiras (`catalogo`: category tabs, searchable photo grid, add model → goes straight to its editor), one editor page per model (`catalogo/[catId]/[modeloId]`: drag-and-drop photo slots with preview, variants, extra-photo gallery, order up/down, inline delete confirm, warning when the name ties it to /times, /boho, /desenhos — see `lib/admin-grupos.ts`), Depoimentos, Textos e contato.
- Every action returns a `Resultado` (`executar()` in actions.ts) shown as a toast; `AdminForm` (`app/admin/_ui.tsx`) submits by hand through useActionState so a failed save keeps what was typed, and remounts its fields after a successful one. Server pages can't pass render-function children to it (client boundary) — form state for `BarraSalvar`/`SaveButton` comes from context.
- One save = ONE commit: photos are staged with `prepararFoto()` and committed together with the content by `gravarCommit()` (Git Data API) in `lib/github-store.ts` — before, each photo was its own commit and its own redeploy. Commit messages are "Painel: <what changed>" in Portuguese (shown in the panel's history).
- "Site atualizado / Atualizando o site…" chip: `/api/admin/status` compares the serving deploy's `VERCEL_GIT_COMMIT_SHA` with the newest commit on main; polls fast for a few minutes after a save and toasts when the change is live.
- Photos are shrunk in the browser before upload (≤2000px JPEG, also converts HEIC when the browser can decode it).
- Local check: `next start` + Playwright with a session cookie signed with `SESSION_SECRET` from `.env.local`; saving fails locally (no `GITHUB_TOKEN`, it's a Vercel Secret) — which exercises the error toast.

## Site statistics — admin "Acessos" (2026-10-05)

Vercel Web Analytics wasn't enabled and on Hobby can't record searches/clicks, so the site counts itself: `components/rastreador.tsx` (root layout; page views on route change + a capture-phase click listener: `data-rastro` label, else WhatsApp/Instagram links, else the button/link text ≤50 chars; `data-sem-rastro` opts an area out) → `POST /api/e` (bots, the admin's own browser — `sentarte_admin` cookie — and >120/min per IP are dropped) → `lib/estatisticas.ts`, per-day Redis hashes `e:YYYY-MM-DD:{geral,pag,ref,disp,busca,clique,carrinho,hora,local}` + HyperLogLog `:vis` (visitor = one-day sha256 of secret+IP+UA, never stored raw), 400-day expiry. Cart adds come from `addItem` in `lib/cart-context.tsx`; the builder's shape search is sent after 1.5s idle; /busca's `q` rides on the page view. Dashboard: `app/admin/(painel)/acessos` (Hoje/7/30/90 days; 90 days ≈ 900 Redis commands per load).
- Storage: Upstash Redis "sentarte-estatisticas" from the Vercel Marketplace, plan **free**, region gru1, **autoUpgrade=false** (must never bill — the user can't spend money). Env vars `KV_REST_API_URL`/`KV_REST_API_TOKEN` (UPSTASH_REDIS_REST_* also accepted); without them tracking no-ops and the page says it isn't on yet. REST `/pipeline` via fetch, no SDK.
- Privacy page has an "Estatísticas de visita" paragraph — keep it true if tracking changes.
- Local test: scratchpad `fake-redis.mjs` (tiny REST stand-in) + `KV_REST_API_URL=http://localhost:3199`.

## Admin login security (2026-10-05)

`lib/seguranca.ts` + `/admin/seguranca` (sidebar "Segurança"; on phones a header link). All state in the same Upstash Redis as the statistics (`lib/redis.ts`):
- **Phone code (TOTP, RFC 6238, own implementation, no lib)**, turned on by the admin from /admin/seguranca: QR (`qrcode` npm, server SVG) → first code confirms → 8 one-time recovery codes shown once (stored as salted sha256 in a Redis set). Secret stored AES-256-GCM-encrypted with a key derived from SESSION_SECRET (`admin:totp`). Login is two-step: password → short-lived `sentarte_pre` cookie (5 min, path /admin) → code (app code or recovery code; an app code's 30s step can't be reused). Sessions carry `mfa: true`; once the code is on, `verifySession()` rejects password-only sessions. Rotating SESSION_SECRET breaks the stored secret/recovery codes — turn the code off first.
- While it's on, /admin/seguranca also offers "Gerar novos códigos reserva" (confirm with the app code → 8 new ones, old ones die; `novosCodigosReserva()`) and "Escanear de novo no celular" (new QR/secret without turning it off; reuses the setup flow, issues new recovery codes) — the user prefers app codes over recovery codes (2026-10-05).
- **Locked out (lost phone and recovery codes)?** Delete Redis key `admin:totp` (and `admin:reserva`, `admin:totp:ultimo`) with the `KV_REST_API_*` env vars — the panel goes back to password only.
- Login code field: number keyboard for the app code, with a "Usar código reserva (com letras)" toggle to the full keyboard (user 2026-10-05: on the phone recovery codes could not be typed).
- Wrong attempts (password or code) → `admin:falhas:<ip>` (5 per 15 min). History: `admin:log` (last 200: event, ok, city, device, masked IP), shown as a table.
- "Sair de todos os aparelhos" now writes `admin:revogadoEm` in Redis (instant); `content/admin.json` is the old repo-based copy, still honored (max of both).
- `verifySession()` fails closed if Redis errors. Without Redis env vars everything falls back to the old password-only behavior.
- Tested end to end locally (scratchpad `teste2fa.mjs`: fake Redis + a throwaway `ADMIN_PASSWORD_HASH` for "teste123" passed only to the local `next start`).

## Visitors & customers (2026-10-05)

The user asked "quem é o visitante". Anonymous visitors can't be identified (and the privacy page promises not to try); three consented/anonymous alternatives were built, all in the same Upstash Redis:
- **Visit journeys** ("Acessos" → tab "Visita por visita", `app/admin/(painel)/acessos/visitas`): `lib/rastro.ts` gives each tab a random `vid` (sessionStorage `sentarte-visita`) sent with every event; `cmdsDoCaminho()` in `lib/estatisticas.ts` keeps `vj:<vid>` (start/end, city, device, origin, flags carrinho/whatsapp/pagar/pagou/lista) + `vj:<vid>:p` (≤80 steps) for 30 days, index zset `vj`. Server-side steps (`anotarNoCaminho`): went to pay (/api/checkout), paid (/pedido), joined the list. Filters: carrinho / WhatsApp / foi pagar / lista; `?id=<vid>` shows one visit.
- **Started orders / abandoned carts** (admin "Clientes"): /api/checkout saves `pedido:<ref>` (name, WhatsApp, city, items, value, vid; 180 days, zset `pedidos`) after the Mercado Pago preference is created; /pedido marks it paid/pending/refused; the Clientes page also asks Mercado Pago (`payments/search?external_reference=`) for open ones. "Não terminou" = still waiting after 30 min; Início shows a callout for those (last 7 days). WhatsApp follow-up button with a prefilled message. The checkout form says the data is kept for contact about the order.
- **Novidades list**: footer box (`components/lista-novidades.tsx`, required consent checkbox, honeypot, 5 sign-ups/IP/hour) → `/api/interessados` → hash `interessados` keyed by number. Admin can call, remove, or copy all numbers; Início shows a green callout for sign-ups in the last 7 days.
- Privacy page describes all three. Admin nav: Início, Acessos, Clientes, Cadeiras, Depoimentos, Textos e contato, Segurança; on phones the bottom bar is Início/Acessos/Clientes/Cadeiras/Mais (`/admin/mais`).

## Coupons (2026-10-05)

Admin "Cupons" (`app/admin/(painel)/cupons`; phones: Mais → Cupons). Stored in Redis hash `cupons` (by code), paid uses in `cupons:usos` — changes apply instantly, no deploy. `lib/cupom.ts` = shared math (`melhorCupom`: the single biggest discount wins, no stacking; Pix 2% still stacks on top), `lib/cupons-store.ts` = storage/validation (on, valid-until date in Brasília, use limit). Fields: code (A-Z0-9), % or R$, min chairs, valid until, use limit, note, "entra sozinho" (automatic). SENTARTE (5% from 2 chairs, automatic) is seeded once from the old `lib/offer.ts` constants (removed) — the admin may edit/delete it; `cupons:semeado` stops re-seeding. Without Redis the old SENTARTE terms apply (`CUPOM_PADRAO`).
- Cart: "Tem cupom de desconto?" field (`lib/use-cupons.ts`, `/api/cupom` lookup, 30/min/IP, typed code remembered in localStorage and re-checked). `/api/checkout` re-checks the code server-side (`cuponsDoPedido`) and stores it on the order; uses are counted when the order becomes "pago" (`marcarPedido`). WhatsApp-closed orders aren't counted.
- The offer strip's 4th item and the FAQ's multi-chair answer come from the automatic coupon (fallback "Feito à mão" / question hidden).

## Google Business Profile (2026-10-05)

An "Ateliê SentArte" profile already existed (category Artesanato, Serra area, same WhatsApp); the user added the site link to it. Its share link is `site.googleUrl` (content, editable in /admin "Textos e contato"): footer "Avaliações no Google", a card on /contato, and in admin Clientes a "Pedir avaliação" WhatsApp button on paid orders plus a copyable review-request message. If the user later gets the direct "Pedir avaliações" link from the profile dashboard, they can paste it in that field. Profile ownership (verified/managed by the atelier account) wasn't confirmed yet.

## Editable page texts — admin "Páginas" (2026-10-05)

User: "quero editar o Sobre… deve ter telas aonde mexo em cada uma das páginas". `lib/textos-paginas.ts` lists every page with fixed text (home sections, Sobre, Contato, FAQ, Monte a sua trama, Times/Boho/Desenhos headers, Envio, Trocas, Privacidade, Termos): fields (`linha`, `texto`, `imagem` = photo URL — uploaded in the same commit via prepararFoto, "Remover" restores the default photo — and `blocos` = list of {titulo, texto}, optionally `fixo`) and the CURRENT wording as `padrao`. Saved in `SiteContent.paginas[pageId]` — only fields that differ from the default (so improving a default reaches untouched pages). Pages read `textosDaPagina(content.paginas, id)`; rich text renders with `components/texto-rico.tsx` (blank line = paragraph, `{preco}`/`{preco_nome}`/`{preco_pix}`/`{pix}`/`{parcelas}`/`{prazo}`/`{nome}` placeholders from lib/offer.ts, `[words](whatsapp|/path|https://…)` links; `textoSimples()` for titles/JSON-LD). Policy pages share `components/pagina-de-texto.tsx`. Admin: `/admin/paginas` list + `/admin/paginas/[id]` editor (`EditorBlocos` client list with add/remove/reorder), "Voltar ao texto original". Saving commits like other content (site updates in 1-2 min). When adding a new fixed text to a page, add it to the registry instead of hard-coding it. Not in "Páginas": the chair specs table (`lib/medidas.ts`), the builder's own UI texts, and the dynamic FAQ coupon answer.
Three defaults were corrected on 2026-10-05 because they still said orders were WhatsApp-only (FAQ "Como faço um pedido?", Envio production start, Termos intro).

## Photos in the admin: carousel list + "Ajustar" (2026-10-05)

- Homepage carousel photos are a `fotos` field (`carrossel`, max 8) in Páginas → Página inicial (`app/admin/(painel)/paginas/fotos.tsx`: add/remove/reorder/adjust; posts `carrossel.ordem` JSON tokens "u:<url>"/"n:<k>" + `carrossel.novos` files; the action only keeps URLs that were already in the saved/default list). `components/home/carousel.tsx` takes `fotos` (defaults = the 3 original /photos/carousel-*.jpg).
- Every admin photo field (FotoSlot, GaleriaFotos, carousel) has "Ajustar": `app/admin/ajustar-foto.tsx` (react-easy-crop, MIT) — shapes Original/Quadrada/Em pé (4:5)/Deitada (3:2)/Larga (16:9), zoom, rotate; outputs a ≤2000px JPEG File that replaces the field's file (adjusting a saved photo uploads a new copy; in the gallery the old one is marked for removal).
- Neither the chair row nor the top photo carousel pauses on mouse hover any more (user 2026-10-05: "quero que ele continue"); the row still pauses 3.5s after a drag/swipe/wheel, the carousel while keyboard focus is inside it.
- Homepage "Nossas cadeiras" row cards made smaller (user: "muito grande") — 23.5% of the column on desktop, 34% sm, 76% phones — and on every ModeloCard the whole photo is a button that ADDS THE CHAIR TO THE CART (changed the same day from a WhatsApp link — user: "tem que puxar para o carrinho"; personalizado without a name focuses the name field instead). Cards have two buttons: "Comprar" (filled; `comprarAgora` in the cart context adds once — no duplicate — and opens the drawer on the delivery/payment step, `etapa` now lives in the cart context) and "Adicionar ao carrinho" (outline). "Ou pedir direto pelo WhatsApp" stays below.
- Homepage "Nossas cadeiras" row now spans the full screen width (user: chairs should slide out at the screen edges); first card aligns with the text column via `lg:px-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))]`, card widths computed from the viewport so they keep the old size.

## Star reviews (2026-10-05)

`Depoimento.estrelas` (1-5). The homepage testimonials section (`components/home/depoimentos.tsx`) now always renders: stars per card, the average + count, and "★ Já tem a sua? Avalie" (`components/avaliar.tsx` → `POST /api/avaliacoes`: stars, name, city, comment; honeypot; 3/IP/day). Reviews wait in Redis hash `avaliacoes:pendentes` (`lib/avaliacoes.ts`) until approved in /admin → Depoimentos ("Esperando aprovação": edit text/stars, add a photo, Aprovar e publicar → becomes a Depoimento via commit; or Recusar). Início shows a callout while some wait. The admin's own testimonials get a stars select too, and existing ones can get stars ("Salvar estrelas"). After sending, the customer is invited to also review on Google (`site.googleUrl`). No AggregateRating JSON-LD on purpose (self-serving reviews aren't eligible for Google stars). Privacy page default has an "Avaliações" section.

## Chair types in Monte a sua trama (2026-10-05)

Only the builder offers a chair type (user: no photos, chosen only there): Infantil R$ 399,90 / with name R$ 429,90, Normal R$ 449,90 / 489,90, Reclinável 8 posições R$ 549,90 / 569,90 — `TIPOS_CADEIRA` in `lib/offer.ts`, `precoCadeira(comNome, tipo)`. Selector above the builder steps with prices + the type's specs (from `lib/medidas.ts`); the preview stays the normal chair (a note says so). The type travels as `Opcoes.tipo` / link param `tc`, `CartItem.tipoCadeira` (missing = normal), the WhatsApp message ("Tipo: …"), the cart line name, and `ItemDoPedido.tipoCadeira` — /api/checkout and /api/frete sanitize it with `tipoValido()` and price it server-side. Shipping quotes one Melhor Envio product per type (`calcularFrete(cep, porTipo, valor)`): normal = `FRETE_CAIXA`; infantil/reclinável = `FRETE_CAIXA_INFANTIL` / `FRETE_CAIXA_RECLINAVEL` env vars, or estimates researched 2026-10-06 (market Mor frames + 200 g/400 g rope + 100 g bag: infantil 8×42×53 cm 1.2 kg; reclinável 12×56×82 cm 2.4 kg).

## Cleanup (2026-10-05)

Ran `npx knip` (no unused source files). Removed: unused assets `public/brand/bem-vindo.png`, `public/photos/hero-beach.jpg`, `public/photos/rope-texture.jpg`, `public/catalogo/flamengo.jpg`; dead `UserIcon`; needless exports; the Vercel Blob hosts from the CSP and `images.remotePatterns` (`blob:` stays for admin previews); `@vercel/analytics` (Web Analytics was never enabled on the project — it recorded nothing; stats are our own, see "Site statistics"); the create-next-app README. Kept on purpose: `public/google590b889b4b231e43.html` (Search Console), `lib/chair-render.ts` / `lib/formas-extras-2.ts` exports used by offline render scripts. Notes above that mention those removed files are historical.

## Pix inside the site (2026-10-06)

User didn't want buyers sent to the Mercado Pago page. Pix is now paid INSIDE the cart drawer: `/api/pix` creates a Payments API Pix (`payment_method_id: "pix"`, 30-min `date_of_expiration`, idempotency key `<ref>-pix-site`) and returns the QR (`qr_code_base64`) + copia e cola; `components/pix-no-site.tsx` shows them and polls `/api/pix/status` (checks `external_reference` = this order) every 4 s; when approved it marks the order paid and goes to `/pedido?payment_id=…&external_reference=…`, which confirms again, clears the cart and offers the WhatsApp summary. Mercado Pago requires the payer's e-mail for this → the checkout form now has an e-mail field (required only for Pix). **Card inside the site too (2026-10-06):** `components/cartao-no-site.tsx` loads Mercado Pago's SDK v2 and the **Card Payment Brick** with `NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY` (Vercel env, Production; inlined at build), max 4 installments; the brick returns a one-time card token → `/api/cartao` recomputes the amount and charges it via the Payments API (idempotency key from the token), maps refusal `status_detail` to Portuguese messages, marks the order paid/pending/refused, then goes to /pedido. The card number never touches our server. Fallback link "Prefere pagar na página do Mercado Pago?" still uses Checkout Pro (`/api/checkout`). CSP in next.config.ts allows the Mercado Pago/Mercado Libre/mlstatic hosts (script, style, img, font, connect, frame). No 3-D Secure handling yet — if many cards come back `pending_challenge`/refused, add it. Order math shared by both in `lib/checkout-servidor.ts` (`prepararPedido` / `registrarPedido`).

## Security (2026-09-30 pass)

- Security headers + CSP in `next.config.ts` (`headers()`), `poweredByHeader:
  false`. If you add a new external resource (script, image host, fetch
  target), add it to the CSP or it will be silently blocked.
- Admin login: 1s delay per wrong password, 15-min lockout per IP after 5
  (in-memory per instance). Sessions last 7 days; "Sair de todos os
  aparelhos" writes `admin/sessoes-revogadas.json` to Blob and
  `verifySession()` rejects tokens issued up to that time (proxy.ts only
  checks the signature; the page/actions enforce revocation).
- Admin uploads accept only real JPEG/PNG/WebP (type + magic bytes), ≤10MB.
- `/admin`, `/api/`, `/pedido` are disallowed in robots and `/admin` is
  noindex. `/pedido` only trusts a payment whose external_reference matches
  the URL's.
- Keep `next` patched (`npm audit --omit=dev`) — upgraded 16.3.5 → 16.3.8 for
  GHSA-vcvr-r3jv-pc5j.

## Before shipping a change

Run `npm run build` (Next 16 + Turbopack; also runs the TypeScript check) and
`npx eslint .` — both must be clean. Both succeed without any env vars set
locally, since `force-dynamic` pages that touch Blob/session data never
execute during `next build`. `npm run dev -- -p <port>` for local review of
non-admin pages; check `netstat -ano | grep :<port>` before reusing a port,
dev servers from earlier sessions can linger.

## Deploy

Vercel project `sentarte` on the `ateliesentarte@gmail.com` account (team slug
`ateliesentarte-4506`, since 2026-09-24). Production domain is **`sentarte.com.br`**
(since 2026-10-15; registered at Registro.br in the business owner's name, DNS in
Registro.br advanced mode: A `@`→76.76.21.21, CNAME `www`→cname.vercel-dns.com;
`www` 308-redirects to the apex). `SITE_URL` in `lib/nav.ts` must match it —
Mercado Pago `notification_url`s are built from it. The old alias
`sentarte.vercel.app` (reclaimed 2026-09-29) and `sentarte-ten.vercel.app`
redirect to the `.com.br`. GitHub repo `guitrindd3/sentarte`. The Vercel
project is Git-connected (as of 2026-09-20) — push to `main` and it
auto-builds/deploys; no need to hand-inline files through the Vercel MCP
`create_deployment` tool anymore (that was the workaround used before the
Git connection existed). SSO/Vercel Authentication protection is disabled on
this project on purpose so the public site isn't gated. A Vercel Blob store
(`sentarte-content`) is attached to the project — `BLOB_READ_WRITE_TOKEN` is
auto-provisioned by Vercel, don't hand-set it.

## Speed pass (2026-10-06)

User: "o site está muito lento". Public pages (/, /times, /boho, /desenhos, /personalizar, /sobre, /contato, /faq, policies, /categoria/[slug] via generateStaticParams) are no longer `force-dynamic`: `export const revalidate = 600` → pre-rendered, served from cache (`x-nextjs-cache: HIT`), rebuilt at most every 10 min and on every admin save (`revalidateSite()` = `revalidatePath("/", "layout")`). /busca, /c, /pedido stay dynamic. Anything a public page reads at render time must be cacheable: Redis reads use `fetch` with `no-store`, which forces the page dynamic — so the offer strip/FAQ use `cuponsDaVitrine` (`unstable_cache`, tag `cupons`, 10 min); the coupon admin actions call `updateTag("cupons")` + `revalidateSite()`. Cart/checkout/`/api/cupom` stay live. Don't add per-request reads (cookies, headers, live Redis) to these pages — use a client component + API route instead.
The "Monte a sua trama" clip was re-encoded (690 KB → 165 KB, no audio, faststart; ffmpeg-static in the scratchpad) and has a poster `public/videos/monte-sua-cadeira.jpg` (its first frame) — before, it showed a black box until it loaded.

## Orders after payment: webhook, sale alerts, labels, tracking (2026-10-06)

User asked for 4 things at once ("vamos fazer o 4, 5, 6 e 7"):
- **Mercado Pago webhook** `app/api/mercadopago/route.ts`: every payment (Pix, card, Checkout Pro) is created with `notification_url` → here. Only the payment id is read from the body; status/reference come from `GET /v1/payments/{id}` with our token. `marcarPedido()` (lib/clientes.ts) is now the single place that, on the FIRST transition to "pago" (Redis `pedido:<ref>:pago` SET NX), counts the coupon use, notes the visit journey and sends the sale alert — callers (webhook, /api/pix/status, /api/cartao, /pedido) just call it.
- **Sale alerts** `lib/avisos.ts`, admin **Avisos e envio** (`/admin/avisos`, sidebar + Mais): phone push via ntfy.sh (free app, no account; random secret topic in Redis `avisos:ntfy`; push carries only value/item count/city) and e-mail from the atelier's Gmail to itself with a Google app password (AES-GCM encrypted with `cifrar()` from lib/seguranca.ts, key `avisos:gmail`; nodemailer 10). Vercel Marketplace Resend was not used: it requires owning a domain. "Mandar aviso de teste" button.
- **Full order data**: checkout now asks **CPF** (required, check digits `cpfValido()` in lib/pedido.ts, never kept in localStorage); orders store `entrega` (full address, e-mail, CPF), `porTipo`, `frete`, `pagoEm`, `etapa` (producao/enviado/entregue) + `etapaEm`, `rastreio`, `transportadora`, `envios`, `etiquetaUrl`. Orders from before 06/10 only have the city. Privacy page default text updated.
- **Admin order page** `/admin/clientes/[ref]`: items, address (copy), steps buttons, tracking code form (filling it moves to "enviado"), WhatsApp message with the tracking link; home callout "N pedidos pagos para fazer e enviar".
- **Melhor Envio labels** `lib/melhor-envio.ts` + `etiqueta.tsx`: quote one package per chair → `POST /me/cart` (one shipment per chair, non_commercial, sender from "Remetente" in /admin/avisos, Redis `envio:remetente`, prefilled from `GET /me`) → optional "Pagar com o saldo e gerar etiqueta" (`/me/shipment/checkout` + `generate` + `print` mode public) → "Atualizar rastreio" (`GET /me/orders/{id}`: tracking, posted/delivered moves the step). "Tirar do carrinho" before paying. Needs MELHORENVIO_TOKEN with cart/checkout/generate/print/tracking scopes — a 401/403 shows a message telling the user to create a token with all shipping permissions.
- **Customer tracking** `/acompanhar` (order number = first 8 chars of the ref, `codigoDoPedido()`, Redis index `pedido:cod:<COD>`, + last 4 WhatsApp digits, 15 tries/IP/hour) → `/acompanhar/<ref>` (the UUID is the secret; page shows first name, city, items, steps, tracking link via melhorrastreio.com.br — never address/phone/CPF). Linked from /pedido (shows the number), the footer and the admin WhatsApp message. `/acompanhar/` disallowed in robots.

## Shape tabs: ten categories (2026-10-09)

User: "coloca 6 categorias... divide as imagens (de animal, de formas)... em cada um 100 formas", then the same day "quero 10 opções, cada um com 100 imagens". The builder's shape grid now has ten tabs — Básicos, Geométricos, Time, Esportes, Boho, Natureza, Bichos, Praia e mar, Comidas, Divertidos (1041 visible shapes, every tab ≥ 100) — defined in `lib/formas-categorias.ts` (`CATEGORIAS`). The shape batches (`formas-extras*.ts`, `formas-icones.ts`, `formas-gatos.ts`) still declare their original four groups; `MUDOU` in that file moves shapes to the tab where they fit best (plain stripe/colour layouts from Time → Básicos, figures/symbols/optical → Geométricos, every animal → Bichos). Shape keys never change, so old `/c` links still render. `lib/formas-extras-4.ts` adds 51 pixel animals, 10 sport, 10 beach/food, 5 boho figures, 31 plain repeat patterns and 6 geometric figures (each tab ≥ 100 visible shapes). New figures were reviewed on contact sheets rendered through `/api/cadeira` before shipping — keep doing that, and check new ones against the grid for look-alikes. Tabs are a grid: 3 per row on phones, 5 per row from `sm`. `lib/formas-extras-5.ts` (316 shapes) holds hand-drawn pixel figures plus Phosphor Icons (MIT, fill weight, rasterized 18x18 with sharp in a scratchpad script — license kept in the file header); figures that didn't read well as weaving were dropped after review.
- `lib/formas-boho-tribal.ts` (2026-10-09, user: "mais estilo tribal... que preenchem a cadeira inteira, mais 20"): 44 all-over boho tribal patterns (kilim, navajo, asteca, mud cloth, chakana, shipibo, berbere, kente, tapete persa, ciranda…) tiled from the panel center. 2026-10-10 ("vi que tinha muitos repetidos"): 16 boho look-alikes were added to `FORMAS_OCULTAS`; to find look-alikes compare every shape's 29×29 grid with `celulaDaForma` (Jaccard on "on" cells ≥ 0.55) AND look at a thumbnail sheet — shifted/scaled repeats only show up visually. Shape keys must match `^[a-z-]{2,24}$` (chair-link.ts) — a longer key silently renders as "lisa".
- `lib/formas-boho-culturas.ts` (2026-10-10, user: "formas meio egípcias, meio barroco, meio indígena... 10 de cada"): 30 boho shapes — Egyptian (olho de Hórus, ankh, escaravelho, friso…), baroque (flor-de-lis, voluta, damasco, arabesco, moldura…) and Brazilian-indigenous-inspired (cocar, muiraquitã, marajoara, kayapó, casco de jabuti, pintas de onça…). `ladrilho()` there tiles a sprite over the whole panel (edges may cut it), unlike `repetido()` which only places whole copies.
- `lib/formas-gatos.ts` (2026-10-08): 12 cats from a chart image the user sent (`figuraGrande`, less margin so ~24-cell figures stay 1:1).

## Product pages /cadeira/<slug> (2026-10-19)

User wanted "página própria para cada cadeira". `lib/produtos.ts`: `produtosDaLoja()` = every buyable chair in the `cadeiras` category (cover models Time do coração / Cadeiras boho / Animes e desenhos / Monte a sua trama excluded; a "<Nome> personalizado" lives on its base's page), slug from the name (`slugDoModelo`, accents stripped — **renaming a model in /admin changes its URL**), `relacionados()` (same group first). `app/cadeira/[slug]/page.tsx` (SSG + revalidate 600): breadcrumb, `components/produto-compra.tsx` (big gallery with zoom, Sem nome/Personalizado, frete by CEP via `useFrete`, Comprar/carrinho, WhatsApp), "Como ela é feita" (editable in Páginas → "Página de cada cadeira", id `cadeira`), `MedidasCadeiras`, "Você também pode gostar", the site-wide `Depoimentos` (reviews are not per chair). JSON-LD Product + BreadcrumbList, og:image = the chair photo, all pages in sitemap.xml. The card and page share their choice logic in `lib/use-escolha-modelo.ts`; `ModeloCard`'s photo, name and "Ver detalhes, medidas e frete" link to the page (`caminhoDoModelo`) — the photo opened the cart before (user changed it 2026-10-19).

## Sales features batch (2026-10-19, user: "faz tudo")

- **Share the built chair**: step 4 of `chair-builder.tsx` has "Mostre para alguém": `compartilhar()` = Web Share with the PNG (files) + `/c?` link, else share the link, else copy it; plus a wa.me/?text= "Mandar para um amigo" (no number = contact picker).
- **Top strip calendar** `components/faixa-natal.tsx` above the header (layout), schedule in `lib/faixas-calendario.ts` (user 2026-10-20: "deixe programado sempre"): every year, computed from the date: Férias de janeiro (deadline 12/01), Carnaval (Easter − 50), Dia das Mães/Pais (2nd Sunday May/Aug), Namorados 12/06, Crianças 12/10, Natal, Réveillon (deadline 09/12). Each gets a "peça até {data}" strip ending `antecedencia` days (default 21) before the date and starting ≤45 days earlier, never overlapping the previous one; the gift dates then get a vale-presente strip (`textoVale`, {evento}/{dia}) until the eve (Natal's waits for Réveillon). Texts in Páginas → Faixa do topo (id `natal`: `texto` = Natal, `texto_<id>` others, `textoVale`, `antecedencia`; blank = skipped). The layout passes 3 years of windows + the render date; the browser picks today's (pages are cached). Needs `relative z-50`: the sticky header's `before:` overscroll cover sits on top of anything above it.
- **Favorites**: `lib/favoritos.ts` (localStorage `sentarte-favoritos`, product slugs, `useSyncExternalStore` so hearts + header counter stay in sync), `components/botao-favorito.tsx` (top-right of the card photo, beside the product page title), header heart → `/favoritos` (noindex; ships every product, client filters; "Mandar a lista para alguém" via wa.me). Heart stays monochrome (ink) on purpose.
- **Compre junto** in `cart-drawer.tsx`: "Combina com o seu pedido" (3 chairs not in the cart, same collection first, `sugestoes` passed from the layout via `produtosDaLoja`), "+ Adicionar" adds the plain chair (id `cadeiras:<modeloId>`, same as the card). The old "Leve mais N" line only showed with no coupon applied (never, since 1COMPRA is automatic from 1 chair) — now `subida` = next automatic tier whose discount rate beats the current one, priced with plain chairs.
- **Production slots** `lib/vagas.ts` (Redis `vagas`: on/off, chairs per week, used this week; resets every Monday Brasília). Admin **Vagas da semana** (`/admin/vagas`, sidebar + Mais). `marcarPedido` (first "pago") calls `usarVagas(chairs)`. Public `/api/vagas` (s-maxage 60) → `components/vagas-semana.tsx` on the product page and in the cart. Never blocks a sale: at 0 it says new orders go to next week's production.
- **Customer photos**: the review form (`components/avaliar.tsx`) takes an optional photo, shrunk in the browser to a ≤1200px JPEG data URL → `/api/avaliacoes` (`fotoValida`: JPEG magic bytes, ≤1.4 MB) → Redis `avaliacoes:foto:<id>` (90 days, apart from the list; `temFoto` flag). Admin Depoimentos shows it in the FotoSlot (remove = `semFotoDoCliente`); on approval it's committed with `prepararFoto` as the Depoimento's `fotoUrl`. Gallery `components/fotos-clientes.tsx` (homepage before Depoimentos, product page) — renders only with ≥1 photo. Privacy default text mentions the photo.
- Local tests that touch Redis: scratchpad `fake-redis.mjs` (port 3199) + `KV_REST_API_URL=http://localhost:3199` — `.env.local` points at the REAL Upstash, never test writes against it.
- **Vale-presente** (`lib/vale.ts`, page `/vale-presente`, nav + footer + sitemap): fixed values `VALORES_VALE` (100/200/300/one chair/one chair with name); cart item `categoriaSlug: "vale-presente"`, `modeloNome: nomeDoVale(v)` — the server only accepts a name matching a value on sale (`valorDoVale`), recipient in `nomePersonalizado` ("para:"). `calcularPedido`: vales are charged in full (no coupon, no Pix 2%), `soVale` = nothing to ship (no address in the checkout form, `entregaCompleta(d, soVale)`, frete 0, no MP shipments/address). Saved on the order as `vales`; on the FIRST "pago" `marcarPedido` → `criarVales` creates one-time coupons (`vale: true`, reais, `limiteUsos` 1, 365 days, code `VP` + 8 chars) in Redis `cupons` and stores `codigosVale` on the order — shown on /pedido (approved), /acompanhar/<ref> (steps hidden for vale-only orders) and the admin order page. Spending: a typed vale coupon comes off AFTER the best ordinary coupon (stacks), only on chairs; its use is counted via `valeUsado` when the order is paid. Tested with scratchpad `teste-vale.mts` (tsx, `--conditions=react-server`, fake Redis). The cart's "Pagar agora" depends on `MERCADOPAGO_ACCESS_TOKEN` at BUILD time (layout is static) — to see it locally, build with a fake value.
- **Publish a chair from the admin** (user: "fazer uma trama e escolher mandar para... time, boho, desenhos"): `/admin/montar` ("Montar e publicar", sidebar + Mais) renders `ChairBuilder painel`; its step 4 shows `components/publicar-trama.tsx` (name, description, collection) instead of WhatsApp/cart → `publicarTramaAction` commits the built PNG (`prepararFoto`) + a new Modelo in `cadeiras` with `grupo` ("times"|"boho"|"desenhos", none = general grid) and `trama` (the design's chair-link query). **Collections are now `lib/grupos.ts`** (`grupoDoModelo`, `modelosDoGrupo`, `nomesDesenho`): curated name lists first, then `Modelo.grupo` — used by /times (getTeamPairs), /boho, /desenhos, the homepage row, the category grid filter, lib/produtos, card pricing and `ondeAparece`. Server pricing of desenhos: `prepararPedido` passes `nomesDesenho(content)` to `calcularPedido`; in the browser the card's `personalizada` flag counts too. A published chair's name isn't tied to its collection (the editor's rename warning is skipped when `m.grupo` is set).

## Black Friday week (2026-10-20)

User: "queria ter algo de black friday", then sent their own logo PNG ("coloque nas imagens das cadeiras... na monte sua trama não pode ter essa logo, mas deve existir um informativo"; "quando acabar... as imagens têm que voltar ao normal"). `lib/black-friday.ts`: every year, Monday before Black Friday (day after the 4th Thursday of November) to the Sunday after (2026: 23–29/11; 2027: 22–28/11). Settings in admin **Cupons → Black Friday** (Redis `blackfriday` {ligado, percentual, minCadeiras}; default ON, 15%, from 1 chair; optional `inicioAntecipado` starts it earlier that year — 2026 was started on 20/10 at the user's request, "pode subir, já está perto").
- **Exclusive** (user 2026-10-20: "não quero que todos os descontos se juntem"): while it's on, `cuponsAutomaticos()` returns ONLY BLACKFRIDAY and `buscarCupom()` refuses typed coupons, except vale-presente codes (a payment, not a discount). Pix 2% still stacks.
- During the week `cuponsAutomaticos()` adds a virtual automatic coupon `BLACKFRIDAY` (not in the `cupons` hash; paid uses counted in `cupons:usos` as usual, `usosDoCupom`). Biggest coupon wins as always, Pix 2% on top.
- Browser: `lib/use-black-friday.ts` (ONE shared /api/cupom fetch per page — the server decides, so everything ends with the coupon) drives the logo overlay `components/logo-black-friday.tsx` (`public/brand/black-friday.png`, background cut out of the user's PNG — it had a painted checkerboard, no alpha) on ModeloCard photos and the product page main photo, the struck-through price, and `components/aviso-black-friday.tsx` above the builder on /personalizar (no logo on the built chair). The photo files are never modified — the overlay just stops rendering when the week ends.
- Top strip: `FaixaNatal` gets `blackFriday` (text from Páginas → Faixa do topo `textoBlackFriday`, `{desconto}`/`{condicao}` filled from `configBlackFridayDaVitrine`) and in the week shows it on `bg-ink` with a live "Termina em…" countdown, over the calendar strip.
- Local test: scratchpad `data-falsa.mjs` via `NODE_OPTIONS=--import` moves the SERVER clock (only for `next start`, it breaks `next build`); Playwright `page.clock.setFixedTime` for the browser.

## Share a chair (2026-10-20)

User: "quero poder compartilhar... para mandar via wpp ou instagram". `components/compartilhar-cadeira.tsx`, beside the heart on the product page: builds a 1080x1350 JPEG in a canvas (photo cover-cropped to the square, the Black Friday logo while it's on, name, price — struck old price during BF — and "sentarte.com.br", in the site fonts) and opens the phone share sheet with it + text + link (WhatsApp, Instagram stories/direct…). Where files can't be shared (most computers): a menu with "Mandar no WhatsApp" (wa.me/?text=), "Copiar o link", "Baixar a imagem (Instagram)". Canvas colors are raw hex on purpose (like WeavePattern).

## Phone pass (2026-10-20)

User: "deixa as páginas no celular melhor para ser vista". Audit script (scratchpad `mob.mjs`: iPhone 13 + 360px Android against the live site — overflow, text < 11.5px, tap targets < 32px) found no horizontal overflow; fixed: the floating WhatsApp button now also hides until the visitor scrolls 280px (it covered the homepage hero's "Falar no WhatsApp"); ModeloCard on phones hides the description (the product page has it) and puts "Comprar" + an icon-only cart button side by side (`AddToCartButton curtoNoCelular`); taller Sem nome/Personalizado toggle; no 0.7rem text in customer UI (use text-xs); strip links get py-1; the builder shows 24 shapes per tab on phones + "Ver todas as N formas desta aba" (the selected one always shows; search shows all) — "Próximo" was ~100 shapes down; offer strip says "já entra sozinho no carrinho" for automatic coupons instead of "com o cupom X".
- **Never let anything widen the page**: the icon-only cart button's `max-sm:sr-only` label (absolute) escaped the homepage's sliding row and made the page 19,278px wide on phones, so iOS let the user zoom out to a tiny page (user screenshot). Fixed with `relative` on the button, and `html, body { overflow-x: clip }` in globals.css as a guard (clip, not hidden, so the sticky header still works). When checking phones, measure `document.documentElement.scrollWidth` after `networkidle`.

## Google Shopping feed + Garantia page (2026-10-20)

- `app/feed/google.xml/route.ts` → https://sentarte.com.br/feed/google.xml (RSS 2.0 + `g:`), for Merchant Center free listings; Meta's catalog accepts the same URL. One item per `/cadeira/<slug>` (id = slug), price like the page (desenhos at the personalized price), `sale_price` + `sale_price_effective_date` while Black Friday is on (same config as the site), `identifier_exists no` (handmade, no GTIN), category 6828 (Outdoor Chairs, checked against Google's taxonomy file). Product page JSON-LD now uses the Black Friday price too and `InStock` (was MadeToOrder) so page, structured data and feed agree — Merchant Center compares them. Shipping/returns are configured in Merchant Center itself (ES free shipping must stay unannounced).
- **Size variants (2026-12-10, user):** every chair goes in THREE times — infantil / normal / reclinável 8 posições — with `item_group_id` = slug, `g:size`, its own price (`precoDoModelo(m, desenho, tipo)`) and its own per-state shipping (`freteDoFeed(valor, tipo)`, Redis `feed:frete-google` for normal, `feed:frete-google:<tipo>` for the others; each size has its own box). Ids: normal keeps `<slug>` (its Merchant Center history), the others `<slug>-infantil` / `<slug>-reclinavel`. Links: normal = plain URL, others `?tamanho=<tipo>` (`urlComTamanho`); the product page (`useEscolhaModelo({ tamanhoNaUrl: true })`) opens on that size after mount and keeps the link in step with the buttons. Product JSON-LD is a `ProductGroup` with one `hasVariant` per size (same sku/price/url as the feed). Change a size price in `TIPOS_CADEIRA` and page, JSON-LD and feed all follow.
- `/garantia-e-cuidados` (Páginas id `garantia`, `PaginaDeTexto`, footer Políticas, sitemap, linked from the product page's "Como ela é feita"): 90-day warranty against manufacturing defects = the legal minimum for durable goods (CDC art. 26 II) — the Trocas default said "até 7 dias" for defects and was changed to 90 to match. Care texts are generic and true for nautical PP rope + aluminum; no lifetime/durability promises.

## Name preview + gift option (2026-10-21)

- `components/previa-nome.tsx` on the product page under the name field ("Personalizado"): the real photos have every kind of angle, so the name is NOT painted on them — it's drawn as a small woven panel (canvas, the builder's 5x7 `lib/pixel-font.ts` letters, main thread vertical / name thread across, in the chair's `corA`/`corB`; if they're too close the letters fall back to dark/light). A chair published from the admin builder (`Modelo.trama`) shows `/api/cadeira?<trama>&n=<name>` instead (debounced 500 ms). Caption says position/size are confirmed with the customer.
- Checkout "É para presente?" (`DadosEntrega.presente` + `recado` ≤ 200 chars, not remembered for the next purchase; hidden for vale-only orders): stored on the order's `entrega`, shown on the admin order page, in the sale alert (`linhaPresente()` in lib/pedido.ts) and in the customer's WhatsApp summary (`entregaEmTexto`). Free — no gift-wrap price.

## "Sua foto vira trama" (2026-10-21)

**REMOVED from the builder the same day (user: "tire a opção de a pessoa colocar foto")** — `components/foto-trama.tsx` deleted; `lib/trama-foto.ts`, Forma "foto" and the `fd` link param stay so links made in between still render. Don't bring it back unless asked. The order-design link below stays.

User picked the "revolutionary" idea: step 1 of the builder (Encosto tab) has `components/foto-trama.tsx`: a photo is center-cropped and averaged down IN THE BROWSER to the backrest's 29x29 woven-cell grid (`lib/trama-foto.ts`: `brilhoDasCelulas`, Otsu `limiarAutomatico`, `gradeDaFoto` drops lone stitches), with a lighter/darker slider and "Trocar as cores do desenho". The photo never leaves the phone — only the grid travels: base64url bits (144 chars) in the chair link as `fd`, with `f=foto` (Forma "foto", `Opcoes.foto`); an invalid `fd` decodes to "lisa". `pintarCadeira` reads the grid instead of `celulaDaForma` (scaling/position still apply), so /c, /api/cadeira, cart, WhatsApp preview and admin publish all work unchanged. Label "Sua foto" via `rotuloDaForma()`.
- Paid builder orders now keep the DESIGN (before, only the shape's name): the checkout sends `ItemDoPedido.trama` (from the cart item's `/api/cadeira?` image), the server re-encodes it through decodificar/codificarCadeira, and the stored item text ends with " — desenho: <site>/c?<design>" (sale alert shows the link; the admin order page shows the chair picture).

## Production photos — "Acompanhe a sua sendo trançada" (2026-10-21)

Admin order page (paid orders) has "Fotos da produção" (`clientes/[ref]/fotos-producao.tsx`): pick/take a photo, shrunk in the browser to a ≤1200px JPEG data URL, caption with suggestions ("Começamos a trançar a sua!" …), up to 6 per order, delete, and an "Avisar o cliente no WhatsApp" link with the order page URL. Stored in Redis (`lib/fotos-producao.ts`: hash `pedido:<ref>:producao` id → {em, legenda}, picture apart in `pedido:<ref>:producao:<id>`, 180 days) — instant, no deploy. Served by `/api/producao/<ref>/<id>` (the order's UUID is the secret, like /acompanhar) and shown on `/acompanhar/<ref>` as "A sua cadeira sendo feita". Grids there use `minmax(0,1fr)` tracks: a plain `1fr` let the 1200px photo widen the column past the phone screen.

## Wooden armrests (2026-10-21)

Every chair with a price can get "Braço de madeira": +R$ 100 infantil, +R$ 120 normal, +R$ 160 reclinável (`BRACO_MADEIRA` in lib/offer.ts; `precoCadeira(comNome, tipo, madeira)`). `components/opcao-braco.tsx` (Padrão / De madeira, thumbnail = close-up of the Diamante verde photo, `FOTO_BRACO_MADEIRA`, whose chair has wooden arms) on the product page, a compact checkbox on ModeloCard, and under the chair type in Monte a sua trama, where the preview DRAWS a wooden bar over each plastic armrest (`Opcoes.bracoMadeira`, link `bm=1`; `BRACOS` = each arm's outline, the convex hull of its pixels on the base photo; 4x4-supersampled edges, the Diamante verde photo's wood color, lit top face / shaded side face / faint grain; drawn LAST in `pintarCadeira` because the straps touch the arm tips). Recoloring the plastic pixel by pixel looked cut out and left grey edges — user rejected it twice. `CartItem`/`ItemDoPedido.bracoMadeira` → cart line, WhatsApp text, `descricaoItem` (" — braço de madeira") and server pricing (`precoUnitario`). Feed/JSON-LD keep the base price.

## Wedding page /casamento (2026-10-23)

User picked "cadeira de casamento" from the growth ideas. `app/casamento/page.tsx`: header + three ideas (Cadeira dos noivos / Padrinhos e madrinhas / Daminhas e pajens) each beside an EXAMPLE chair rendered by `/api/cadeira` from a chair-link query in `EXEMPLOS` (labelled "Exemplo montado no Monte a sua trama" — there are no real wedding photos yet; never present them as orders already made) with "Começar com este" → `/personalizar?<same query>`; then the published wedding chairs grid; then `components/orcamento-casamento.tsx` (names, date, city, chair counts, party colors → one WhatsApp message, no backend, click tracked as "Orçamento de casamento"). Texts in Páginas → Casamento (id `casamento`; the three `ideias` blocks pair in order with `EXEMPLOS`). Nav (8 links now: `whitespace-nowrap`, text-sm/gap-4 at lg where the header WhatsApp button hides, full size from xl), sitemap.
- **"Casamento" is a collection** like times/boho/desenhos (`GrupoColecao`, `Modelo.grupo`, empty curated list): chairs published from /admin → Montar e publicar → Casamento show on /casamento and get product pages. Normal pricing (not desenho pricing). They're in the Google feed (no brands).
- **Builder prefill**: `ChairBuilder` reads `window.location.search` once on mount (page is cached) and, if it has `f`, restores the design with `decodificarCadeira` (shape + its tab, colors, third color, name/position/size, name on seat, scales, type, wooden arms). Not in the admin builder (`painel`).

## Tassels + builder on /casamento (2026-10-23)

- **Tassel** (user sent two reference photos: twisted-rope loop, one wooden bead, wrapped neck, thick twisted-cord fringe): builder option "Enfeite → Tassel nas laterais (+R$ 10)" under "Braço da cadeira", color = one of the chair's OWN threads (main / third / detail chips; user: "tem que ser em uma das cores que está na cadeira"). `Opcoes.tassel` "a"|"b"|"c" (link `ts`), drawn LAST in `pintarCadeira` by `pintarTasseis()` in lib/chair-render.ts: one per backrest upright, the loop around the bare tube just under the top bend (`TASSEIS`, measured on the base photo), hanging just outside it, supersampled with a soft down-right shadow so it reads against straps of the same color. **One or two** (user 2026-10-23: Sem tassel / 1 tassel +R$ 10 / 2 tassels +R$ 20; with one, the customer picks the side, Esquerdo/Direito as seen from the front): `Opcoes.tasselQtd`/`tasselLado`, link `tq=1` + `tl=e|d` (no `tq` = the pair, like the first links), `CartItem.tasselQtd`/`tasselLado`, `quantosTasseis()` / `rotuloTassel()` in lib/offer.ts. Price `TASSEL_PRECO` EACH (lib/offer.ts, 4th arg of `precoCadeira` = number of tassels), `CartItem`/`ItemDoPedido.tassel` = the thread color NAME (shown in cart, WhatsApp, `descricaoItem`; server sanitizes it in checkout-servidor and prices it). Builder only — catalog photos can't show it.
- **/casamento embeds the builder** (`#monte`, texts `monteTitulo`/`monteTexto` in Páginas → Casamento). "Começar com este" (`components/comecar-com-este.tsx`) dispatches a `sentarte:trama` window event with the design; `ChairBuilder` applies it (same restore as the `/personalizar?…` query, resets every field, back to step 1) and the page scrolls there. The three examples include the tassel.

## /casamento became /eventos (2026-10-24)

User: "não teria um nome melhor... vender em lote para empresas, festas" → picked "Eventos". The page is now `app/eventos` ("Cadeiras para eventos e empresas"), `/casamento` 308-redirects there (`redirects()` in next.config.ts). Four ideas/examples (Casamento, Padrinhos e madrinhas, Empresas e brindes = "SUA MARCA", Festas e aniversários = "15 ANOS"), texts in Páginas → Eventos e empresas (id `eventos`). The collection key is now `eventos` everywhere (`GrupoColecao`, `Modelo.grupo`, Montar e publicar → Eventos; nothing had been published as casamento). Quote form `components/orcamento-evento.tsx`: event type chips (casamento / empresa ou brinde / pousada, quiosque ou hotel / festa / outro — labels of the name and date fields follow it), normal/infantil/reclinável counts (typeable, up to 500), "Nomes nas cadeiras" (same / different each / none / not sure), colors, notes → one WhatsApp message. Notes above about /casamento describe the same page.

## Quote pictures + sales typed in the admin (2026-10-24)

User: the customer should be able to send a photo/logo/idea, the atelier sketches the chair, sends it on WhatsApp, gets paid there, and then "como sou adm... gerar uma venda no site" (admin only).
- **/eventos quote form** (`components/orcamento-evento.tsx`): adds "Seu nome" (required), "Seu WhatsApp" (optional), up to 3 pictures (logo / photo / sketch; shrunk in the browser to ≤1600px JPEG under ~950 KB, white behind transparent PNGs) and "Conte a ideia". Submit → `POST /api/orcamentos` (honeypot, 6/IP/hour, `imagemDoOrcamento` checks JPEG magic bytes) → `lib/orcamentos.ts` (Redis `orcamento:<id>` + pictures apart in `orcamento:<id>:foto:<n>`, zset `orcamentos`, 180 days) → returns a 4-char number that goes in the WhatsApp message ("pedido de orçamento K7Q2"); a sale alert-style push/e-mail goes out (`avisarOrcamento` in lib/avisos.ts). The WhatsApp tab is opened blank during the click and pointed at wa.me after the save (popup blockers); if saving fails the message still goes, without the number. Privacy default has "Pedidos de orçamento".
- **Admin "Orçamentos"** (`/admin/orcamentos`, sidebar + Mais, Início callout for "novo"): request details, pictures (served ONLY to the admin by `app/admin/orcamento-foto/[id]/[n]/route.ts` — under /admin so proxy.ts gates it, plus `verifySession`; `?baixar=1` downloads), status novo → "Esboço enviado" → vendido, WhatsApp button, Apagar, "Gerar venda".
- **"Lançar venda"** (`/admin/vendas/nova`, also from Clientes; `?orcamento=<id>` prefills name/WhatsApp/city/chairs at the site price + notes): free item lines (description, type normal/infantil/reclinável/other, qty, unit price), payment method (`FormaPagamento` in lib/pedido.ts now also dinheiro/transferência/outro — use `noPagamento()` for texts), shipping, discount, optional full address + CPF (needed for Melhor Envio labels), private notes. `lancarVendaAction` → `registrarVendaDoPainel()` (lib/clientes.ts): saved straight as **pago / em produção** with `origem: "painel"`, `obs`, `orcamento`; uses the week's production slots; no coupon count, no sale alert. It then behaves like a site order: Clientes list, /admin/clientes/<ref> (shows the notes and the quote's pictures), production photos, steps, tracking, /acompanhar/<ref>.

## Chair extras + publish review in the admin (2026-11-03)

User: chairs uploaded with a name or tassels must cost more ("na hora que eu for subir ela eu poder colocar o que vai na cadeira, para que acrescente no valor"), and publishing was still confusing ("quero mais detalhado no que eu vou fazer… mais tecnológico e mais bonito").
- **`Modelo.inclui`** (`ModeloInclui` in lib/content-schema.ts: `nome`, `tasseis` 1|2, `tasselCor`, `tasselLado`, `bracoMadeira`) — what the photographed chair COMES WITH, always in its price (user picked "já vem incluso", not customer options). Admin: section "O que vem nesta cadeira" in the chair editor (`catalogo/[catId]/[modeloId]/inclui.tsx`, fields `incluiCampos`/`incluiNome`/`incluiTasseis`/`incluiTasselCor`/`incluiTasselLado`/`incluiMadeira` → `updateModeloAction`). Site: `useEscolhaModelo` forces the name field (no Sem nome toggle) / wooden arms (option hidden) and adds the tassel to the cart item; card and product page show "Vem com: …"; `precoDoModelo()` / `rotulosInclui()` in lib/offer.ts for the product page, JSON-LD and Google feed. Server: `prepararPedido` re-applies the model's extras by name (tassel/arms on the item, named price via the `desenhos` set) so a tampered cart can't skip them.
- **Review before publishing**: `AdminForm confirmar` (chair editor, Páginas editor) → `app/admin/publicar.tsx` `ResumoSalvar` lists every change (old → new text, options, new/removed photos, the price via a hidden `precoNoSite` input that the server ignores). Labels come from `data-rotulo` (FotoSlot/GaleriaFotos/sections), else the field's `<label>` first span; option text from `data-opcao`. `BarraSalvar flutuante` = floating pill with the live change count + "Revisar e publicar".
- **Publish progress**: `executar()` runs actions inside `commitDaAcao` (AsyncLocalStorage in lib/github-store.ts) and returns `commit` (sha) when a commit was made; `PainelPublicacao` (admin layout) then polls `/api/admin/status?sha=` (live when the serving deploy is that commit or newer) and shows Salvo → Montando o site → No ar with a progress bar and "Ver no site". Actions without a commit (Redis) still just toast.
- Chair editor layout: numbered sections + sticky live preview card (`previa.tsx`, reads the form on every input, prices with `precoCadeira`, "Como o preço é montado").
- **Phone: no zoom** (user 2026-11-03: "não quero que dê zoom sozinho, quero que a tela fique fixa"): `app/admin/layout.tsx` exports `viewport` with `maximumScale: 1, userScalable: false` (admin + login only — the public site keeps pinch zoom), and globals.css forces every text field to 16px below 1024px site-wide (iOS zooms into fields < 16px on focus and stays zoomed). `.admin` has `touch-action: manipulation`. When adding admin fields, nothing else is needed — the CSS rule covers them.
- Admin look refresh (same day, "painel de edição mais bonito"): floating espresso pill tab bar on phones (sticky bars sit at `bottom-[calc(5.3rem+…)]` above it), compact glass header with an "open site" icon, home hero card (greeting + stats) and icon shortcuts, rounder cards/inputs. On phones the editor's floating "Revisar e publicar" pill hides until something changed.

## "Animes e desenhos" shape tab (2026-11-03)

User: "na aba de monte sua trama crie um também de animes e desenhos… exemplo homem aranha, goku… faça 100 formas", then asked to research famous ones and validate ideas. Real characters/logos (Marvel, Toei, Shueisha, Disney…) are NOT used — selling them unlicensed is infringement; the user validated "fã reconhece, mas não é cópia": 11th tab `animes` ("Animes e desenhos", curto "Animes") in `lib/formas-categorias.ts`, 100 shapes in `lib/formas-animes.ts` (keys `an-*`): hero mask/spider web/comic balloons (POW/BUM/ZAP cut out of a burst with the name font), anime faces, ninja gear, Japanese motifs, mecha/space, kawaii animals, game items, plus 6 traditional Japanese all-over patterns (ichimatsu, asanoha, seigaiha, yagasuri, kagome, chuva de sakura — user: "coloca alguma em padrão japonês, se eu não gostar eu peço para tirar"). Never add real character names/designs there. Reviewed on a contact sheet (scratchpad `folha-animes.mts`, run with `npx tsx` from the project root) and on `/api/cadeira`.
- **50 anime characters** (`lib/formas-personagens.ts`, chibi archetypes `pa-*`) were added and REMOVED the same day (user: "pode deletar os personagens, não gostei"). Don't bring the chibi kit back unless asked.
- **Sub-groups inside the tabs** (user: "dentro de bichos tem gato, tem cachorro… cachorro (abre só trama de cachorro)… nem todos precisa dividir"): `lib/formas-subgrupos.ts` — per tab an ordered list of {valor, rotulo, re}; a shape goes to the first regex that matches its accent-free label or key, else "Outros". The builder shows wrapping chips under the tabs ("Todos", "Gatos 13", …; green dot = holds the chosen shape) and filters the grid; search ignores them. A horizontally scrolling chip row blew the builder column wider than the phone — keep them `flex-wrap`. The shape list itself moved to `lib/formas-lista.ts` (`FORMAS`, `FORMAS_VISIVEIS`, `SUBGRUPO_DA_FORMA`). When adding shapes, check which chip they land in (dump script in the scratchpad pattern: map `FORMAS_VISIVEIS` through `subgrupoDa`).

## Turtles (2026-11-04)
- User asked for 5 turtle shapes: `mar-tartaruga-marinha`, `mar-jabuti`, `mar-tartaruga-nadando`, `mar-tartaruga-filhote` (grids in `lib/formas-extras-5.ts`) and the full-panel repeat `mar-tartarugas-cardume` (`cardumeTartarugas`). The Praia e mar tab now has a "Tartarugas" sub-group (7 shapes, matched before "Bichos do mar").
- Same day, "umas tartaruguinha pequena": 7 more full-panel repeats via `repetir(d, W, H, desl, alterna?)` in `lib/formas-extras-5.ts` (`mar-tartarugas-*`: fila, de-lado, vai-volta, mini, estrelas, escada, bolhas). The "Tartarugas" sub-group now has 14 shapes. A transposed top-view turtle looked identical to the plain one, so it was dropped.

## Always confirm the deploy after pushing (2026-11-04)
- On 2026-11-04 a push to main reached GitHub but Vercel never created a deploy, and the user waited ~10 min. User: "não pode dar esse erro de novo".
- **After every push, run `npm run conferir`** (`scripts/conferir-publicacao.mjs`). It polls the public `/api/versao` (returns `VERCEL_GIT_COMMIT_SHA`) until the live commit is origin/main or a descendant. After 4 min it pushes one empty commit to re-fire the webhook and waits again.
- Only tell the user something is live after it prints "✓ No ar".
- Commit timestamps: in Git Bash, `TZ=America/Sao_Paulo date` prints UTC mislabelled (it was 3 h ahead). Use `node -e` with `Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" })` instead.
- Same day, the user sent a photo of a woven seat with one big top-view sea turtle (oval shell with cream lines between the plates). `tartarugaGrande(estilo)` in `lib/formas-extras-5.ts` draws it as geometry, so it fits both panels. There are 4 variations: `mar-tartaruga-grande` (plates), `-casco-liso`, `-invertida` (cream turtle on a dark field) and `-contorno`. A 30° tilted version came out jagged and was dropped. The Tartarugas sub-group now has 18 shapes.

## "Vem com nome" no longer greys out the buy buttons (2026-11-05)
- The user published "Sol e Lua" with "Nome trançado" ticked (`inclui.nome`), but the description said "Com nome (opcional)". The page then required a name, and the greyed-out Comprar/Carrinho buttons read as "can't buy" (user: "não dá para pessoa comprar nem adicionar no carrinho").
- Fix: unticked it in content (it's optional, and every chair already has Sem nome/Personalizado).
- Comprar/Carrinho are never disabled for a missing name now. Clicking scrolls to and focuses the name field (`pedirNome`, `AddToCartButton semNome`), and the product page turns the hint red.
- The admin option text now says the name becomes mandatory.

## Automatic customer e-mails + delivery date (2026-11-05)

User picked 1, 3, 4 and then 2 of the 5 sales ideas (5 = referral links: user declined for now, "só quero o 2").
- **Order-step e-mails (item 2)**: same file, `etapaDevida()` → `confirmado` (paid, not for `origem: "painel"`), `enviado` (with the tracking code if any), `rastreio` (a code that came out after "enviado" was mailed; `lembretes.rastreioAvisado` keeps the cleaned code, guard key per code), `entregue`. Only the order's CURRENT step, within 3 days (10 for rastreio), never for steps before `ETAPAS_DESDE` (launch) and never for orders with no chairs (vale only). Sent immediately: `marcarPedido` (lazy `import("./lembretes")` — circular otherwise) and the admin actions definirEtapa / salvarRastreio / pagarEnvio / atualizarEnvio (`after(() => avisarEtapaAgora(ref))`); the timed job also picks them up (retry). Toggle `etapas` in `lembretes:config`. `enviar()` re-reads the order before saving `lembretes` so it doesn't overwrite an admin change.
- **Abandoned payment + review request**: `lib/lembretes.ts`. Sent from the Gmail set up in /admin/avisos (`mandarEmailAoCliente` in lib/avisos.ts, replyTo = the atelier), each at most once per order (Redis `pedido:<ref>:lembrete:<tipo>` NX), recorded on the order as `lembretes` {pagar1, pagar2, avaliar} and shown in Clientes. Rules in `lembreteDevido()`: unpaid → `pagar1` at 1–24 h, `pagar2` at 24–72 h (≥12 h after pagar1); only the customer's newest order; Mercado Pago is asked first (`atualizarComMercadoPago`). Paid → `avaliar` 7 days after "entregue" or 14 after "enviado", up to 45 days late. Toggles + "manda um exemplo para o seu e-mail" in /admin/avisos (Redis `lembretes:config`). No scheduler of its own: `talvezRodarLembretes()` runs from page views (`/api/e`, `after()`, ≤ every 10 min via Redis `lembretes:vez`) and a daily Vercel cron (`vercel.json` → `/api/lembretes`, 13:00 UTC — Hobby allows daily only; honours `CRON_SECRET` if set).
- Orders now keep the browser cart (`carrinho`, cleaned by `carrinhoSeguro` in lib/checkout-servidor.ts) and the typed coupon (`cupomDigitado`). The e-mail button `/retomar/<ref>` writes them back to localStorage and goes to `/?carrinho=aberto` (CartProvider opens the drawer and strips the param). Older orders / paid ones show a small page instead. `/acompanhar/<ref>` shows "Concluir o pagamento" for unpaid orders with a cart and the review form (`#avaliar`, name/city prefilled, `Avaliar` props) once shipped.
- **"Pedindo hoje, chega até dia X"**: `lib/prazo-entrega.ts` (production `PRAZO_PRODUCAO_DIAS_UTEIS` from today, or from next Monday when this week's slots can't fit the chairs; + 1 business day to post + the Melhor Envio `prazoDias`; business days skip weekends, national holidays and Carnaval Mon/Tue). ES free shipping now returns `prazoDias: PRAZO_ENVIO_ES_DIAS_UTEIS` (3). `components/previsao-entrega.tsx` (client-only, uses `useVagas()` from vagas-semana.tsx) on the product page under the CEP and in the cart under the slots line.

## Welcome-coupon window + e-mail list + campaigns (2026-11-05)

User picked ideas 4 and 5 from a second list ("cupom para quem vai sair" + "campanhas para quem já comprou").
- **E-mail list**: `lib/lista-email.ts` (Redis hash `emails:lista`, leavers in set `emails:sair`). Only people who ticked a consent box: the window (`origem: "janela"`) or the new unchecked "Quero receber novidades e cupons por e-mail" box at checkout (`CorpoPedido.novidades` → `registrarPedido` → `inscreverEmail`, `origem: "compra"`). Older buyers are NOT on it (never consented): don't backfill them. Unsubscribe: `/sair-da-lista?e=<b64url email>&t=<HMAC(SESSION_SECRET)>` needs a button press (link scanners), and `POST /api/sair` is the RFC 8058 one-click target of the `List-Unsubscribe` header.
- **Welcome coupon window**: `components/janela-cupom.tsx` (in the root layout). Desktop: mouse leaves through the top after 10 s; phone: fast scroll-up after reading ~2 screens, or 60 s on site. Once per browser (`sentarte-janela` in localStorage: 14 days if closed, never after signup), never with a coupon already in the cart, on admin/order pages, with the cart open or while typing. Asks `GET /api/boas-vindas` only when about to show; config `boasvindas:config` {ligado, percentual, dias} in /admin/campanhas; off in Black Friday week (typed coupons don't work then). `POST /api/boas-vindas` → one-use code `OLA` + 6 chars, kept in `boasvindas:cupons` (NOT in the admin `cupons` hash, so the Cupons page doesn't fill up; `buscarCupom` falls back to it for `OLA*` codes), same e-mail = same code (`boasvindas:por-email`). The code goes into the cart via the `sentarte:cupom` window event (`lib/use-cupons.ts`) and by e-mail (`emailBoasVindas`) when the Gmail is set up.
- **Which coupon the window gives** (user: "já tem alguns cupons, quero que use eles"): `boasvindas:config.cupom` = one of the admin's own coupons (picked in /admin/campanhas; `situacaoJanela()` hides the window while it's desligado/vencido/esgotado/apagado, `motivo: "cupom"`), or empty = the fresh one-use `OLA…` code. The admin page warns when the picked coupon is automatic (everyone gets it anyway) or when, with no pick, an automatic any-order coupon is as big (the cart always takes the biggest, so the window would give nothing). At the time: 1COMPRA 7% automatic, TIME10 10% typed, FAMILIA10 10% from 3, SENTARTE 15% from 4 (automatic).
- **Campaigns**: `lib/campanhas.ts` + `/admin/campanhas` (in the nav and in "Mais"). Test-to-self (with {nome} = "Maria") or send to the list: recipients are queued (`campanha:<id>:fila`), `processarCampanhas()` sends through one pooled Gmail connection (`abrirCorreio` in lib/avisos.ts) right after (`after()`) and from the reminders job, at most `LIMITE_DIA` = 300/day (personal Gmail ≈ 500/day incl. order e-mails). Every e-mail uses `montar()` from lib/lembretes.ts (now exported, optional `sair` link) and carries its own unsubscribe link.
- Privacy policy default text ("Lista de novidades") updated to mention e-mail; if the admin had saved her own version of that page, it doesn't change by itself.

## Chair passport + numbered collections (2026-11-06)

User picked two "visionary" ideas: "Passaporte da cadeira" and "Coleções numeradas por temporada".
- **Passport** (`lib/passaporte.ts`): on an order's FIRST "pago" (`marcarPedido`, and `registrarVendaDoPainel`, lazy import) `gerarPassaportes(ref)` gives every chair a number (`passaporte:seq`, `passaporte:<n>` JSON with NO expiry, zset `passaportes`, numbers saved on the order as `passaportes`). Units come from the order's `carrinho` (model, photo or `/api/cadeira?` render, colors, woven name, type, arms/tassel); orders without a cart (admin sales, older ones) get one plain entry per chair in `porTipo`, editable on the admin order page. Guard key `pedido:<ref>:passaportes` (NX); the admin "Gerar passaportes" button forces it.
- Public page `/p/<n>-<hmac6>` (signature from SESSION_SECRET, `codigoDoPassaporte`/`numeroDoCodigo`; noindex, robots disallow `/p/`): photo, "Cadeira nº 0001", model + woven name, collection badge, who wove it / hours / metres of rope (passport value, else defaults per chair type in /admin/passaportes `passaporte:config` — blank = not shown; never invent these), production photos while the order keeps them (180 days, served by `/api/passaporte/<codigo>/<id>` so the order ref never leaks), "Quero uma igual" (product page, or `/personalizar?<design>` for builder chairs), share. NEVER show the buyer's name/city there.
- Admin: order page card "Passaporte da cadeira" (edit model/name/artisan/hours/metres/finished date per chair, "Imprimir as etiquetas"); `/admin/passaportes` (defaults + latest list); `/admin/etiquetas?ref=<ref>|?n=1,2` = printable 6x9 cm QR tags (qrcode SVG), outside the `(painel)` shell so the sidebar doesn't print. `/acompanhar/<ref>` links each passport.
- **Collections** (`lib/colecoes.ts`): Redis hash `colecoes` {id, nome, descricao, total, modelos (catalog chair NAMES), estado rascunho|espera|aberta|encerrada, abreEm?}, counter `colecao:<id>:vendidos`, waiting list set `colecao:<id>:espera`. Visitor situation (`situacaoDe`): espera (also "aberta" before `abreEm`), aberta, esgotada (sold ≥ total), encerrada. A chair can be in only one running collection.
- Checkout: `prepararPedido` → `conferirColecoes(itens)` refuses chairs of a collection that isn't open or would exceed what's left ("<Nome> personalizado" counts as its base); the lines go on the order as `colecoes` and are numbered (INCRBY) when its passports are made — so the count only moves on PAID orders.
- Site: `/colecao/<id>` (dynamic; hero with "Restam N de T" bar or countdown, waiting-list form → `POST /api/colecao/espera` → set + e-mail list with `origem: "colecao"`, the chairs' ModeloCards); `/api/colecoes` (s-maxage 20) → `lib/use-colecoes.ts` (one fetch per page) → `components/colecao-compra.tsx`: `SeloColecao` badge and `PortaoColecao`, which swaps Comprar/carrinho for "Entrar na lista de espera" on cards and product pages while it can't be bought; homepage band `components/home/colecao-destaque.tsx` under the carousel. The coupon window skips `/p/` and `/colecao/`.
- Admin `/admin/colecoes` (nav + Mais): create/edit (chair checkboxes, total, state, opening date in Brasília time), progress, "Avisar a lista de espera" = a campaign to that list only (`criarCampanha(dados, { emails, publico })`, hidden `colecao` field in `mandarCampanhaAction`). Can't delete one that already sold (close it instead).
- Local test: scratchpad `seed-passaporte.mts` (fake Redis; fake-redis now has SCARD/SMEMBERS/HLEN and multi-pair ZADD).

- GitHub key expiry warning (2026-11-06): `estadoDaChave()` in lib/github-store.ts reads the `github-authentication-token-expiration` header (401 = expired), cached 1h per instance; the admin layout shows a banner 15 days before and once expired.

- Card refusals (2026-11-09): `anotarRecusa`/`recusasDosPedidos` in lib/clientes.ts keep each refused payment (status_detail, deduped by payment id) in `pedido:<ref>:recusas` (the order JSON is rewritten per attempt); reasons in lib/recusa-cartao.ts (`detalhePrincipal` skips max_attempts/duplicated retries). Admin home shows "tentaram comprar e não conseguiram" (app/admin/(painel)/tentaram-comprar.tsx: recusado or aguardando >30min, 7 days, one per WhatsApp, hidden if they paid later).

- Card approval (2026-11-09): the card form loads Mercado Pago security.js and sends window.MP_DEVICE_SESSION_ID (~231 chars, "armor.…") as `deviceId`; /api/cartao forwards it as `X-meli-session-id`, plus additional_info item category_id "home", buyer last_name/address, receiver city/state/apartment. CSP already allows *.mercadopago.com.

- **Cartão com confirmação do banco (3DS, 2026-11-09)**: `/api/cartao` manda `three_d_secure_mode: "optional"` (se o MP recusar o campo com 400, cobra de novo sem ele). Quando volta `pending_challenge`, a rota devolve `desafio {url, creq}` e `components/cartao-no-site.tsx` abre a página do banco num iframe (form POST do `creq`) e consulta `/api/pix/status` a cada 3s até aprovar/recusar. Por isso o CSP tem `https:` em `frame-src` e `form-action` (a página é do banco emissor, host qualquer). Recusa no desafio = `cc_rejected_3ds_challenge` (lib/recusa-cartao.ts).
- **"Ela pagou por fora?" (2026-11-09)**: pedido do site não pago (cartão recusado etc.) → card na página do pedido (`recebiPorForaAction`): forma + valor recebido, grava e chama `marcarPedido(ref,"pago")` — o MESMO pedido ganha código, /acompanhar, confirmação à cliente, passaporte, etiqueta; o rastreio dos Correios entra depois no campo de rastreio. No cartão recusado, o site mostra o botão "Pagar no Pix" (prop `onPix` de CartaoNoSite → `pagar("pix")`).
- **Andamento só com "Salvar" (2026-11-09)**: as etapas do pedido são rádios + "Salvar andamento" (`definirEtapaAction(ref, _p, formData)`, campos `etapa` e `avisar`); clicar não manda nada. Voltar uma etapa apaga as datas e os avisos das etapas seguintes (`esquecerAvisosDasEtapas` em lib/lembretes.ts), para o "enviado"/"entregue" de verdade sair depois.
- **Aviso de cartão recusado (2026-11-09)**: `anotarRecusa` (lib/clientes.ts) chama `avisarRecusa` (lib/avisos.ts) nos mesmos canais do aviso de venda (ntfy + Gmail), no máximo 1 por pedido a cada 20 min (chave `pedido:<ref>:aviso-recusa`). O e-mail leva motivo, dica e o link do WhatsApp com a mensagem oferecendo Pix; o push não leva telefone/endereço.

## Cartões para imprimir (/admin/cartoes, 2026-11-10)
- Card editor in the admin: ready models (visita, De/Para etiqueta e redondo kraft, aniversário, agradecimento, cuidados com ícones) built in `lib/cartoes-modelo.ts` (`modelosProntos`, fills WhatsApp/Instagram from site content), all with `/brand/logo.png`.
- Editable: forma (retângulo, arredondado, redondo, etiqueta), tamanho em mm, furo, fontes (next/font, `app/admin/(painel)/cartoes/fontes.ts`), cores, moldura, De/Para pontilhado, rodapé (@ = ícone Instagram), cuidados.
- Saved models: Redis `cartoes:modelos` (JSON list, max 40) via `salvarCartaoAction`/`excluirCartaoAction`; everything from the browser goes through `normalizarCartao`.
- Print: A4 sheet rendered in a portal into <body>; `@media print` hides everything else. `imprimirFundo:false` prints without the background (kraft paper).
- 2026-11-10 (2): pieces (logo, título, linha pequena, texto, cuidados, De/Para, rodapé) can be dragged in the preview (+ 1 mm arrows); stored as `pos` offsets in mm from the automatic layout. Tab "Folha para imprimir" (`folha.tsx`) mixes different cards/sizes on A4 (`montarFolhas`, rows tallest-first), list kept in localStorage `sentarte-folha-cartoes`.
- 2026-11-10 (3): the atelier always prints on KRAFT paper with black ink. Every ready model is kraft (`CORES[0]`, preview only) + black text, `imprimirFundo:false`, logo `logoCor` "linha" (`/brand/logo-linha.png`) or "preta" (`/brand/logo-preto.png`), both generated from `logo.png` (navy → black / outline). Cut line is an SVG outline of the shape (works without background). Mixed sheet packer tries several orders + turning cards 90°.
- 2026-11-10 (4): model "Cuidados – cadeira de praia" (9 × 13,5 cm, 4 per A4) from the atelier's own Instagram story: `lista` (✔ sim / ✖ não / ➜ dica / • ponto, drawn as SVG so they print black) + `cantos` (two L corners). If a local build fails with "next/font/google queries have exactly one entry", delete `.next/cache/turbopack` (corrupted cache, not the code).
- 2026-11-10 (5): passport tags are a card too (`PASSAPORTE_PRONTO`, `cartaoDoPassaporte`, `estiloPassaporte` = first saved model of tipo "passaporte"); `/admin/etiquetas` (still linked from Passaportes and orders) renders them with the same `PaginaA4`; the Folha tab lists recent passports. QR codes are drawn from `qrcode.create` as one SVG path (no innerHTML). Front/back: `Cartao.verso` (size/shape/hole/name from the front, `DOS_DOIS_LADOS`); back sheets mirror x (`versoDaPagina`: x' = 194 − x − w, turned cards rotate −90°) = long-edge duplex; print modes tudo / frentes / versos + per-browser fine adjustment (`useAjusteVerso`, mm + 180°).
- 2026-11-10 (6): user asked how to know which tag goes on which chair. Editor: with the passport model open, card "De qual cadeira é esta etiqueta?" (`escolher-passaporte.tsx`: searchable list with photo, model, woven name, type, colors, buyer first name + city, order code) → the preview/print/"Pôr na folha" use `cartaoDoPassaporte` of that chair. Folha tab uses the same list and shows "Vai na cadeira: …" on passport items; /admin/etiquetas lists number → chair on screen.
- 2026-11-11: any ready/saved model can go on the BACK (editor, Verso → "Pôr um dos cartões prontos no verso", `modeloNoVerso`: front's size/shape/hole, letters/logo/QR shrunk if the model was bigger). A passport on the back (`temPassaporte`) gets the chair chooser too, and `cartaoDoPassaporte` then fills number/QR on the back only.
- 2026-11-11 (2): card content always fits inside the margin: `useEncaixar` in cartao-visual.tsx measures after each render (and after fonts load) and shrinks the whole content with CSS `zoom` (ratio of visual sizes, so the preview's transform cancels). The hidden print sheet is therefore off-screen (`position:fixed; left:-10000px; visibility:hidden`), NOT display:none — display:none has no layout to measure. Print text now explains that front+back = 2 pages per sheet (one paper only with the printer's two-sided option, else 1º/2º buttons).
- 2026-11-11 (3): printed pages are only as tall as their lowest card (`alturaDaPagina` in lib/cartoes-modelo.ts, back = its front's height, 281 when turned 180°) and break with `.pagina-impressa + .pagina-impressa { break-before: page }` — a fixed 281 mm box spilled its empty bottom onto blank extra sheets on printers with a smaller printable area (user: "ainda tá gerando mais folhas"). Same on /admin/etiquetas. Check with Playwright `page.pdf` on A4 and on Letter with bigger margins.

### 2026-11-11 (4) — Cartões: impressão centralizada (frente e verso alinhados)
User: "deixa centralizada quando for imprimir frente e verso… para eu não ter que mexer em margem… se eu recortar só uma ela vai sair errada". `centrarPagina` (lib/cartoes-modelo.ts) moves each page's group of cards to the middle of the 194×281 area (across and down); `paginasDoCartao` and `montarFolhas` return centred pages, so the back (mirror) lands on the same spot. Card print uses `@page { margin: 0 }` and each `.pagina-impressa` is 210 mm wide with its own 8 mm padding (height = alturaDaPagina + 8), so positions no longer depend on the margins chosen in the print window. Tested (Playwright, print media): left = right and top = bottom on fronts and backs; PDF 1/5/9 cards → 2 pages. /admin/etiquetas still uses @page margin 8mm (single-sided), but its pages are centred too.

### 2026-11-11 (5) — Cartões: folha de teste de alinhamento + "puxa por qual ponta"
User: "a margem não ficou boa… lembra que a impressora depois puxa do outro lado a folha". `BotoesImprimir` (folha.tsx) now asks openly "a impressora puxa por qual ponta?" (radio = `ajuste.girar`, was a hidden checkbox) and has a test sheet: modes `teste` / `teste-frente` / `teste-verso` render `TesteFrente` (centre cross + "TOPO" arrow) and `TesteVerso` (two mm rulers 25 mm from the centre, moved by the current ajuste; arrow turned like the real backs). Against the light, the number under each front line is added to the ajuste by "Corrigir" (sign checked by overlay simulation: back shifted +3 → line reads −3). Arrows pointing opposite ways = choose the other paper end.

### 2026-11-11 (6) — Cartões: "Imprimir para dobrar" (frente e verso que nunca desalinha)
User, after centring + test sheet: "ainda assim não foi... muito ruim isso". New print mode `dobrar` (first, highlighted option in `BotoesImprimir`): `montarDobradas` (lib/cartoes-modelo.ts) prints front and back on the SAME face — side by side (back on the right, `dobra: "esquerda"` dashed fold line) or stacked (back above, `invertido` = rotated 180°, `dobra: "topo"` on the front), whichever needs fewer sheets (tie → side by side). Pairs are packed by montarFolhas as pseudo-cards (forma "redondo" just to stop turning); round cards can't fold → printed without back. Cut around the pair, fold on the dash: alignment no longer depends on the printer. Duplex ("tudo"/1º/2º + test sheet) stays as the second option. Tested: 6×8 ×6 → 2 pages side by side; 5×5 ×12 → 2 pages stacked.
- 2026-11-11 (7): "coloquei para imprimir e não deixou" — big cards (e.g. 10×15) didn't fit as a pair either way, so the fold print came out EMPTY. `montarDobradas` now lets montarFolhas turn a whole pair sideways (a rigidly turned pair is still a correct fold: side pair turned → both `girado`, back below with `dobra: "esquerda"` rotating to the top; stacked pair turned → front `girado` + back `sentido: -1`), and a pair that fits no way prints front and back as separate cards (never left out). Choice: fewest left out, then fewest unfolded pairs, then fewest sheets. Tested 6×8, 5×5, 10×15, 15×10, 16×16.
- 2026-11-11 (8): user's printer turns the sheet itself and "não quero escolher" (the "which end" radio). Removed the radio; `useAjusteVerso` always returns `girar: false` (an old "outra ponta" left in localStorage printed every back upside down). Duplex is automatic: backs print WITHOUT cut lines (you cut on the front's line; an offset back line would show on the edge) and, when the background is printed, fronts and backs bleed 1.5 mm (`PaginaA4 sangria`) so a ~1 mm drift leaves no white strip. UI: "Frente e verso" card first (borda longa, margens Padrão, 100%), "Imprimir para dobrar" second, manual 1º/2º in a <details>, test sheet tells to swap borda longa/curta if the arrows disagree.
- 2026-11-12: "deixa bom para fazer pelo celular também". Phone print services (Android, AirPrint, printer apps) have no margin/scale settings and ignore @page, so on touch screens (`useCelular` = `pointer: coarse`) every print button makes an A4 PDF instead: `folhaEmPdf` (cartoes/pdf.ts) draws each `.pagina-impressa` at 300 dpi with html-to-image (MIT; `.folha-cartoes[data-pdf]` turns visibility on while still off-screen; page box rules now apply on screen too) and writes a minimal PDF itself (one JPEG per A4 page, anchored at the top like the print CSS). `PdfPronto` sheet: "Mandar para a impressora" (Web Share with the file), Abrir, Baixar, + what to pick on the printer (A4, real size/100%, frente e verso borda longa). Computers keep the print window plus an "Ou baixar em PDF" link. Checked: PDF and Chrome's print land in the same place (±1 px at 72 dpi), for duplex, fold and test sheet. Testing tip: CSP blocks `fetch(blob:)`, so save the PDF through the download link.

### 2026-11-12 (2) — Cartões: formatos de época + desenhos
User: "deixar disponível formas sazonais, ex.: Natal uma árvore de Natal" → both card shapes and drawings.
- **Shapes** `arvore`, `estrela`, `bola`, `sino`, `coracao` (`FIGURAS` in lib/cartoes-modelo.ts: path in a 100×100 box stretched to largura × altura via `caminhoDaFigura`, `seguro` = inner rect where content fits, `furoY` = hole centre, default size). CartaoVisual draws background + cut line as that SVG path (no clip-path), sets the padding from `seguro` (pushed below the hole when `furo`), so `useEncaixar` keeps text inside the outline. Inner frame (`moldura`) = SVG mask band (two strokes of the outline, clipped inside), a true offset — a scaled copy crossed the cut line at the tree's notches. `cantos` hidden for shapes. Packing never turns them (`giravel`); fold print can't fold them (`dobravel`) → front only, like round. Mirrored backs are fine (all symmetric). PaginaA4 bleed follows the outline. Safe areas were checked with `isPointInFill` on every border point.
- **Drawings** (`Cartao.desenhos`: `{id, x, y (centre, mm), tam, espelhar}`, max `MAX_DESENHOS` 12 per side, `DESENHOS`/`GRUPOS_DESENHOS`; normalizarCartao keeps known ids only and clamps x/y to the card, tam 5–80). Line art in `cartoes/desenhos.tsx` (48×48, stroke = currentColor = the card's ink), groups Natal (árvore, estrela, sino, bola, laço, floco, presente, guirlanda, gorro), Ano Novo (taças, fogos, relógio, estrelinhas), Praia e outros (concha, estrela-do-mar, onda, coração, gaivotas). Drawn outside the fitted content (not shrunk by useEncaixar). Editor step 5 "Desenhos": tap to add (lands near the middle, selected); drag in the preview, arrows 1 mm, size slider, Espelhar, Tirar. Selection is `Peca` = part name or drawing index. On phones the step has its own small preview + list + controls (the big preview is far below). `modeloNoVerso` scales them; `novoVerso` starts without.
- Ready models: "Natal – árvore", "Natal – cartão", "Natal – bola De/Para", "Ano Novo" (kraft + black, year never hard-coded).
- Fixed on the way: phone PDF printed every card in a fallback font — html-to-image 1.11's `preferredFontFormat` filter uses a global regex whose `lastIndex` leaks between @font-face rules and blanks their `src`; pdf.ts no longer passes it.
- Tested (Playwright, local `next start` + fake Redis): desktop + iPhone 13 shots, page.pdf A4 front/back (backs mirrored on the same spot), fold mode (tree → fronts only), mixed Folha sheet, phone PDF via html-to-image (fonts, masks and drawings present).

## Christmas (2026-11-12)

The user approved a preview (claude.ai artifact) and said "pode colocar no site real… que entre depois da black friday, no dia 1 de dezembro". Every year, **1–25 December** (Brasília, `lib/natal.ts` `naEpocaDeNatal`):
- **Coupon `NATALNASENTARTE10`** = 10% on chairs, typed. It's virtual like BLACKFRIDAY: it is not in the admin's `cupons` hash, and `buscarCupom` answers it only in that window (outside it says "vale de 1º a 25 de dezembro"). The biggest coupon wins as always, so it doesn't stack with the automatic 7%; Pix 2% still stacks; paid uses are counted in `cupons:usos`.
- **Decorations** in `components/natal.tsx`. They are client-only because pages are cached. `useNatal()` checks the browser date, or `?natal=1` to preview on any day (kept for the tab via sessionStorage; `?natal=0` ends it). Pieces:
  - top strip: dark background with a string of lights; the coupon message plus "Usar o cupom" (fires the `sentarte:cupom` event and copies the code) alternates every 7 s with that day's calendar strip — `FaixaNatal` → `FaixaDeNatal`;
  - gold star on the logo;
  - on the hero: eucalyptus garland with swinging baubles, stars and starfish, gold sparkles and a shooting star (canvas); the title reads "Feliz Natal do" instead of "Bem-vindo ao";
  - chair photos: red/gold ribbon with a bow (`LacoNatal`, the user's pick over tag/lights), plus "R$ X no Natal com o cupom" (`PrecoNatal`) on cards and product pages;
  - string of lights under "Nossas cadeiras";
  - homepage band "Presente que dura verões" with a kraft gift box: the vale tags fly out on hover (mouse) or tap (touch), and each tag adds that vale to the cart;
  - sand band with a rope Christmas tree at the end of the homepage.
- CSS lives in globals.css (`.natal-*`); the seasonal red/green/gold hex values live only there. Everything stops with "reduzir movimento".

## New Year (2026-11-12)

The user approved the preview ("gostei do ano novo, pode deixar para subir no site também, quando acabar o do Natal") and set the window to **26 December – 15 January** (Brasília, both inclusive, `lib/ano-novo.ts` `naEpocaDeAnoNovo`). No coupon. The year shown is computed (`anoQueVem`: December → next year), never hard-coded.
- **Decorations** in `components/ano-novo.tsx`, client-only like Christmas. `useAnoNovo()` checks the browser date, or `?anonovo=1` to preview (`?anonovo=0` ends it); Christmas wins if both are on. Pieces:
  - top strip: night blue, "Feliz {ano}!" in gold with a flip countdown to midnight of 31/12 (`viradaMs`, UTC−3); after the turn it reads "Feliz Ano Novo! Que {ano} seja de muito sol." (`FaixaDeAnoNovo`, swapped in by `FaixaNatal`);
  - gold year + sparkle beside the logo; fireworks and champagne bubbles on the hero (`FogosNoTopo`);
  - gold "FELIZ {ano}" ribbon on chair photos (`FitaAnoNovo`, the user's pick over a seal; never rotates);
  - "Relógio da virada" (smaller, per the user): a clock strikes midnight, drops confetti and rolls the year;
  - band "Comece o ano com a sua cadeira" with two clinking flutes (tim-tim) and the vale buttons (`BrindeDeAnoNovo`); white-and-gold footer band with streamers (`RodapeDeAnoNovo`).
- CSS in globals.css (`.anonovo-*`); everything stops with "reduzir movimento".
- The user did NOT approve the "Verão" theme for the site (only a preview artifact exists); after 15/01 the site returns to the normal look.
- 2026-11-12: "não funcionou o link do natal" — during Black Friday the BF strip covered the preview and `!bf` hid the ribbons. `lib/previa-epoca.ts` `emPreviaDeEpoca()` (query or the sessionStorage keys) now makes `useBlackFriday()` return null and `FaixaNatal` skip the BF strip in a previewing tab only, so `?natal=1` / `?anonovo=1` look exactly like their own dates. Checkout prices are server-side, unaffected.
- 2026-11-12 (2): "Nossas cadeiras" header (`components/home/team-showcase.tsx`) spread out — bigger title on the left, text on the right with a thin divider from md (stacked on phones), all year. In December the small multicolour string under the title was replaced ("está feio") by `LuzesTitulo` → `VaralQuente`: warm gold fairy lights in deep swags edge to edge along the section top (absolute, section is `relative`), gold sparkles at the hooks, `.natal-fada` twinkle.
- 2026-11-12 (3), New Year fixes after the user's screenshot of `?anonovo=1`: (a) previewing outside the dates showed "2026" and "Que 2026 seja…" — the preview now shows the COMING turn (`Number(year) + 1` outside the window), so in November it reads "Feliz 2027!" with the countdown; (b) hero rockets froze as static streaks on tall screens: `v *= 0.985` per frame capped the climb at ~370 px, short of their burst height. Rockets now rise on a clock (ease-out, 1.1–1.6 s) and always burst, with a short glow flash; one rocket every 2.6–4.4 s to the left/right third (clear of the title), fewer bubbles (22/12). Checked by sampling canvas pixels: bursts every ~3 s, nothing left on screen between them.
- 2026-11-12 (4): the New Year strip no longer alternates with the calendar strip — only the countdown / wish (user: "prefiro que fique a contagem do ano novo"). `FaixaDeAnoNovo` lost its `calendario` prop.

## 2026-11-13: /acompanhar finds the order by tracking code too
A customer typed the Correios code (AP…BR) in "Número do pedido". `pedidoPeloCodigo()` now also matches the tracking code saved on the order (`p.rastreio`, comma list) among the latest 300 orders; the field label says "Número do pedido ou código de rastreio". The 4 WhatsApp digits are still required. The code must be saved in the admin order ("Salvar rastreio") to be found.

## 2026-11-13: admin boxes with no border (client constant in a server template string)
The order page "Código de rastreio" box rendered with no border/padding, so the user typed the code in "Transportadora". Cause: `inputClass`/`btnPrimary`/`btnSecondary` lived in `app/admin/_ui.tsx` ("use client"); a server page doing `${inputClass} font-mono` got a client-reference function stringified instead of the classes (plain `className={inputClass}` happened to work). They now live in `app/admin/_classes.ts`; server pages import them from there (_ui.tsx re-exports for client files). Same bug fixed on avisos, cupons and seguranca. `salvarRastreioAction` also moves a tracking code typed in "Transportadora" into the code (Correios pattern → transportadora "Correios"); the carrier field has a datalist.

## 2026-11-13: order e-mails go once per subject
User: "se já foi um sobre aquele assunto não mande outro a não ser que eu peça". `etapaDevida()` sends "rastreio" at most once per order (guard key `pedido:<ref>:lembrete:rastreio`, no longer per code); going back a step in Andamento no longer clears the sent e-mails (`esquecerAvisosDasEtapas` removed). The only way to send again: "Reenviar o e-mail desta etapa" on the admin order (`reenviarEmailAction` → `reenviarEmailDaEtapa`, current step: confirmado/enviado(with code)/entregue). Order 34F1B01C got confirmado 09/11, enviado 13/11 11:08, rastreio 13/11 11:47 — none from tests.

## 2026-11-13: text on each production photo + tag shows the model
- Each production photo on the admin order has its own editable text box ("Salvar texto" shows when changed; `editarLegendaFotoAction` → `editarLegendaFoto`), up to `MAX_LEGENDA` 300 chars with line breaks; /acompanhar and the passport show it with `whitespace-pre-line`. The field above the upload is "Texto da próxima foto".
- Passport tag subtitle is now the model, "Cadeira Sol" (`nomeNaEtiqueta`, " personalizado" dropped; no model → old "Cadeira Nº 0001"). `DadosPassaporte.modelo`; /admin/etiquetas passes it, the Cartões editor/Folha already had it. The number stays on the passport page the QR opens.

## 2026-11-13: collapsible admin sidebar
Desktop sidebar shrinks to icons ("Recolher menu" under the logo, `BotaoRecolher` in nav.tsx): flips `data-menu` curto/largo on the `.admin` wrapper (named group `group/admin`, classes `group-data-[menu=curto]/admin:*`; grid 16rem → 4.75rem) and saves cookie `sentarte_menu` (path /admin, 1 year), which the layout reads so pages open the same way. Labels become sr-only + `title` tooltips; "Sair" links hide when collapsed. Phones unchanged.

- 2026-11-13: "Texto da próxima foto" (admin order page, production photos) is now a 4-row textarea with a character counter, and the suggestions are buttons that fill it (a datalist does not work on a textarea). The caption limit went from 300 to 1000 characters: MAX_LEGENDA in lib/fotos-producao.ts AND the copy in fotos-producao.tsx must match.

- 2026-11-13: gravarCommit (lib/github-store.ts) retries the final ref move up to 4 times (1.5s, 3s, 4.5s) when GitHub refuses it as not fast-forward. A push from the dev side (or `npm run conferir` empty redeploy commit) 30s before an admin save made "O conteúdo mudou enquanto você editava" show with no real conflict (depoimentos, 15:16). The content-file sha check still runs on every try, so a real concurrent edit is still refused. Site audit the same day: 101 pages x PC/phone, read-only Redis proxy (writes dropped), no errors / broken images / overflow found.

## 2026-11-14: admin phone pass ("muito genérico… coloca as cores do adm do computador")
- Menu entries + icons live in `app/admin/(painel)/menu.tsx` (plain module: used by the client nav AND the server "Mais" page; `ITENS_LATERAL` keeps the sidebar order, `GRUPOS_MAIS` the phone groups Vendas / Produção e envio / Site). Add new admin pages there.
- Phones: espresso header band (StatusPublicacao has light-on-dark colors below `lg`), bottom bar Início/Clientes/Cadeiras/Acessos/Mais with the sidebar's active style (paper/10 + rattan icon + dot), "Mais" = 2-column icon tiles by group + Abrir o site / Sair.
- Início is about the day's work now: hero "N pedidos esperando por você" / "Tudo em dia no ateliê" with pedidos para fazer, vendas no mês (R$, Brasília month, from the latest 80 orders) and orçamentos novos; "Acesso rápido" 8 icon buttons (4 per row, 8 on lg); "Últimos pedidos pagos" (4, step chip). The old content counters / "O que vamos mudar hoje?" were removed.

- 2026-11-14: the order page label card has "Prefere fazer a etiqueta por fora?" (details): copy address, make the label at Correios/another site, paste the code in "Código de rastreio" (anchor `#rastreio`) → saving moves to Enviado and e-mails the customer. User: "também quero poder fazer manual se eu quiser".
- 2026-11-14 (desktop, "melhore desse mesmo jeito no adm para computador"): sidebar = PRINCIPAIS (Início/Clientes/Cadeiras/Acessos) + the same groups as the phone Mais (small rattan headings, a divider when collapsed, rattan bar on the active item); `ITENS_LATERAL` removed. Desktop header shows `TituloSecao` (icon + "Grupo › Página") and "+ Lançar venda" / "Abrir o site" buttons.
- 2026-11-14 ("pode melhorar"): Clientes has tabs (`?aba=` pedidos | lista | avaliacao) in an espresso segmented bar and order filters `?f=fazer|enviados|naopagos|todos` (default "fazer" when there is any, else todos); each order is a compact card (initial, name, status chip, items, value, e-mails sent) that opens the order, with WhatsApp / Pedir avaliação / Visita / Apagar below. Home links use `?f=fazer`, `?f=todos`, `?aba=lista`. The order page opens with an espresso summary card: code + status, name, value, a 4-step bar (Pago, Fazendo, Enviado, Entregue) and buttons WhatsApp / Copiar endereço / Rastreio (#rastreio) / Etiqueta (#etiqueta) / Ver como a cliente vê.

## Product page: size, name, arms, tassel in steps (2026-11-14)
User: every chair can be infantil / normal / reclinável 8 posições with prices, plus tassel and wooden arms, "melhore o design nessa parte", and "Comprar" on catalog cards goes to the chair page. `useEscolhaModelo` now holds `tipo` (default normal), `tasselQtd` 0/1/2, `tasselLado`, `tasselCor` ("a" = cor principal / "b" = cor do detalhe → cart `tassel` text "na cor principal"/"na cor do detalhe"), `precoNoTipo(t)`; tassels the chair comes with (`inclui.tasseis`) win. `components/escolhas-cadeira.tsx`: `Passo` (numbered step), `EscolhaTamanho` (3 cards with a line-drawing silhouette, price with every other choice, specs from lib/medidas.ts; note that the photo shows the normal chair), `EscolhaTassel`, `ResumoCadeira` ("Sua cadeira": line per choice, Black Friday line, total, Pix, buttons). The product page (`components/produto-compra.tsx`) shows price → 1 Tamanho → 2 Nome → 3 Braço → 4 Tassel → Sua cadeira → frete. The catalog card keeps its quick options/cart button, but its "Comprar" is a Link to `/cadeira/<slug>` when the chair has a page. Server pricing was already generic (tipoCadeira/bracoMadeira/tassel sanitized and priced in lib/checkout-servidor.ts + lib/pedido.ts); `rotuloTipoDoItem()` (lib/offer.ts) now shows the size in the cart, the WhatsApp text and `descricaoItem` (skipped for builder chairs, whose name already says it). The modeloNome is NOT changed (server matches inclui/desenho by name). Feed/JSON-LD keep the normal-chair price.
## 2026-11-14: admin home balance + sales chart, admin as a phone app, Cadeiras/Orçamentos redesign
- **Melhor Envio balance on Início** (`saldo-envio.tsx`, `saldoMelhorEnvio()` in lib/melhor-envio.ts = read-only GET `/me/balance`, 3 s `AbortSignal.timeout`, no cache on purpose): streamed inside `<Suspense>` so the page never waits; hidden without `MELHORENVIO_TOKEN` or on any error. Small "Saldo no Melhor Envio" card + "Colocar saldo" → app.melhorenvio.com.br/carteira; a clay warning when there are paid orders to ship and the balance is under R$ 40 (`UMA_ETIQUETA`).
- **Sales chart on Início** (`grafico-vendas.tsx`, server SVG): paid sales per week (Mon–Sun, Brasília, `pagoEm ?? em`), last 8 weeks, past weeks rattan / current week wood + bold "Atual"; text summary "R$ X nas últimas 4 semanas, Y% a mais/a menos que nas 4 anteriores" (rolling 28 days); `<title>` per column + "Ver em números" table. Início now reads the latest 150 orders (`LIMITE`, was 80) for the numbers and the chart; a note says older weeks may be incomplete when 150 doesn't reach 8 weeks back.
- **Admin as an installable app**: manifest at `/painel.webmanifest` (`app/painel.webmanifest/route.ts`, static) — OUTSIDE /admin because proxy.ts redirects every /admin/* request without a session, and the browser fetches the manifest/icons without cookies. "SentArte Painel" / short "Painel", id/start_url/scope `/admin`, standalone, espresso `#241c14`; icons `public/painel/icone-192.png`, `icone-512.png` (any + maskable), `apple-icon.png` (180) — espresso square + rattan ring + paper disc with `/brand/logo.png`, generated with sharp. `app/admin/layout.tsx` metadata (login included): manifest, appleWebApp (title "Painel", black-translucent status bar — the header already pads `env(safe-area-inset-top)`), legacy `apple-mobile-web-app-capable`, apple-touch-icon; overrides the shop's manifest/icons on admin pages only. No service worker (admin pages hold customer data; never cache them offline). "Mais" has an "Instalar no celular" card (`instalar-app.tsx`): Android ⋮ → Instalar app / iPhone Compartilhar → Adicionar à Tela de Início, plus an "Instalar o Painel" button when Chrome fired `beforeinstallprompt` (kept by `<GuardarConviteInstalar />` in the painel layout, since it fires before Mais opens); inside the installed app it just says so. iPhone's home-screen app has its own cookies → log in once there.
- **Cadeiras** (`catalogo/page.tsx`, `grade.tsx`) and **Orçamentos** restyled like Clientes: header + description + espresso main button ("+ Cadeira nova" → `?novo=1#novo` opens the add form; "+ Lançar venda sem orçamento"), espresso segmented category tabs (phones: name above count, no sideways scroll), chips with counts — Cadeiras `?f=` Todas/Times/Boho/Desenhos/Eventos/Capas/Outras/Sem foto (`grupoDoModelo`, covers = Capas, empty chips hidden; other categories only Todas/Sem foto), Orçamentos `?f=novo|respondido|vendido|todos` (default novo when any). Chair cards: photo, collection badge, name, description, "Nº na ordem, N fotos", bottom row Editar + "ver no site" (product page via `caminhoDoModelo`, else the collection page; none for hidden categories). Quote cards: initial, name, status chip, code/phone/date, details, idea, pictures, bottom row Gerar venda / WhatsApp / Já mandei o esboço or Voltar para novo / Apagar. Order up/down and delete stay in each chair's editor (unchanged).
- Checked locally with `next start` + read-only Redis proxy (plus fake quotes/paid orders injected only in the proxy's answers, and a fake `/me/balance` via `NODE_OPTIONS=--import`), phone 390 px (scrollWidth = 390) and desktop 1280 px; a 6 s Melhor Envio answer → chart in ~0.6 s, card hidden at ~3.5 s.
- 2026-11-14 (2), user: "não ter que arrastar para baixo… nome em cima da imagem… tamanho diminui… comprar do lado com o botão verde". Product page: category/name/description/share/heart are ABOVE the photo + choices grid; photo `md:h-[min(60vh,520px)]`; desktop hides the top price (the total sits in `ResumoCadeira`); Nome + Braço steps side by side from lg; `ResumoCadeira` = total + Pix (+ PrecoNatal in December) beside the buttons, breakdown folded in "Ver o que entra no preço"; on md+ that box is `sticky bottom-3` so Comprar is always on screen. Comprar is GREEN (`bg-verde`, user asked — the second allowed use of verde in customer chrome besides the builder buttons). Measured Comprar bottom ≤ viewport at 1366×768, 1280×800, 1536×864, 1920×1080, also with `?natal=1` / `?anonovo=1` (ribbon/fita and the Natal price line render).
- 2026-11-14 (3): "o botão de comprar está ficando em cima do valor" — the summary row squeezed (nowrap) and the struck Black Friday price slid under the buttons around 1024–1366 px; now the price block is shrink-0 and the row always wraps (buttons drop below the price when there is no room). "a imagem tem que ter a mesma altura e largura": catalog photos range from 0.51 to 1.0 width/height, so with object-cover the "com nome" photo looked zoomed differently. The product-page main photo is now a fixed 4:5 frame (phones `aspect-[4/5]`; md+ `h-[min(60vh,520px)]`, width = 0.8×height, max 42vw; grid left column `auto`) with the photo `object-contain` over a blurred `object-cover` copy of itself — same frame for every photo. Catalog cards keep object-cover (user 2026-10-02). Tested 390–1920 px, BF and ?natal=1: frame identical sem nome / com nome, price never overlaps Comprar, Comprar on screen.

## 2026-11-16: admin "Traçados" — take out, bring back or draw Monte a sua trama shapes
User: "a pessoa que é adm pode escolher tirar ou até mesmo colocar os traçados no monte sua trama… ver os traçados todos… tirar qual eu não gostei e adicionar outros que eu gostei". `/admin/tramas` (menu Site → Traçados; `app/admin/(painel)/tramas/`): every shape the code knows (`TODAS_AS_FORMAS`, incl. the `FORMAS_OCULTAS` near-duplicates) by tab + search, filters No site / Fora do site / Feitos por você / Mudados agora, "Tirar do site" / "Pôr no site" per shape ("Lisa" is always on: the builder starts there), "Copiar e mudar" and "Desenhar um traçado novo": a 29x29 grid editor (drag to paint, clear/invert/mirror/flip/move, start from an existing shape or from an image converted in the browser with lib/trama-foto.ts) with a live `/api/cadeira` preview (backrest + seat). Changes stay on screen until "Publicar no site" → `salvarTramasAction` → `SiteContent.tramas` {ocultas, mostrar, novas[{id a-z, rotulo, grupo, grade}]} via `normalizarTramas`, one commit (1-2 min). `lib/tramas-painel.ts` `formasDoSite()` builds the builder's list; `ChairBuilder tramas={content.tramas}` on /personalizar, /eventos and /admin/montar. Drawn shapes are `nv-<id>` only inside the builder: the renderer and the link get `f=foto&fd=<grid>` (backrest) / `fa=foto&fda=<grid>` (seat, new: `Opcoes.fotoAssento`, centered 27x27 square of the 61x27 seat grid), so links survive the shape being deleted; a link with a grid that matches a drawn shape reselects it. Hidden shapes still render for old links — never delete shape code.
- 2026-11-16: public /avaliacoes page (header menu "Avaliações" + footer): review form open at the top (#avaliar), all approved reviews, customer photos. Admin "Pedir avaliação" messages (Clientes card button, aba "Avaliação" now always shown, order page when entregue) link to the open form: /acompanhar/<ref>#avaliar (name prefilled) once shipped, else /avaliacoes#avaliar; Google link added only when site.googleUrl is set.
- 2026-11-16: Traçados "Anexar uma imagem e pôr na cadeira" (button under the filters + drop/paste zone in the editor). `lib/trama-pixel.ts` reads pixel art / cross-stitch charts: edge profile per axis → strong edges (≥30% of max, merged within 3px) → square size = biggest p that ≥88% of edge gaps are multiples of (fractional ok, least-squares refined) → one color per square from its middle half (skips grid lines and the X) → background = most common border color → squares > tolerance (60) from it become points; trimmed, centered, scaled down only when bigger than 29. No grid found → falls back to the old brightness reading ("Foto ou logo"; small ≤96px images = 1 px per stitch). Synthetic tests (13.4x / 9.7x noisy multicolor pixel art, 12px and 16px/2px-line charts, native 29px) all exact.
- 2026-11-16 (2): no 29x29 limit for attached pictures (user: "retira esse limite de 29x29… não quero que o desenho seja diminuído… deixa sem limite"). A pixel/cross-stitch design up to 29x29 is still centered on the classic grid; a bigger one keeps its own size point by point (up to `MAX_LADO_DESENHO` 200 per side). Format in lib/trama-foto.ts: `codificarDesenho`/`decodificarDesenho` — 29x29 = the old 144-char string (old links unchanged), other sizes = "." + cols(2) + rows(2) + bits. lib/chair-render.ts draws a big design whole and centered in the backrest drawing area (and in the whole seat panel / thumbnail) with smaller square cells (`pontoDoDesenho`), so no stitch is dropped. The Traçados editor grid takes the design's size ("grade de 36 × 40"); "Limpar" goes back to 29x29. The "Foto ou logo" (brightness) mode stays 29x29.
- 2026-11-16 (3): "Foto ou logo" no longer crops the picture to a square at 29x29 (user: "dá zoom e fica irreconhecível"). `brilhoDaImagem(img, lado)` in lib/trama-foto.ts reads the WHOLE picture in its own proportions (white under transparency), longer side = `lado` points (default 48, slider "Tamanho do desenho" 15–120 in the editor); `gradeDaFoto`/`limiarAutomatico` take any size. The old `brilhoDasCelulas` was removed (only the editor used it).

## Contact cards in brand colours + Pinterest (2026-11-23)
User: "sobre os contatos… deixe mais bonito… com as cores das redes sociais" and sent the atelier's Pinterest. `site.pinterestUrl` (default https://www.pinterest.com/ateliesentarte/, editable in /admin "Textos e contato", empty = hidden). `components/redes-sociais.tsx` `CartoesRedes` = one card per network (WhatsApp, Instagram, Pinterest, Google reviews) in each network's own colours — tokens `--whatsapp`/`--pinterest`/`--instagram`/`--google-*` + `.bg-instagram` in globals.css, allowed ONLY on these cards. Used by the homepage `ContactCta` (now takes `site`) and /contato (plus "Talvez você esteja procurando" shortcuts: acompanhar, FAQ, eventos, avaliar). Footer and JSON-LD `sameAs` include Pinterest.

## SuperFrete as a second shipping platform (2026-11-25)

User had a Correios fake "delivery attempt" and couldn't reach support → asked for SuperFrete. `lib/frete-servidor.ts` now quotes Melhor Envio and SuperFrete in parallel (8 s timeout each) and keeps the cheapest; either one alone works. SuperFrete: `POST https://api.superfrete.com/api/v0/calculator` (Bearer `SUPERFRETE_TOKEN`, User-Agent with contact e-mail mandatory; `SUPERFRETE_SANDBOX=1` → sandbox.superfrete.com), services "1,2,17,3,33" (PAC, SEDEX, Mini Envios, Jadlog, J&T; Loggi toggled in the token settings), response items `price`/`delivery_time`/`has_error`/`company.name`. Its `servico` ends with "(SuperFrete)" so the admin knows where to buy the label. Labels in the admin still use Melhor Envio only — SuperFrete label flow (`/api/v0/cart` → `/checkout` → `/tag/print` → `/order/info/{id}`) is the next step once the token exists. Docs: superfrete.readme.io/reference.

## Christmas on the 11-23 sections (2026-11-25)

User: "faça o de Natal mais bonito agora com o novo design". In `components/natal.tsx`: `Azevinho` (holly sprig SVG), `AzevinhoNatal` (December only), `MeioDoDivisor` (rope wave all year → holly in December), `EtiquetaCupomNatal` (gift-tag coupon with "Usar o cupom", replaces the plain red Natal line in `ChamadaOferta` under "Novidades"). Material block: `LuzesTitulo` lights on top, holly on the divider and pinned on each rustic seal (alternating sides). Contact block (now `relative`): `LuzesTitulo` + holly before "Fale com o ateliê". Checked with `?natal=1` at 1440 px and iPhone 13 (scrollWidth = viewport).

## Christmas: chair picker + gift box confetti (2026-11-25)
- "Escolha a sua cadeira" (category-bento.tsx) in December: warm lights on top (`LuzesTitulo`), gold sparkles drifting (`FlocosDourados`, `.natal-floco`), holly subtitle "Uma cadeira de presente neste Natal" (`SubtituloEscolhaNatal`), and a swinging ornament on each card (`EnfeiteDoCartao`).
- Gift box (`CaixaDeVales`): opens by itself once when 70% visible (IntersectionObserver) and then stays open; hover/tap still opens. Every opening throws confetti + little stars (`.natal-confete`); hovering the open box throws more (throttled 900 ms). No confetti with prefers-reduced-motion.

## New Year on the 11-23 sections (approved 2026-11-25)
User approved the esboço ("então vai ser esse"). All in `components/ano-novo.tsx`, only while `useAnoNovo()` (26/12–15/01):
- "Escolha a sua cadeira": `GuirlandaDeEstrelas` (gold thread + hanging gold/silver stars), `ConfeteCaindo`, `SubtituloEscolhaAnoNovo` ("Cadeira nova para começar {ano}"), `EnfeiteAnoNovoCartao` (gold star / mirror ball per card), `FogosDoCartao` (two `Estouro` fireworks in the card's bottom corner + shimmering gold bottom line + confetti on mouseenter; moves with the card via `group/cartao`).
- Toast band (`Brinde`): flutes throw confetti when 60% visible and on hover/tap/Enter.
- Novidades: `FaixaNovidadesAnoNovo`, a FULL-WIDTH night-blue band between the header and the grid (user: "de fora a fora"); `ChamadaOferta` returns nothing at New Year.
- Como funciona / material / contatos: `CintilanteAnoNovo` where Christmas has holly, `GuirlandaDeEstrelas` where it has `LuzesTitulo`, `MeioDoDivisorAnoNovo` in the material divider.
- Confetti is shared: `useConfete(cores)` + `<Confetes lista>` in natal.tsx (CSS `.natal-confete`), used by the Christmas gift box, the toast and the cards.

## Delivered orders update by themselves (2026-11-26)
User: "na real foi entregue mas tem que atualizar sozinho". `lib/entregas.ts` `talvezAtualizarEntregas()` runs from `talvezRodarLembretes()` (page views + daily cron), at most every 3 h (Redis `entregas:vez`): paid orders in "enviado" (last 60 days, ≤15 per round) are checked on Melhor Envio — `atualizarEnvios` for labels made in the admin, or `envioPeloRastreio(code)` (`GET /me/orders/search?q=`) for labels bought on melhorenvio.com.br with only the code pasted (the shipment found is then saved in `envios`). All shipments "delivered" → etapa "entregue" + `avisarEtapaAgora` (the usual one-time "entregue" e-mail, review request 7 days later). Correios labels bought outside Melhor Envio can't be checked (Correios tracking API needs a contract) — those still need "Entregue" by hand. MELHORENVIO_TOKEN is a Sensitive env var: `vercel env pull` gets a placeholder, so this can't be tested locally against the real API.
- SuperFrete was dropped by the user on 2026-11-26 ("não vou fazer nada do superfrete"): the quoting code stays dormant (no token); the label flow will not be built.

## Christmas on the inner pages: "Ateliê de Natal" (2026-12-05)

User: "quero deixar mais natalino inclusive nas outras páginas da loja". After flat sketches were rejected ("já foi melhor… seja um designer de Natal"), they picked sketch 3 of https://claude.ai/artifact/H7NG5CeJtG7rsWGUshfzff: inside the atelier at night, decorations made of the chairs' own material. All in `components/natal-atelie.tsx` (client-only, `useNatal()` window like the rest of Christmas; CSS `.atelie-*` in globals.css):
- `NatalNoCabecalho` inside PageHeader, /categoria and /personalizar headers (they carry `natal-cabecalho relative overflow-hidden`): wood wall, lamp light, a beam with fairy lights, tassels like the atelier's and thread spools dropping in and swinging, warm dust. It sets `html.natal-atelie`, which turns the header text cream.
- `EnfeiteNatalNaFoto` replaced `LacoNatal` in ModeloCard and the product page: on `/` it still renders the approved gold ribbon; elsewhere a tassel + a kraft "Presente para quem?" tag (kept left of the card's heart).
- `FinalDeNatal` (layout, before SiteFooter, not on `/` or /admin): tree of stacked spools on the workbench + live countdown to 25/12 00:00 Brasília + vale-presente button, then a kraft band with a tassel garland ("Boas festas do ateliê").
- `ChegaNoNatal` under "Pedindo hoje, chega até…" (spans only — it sits inside a <p>), `NatalNoCarrinho` line in the cart, `ConfeteAoComprar` (layout) listens to `sentarte:adicionou`, now fired by `addItem` in lib/cart-context.tsx.
- SVG markup is generated as strings (our own, no outside data) and injected with dangerouslySetInnerHTML; a transform attribute and the `.atelie-cai` CSS animation must never sit on the same element (CSS transform overrides it — nest a <g>).

## Speed pass for the seasonal animations (2026-12-05)

User: "o site ficou lento". Measured with CDP `Performance.getMetrics` (TaskDuration over 5 s idle): the homepage used 92% CPU on desktop and 100% (19 fps) on a 4×-throttled phone — ~700 separate CSS animations (one per bulb, per ribbon shine, per ornament), animated `filter: blur()` halos, and AutoScrollRow reading offsetLeft/scrollWidth every frame. Fixes:
- `components/pausa-fora-da-tela.tsx` (root layout): every element with an infinite CSS animation (SVG parts through their `<svg>`) gets `data-parado` while off screen; globals.css pauses `[data-parado]` and its children/pseudo-elements.
- Bulbs twinkle in 3–4 groups (`emGrupos` in natal.tsx, `grupos` in natal-atelie.tsx), not one animation per bulb; no per-bulb blur filter; `.natal-lampada` / `.natal-fada` use `steps()` (a few repaints a second, like real fairy lights).
- The hero canvas (stars + shooting star) draws at ~30 fps and only while on screen.
- AutoScrollRow measures on resize/new children only and drifts only while visible.
Result (local prod build): homepage desktop 47%→17%, phone 19→59 fps; /boho 29%→9%; product page 17%→2%. When adding seasonal decoration: group repeated twinkles, never animate filters, keep many small animated things out of one big SVG.

- 2026-12-05: `/vale-presente` got the gift box too (`PresenteNoVale` in components/natal.tsx, right under the header): all year, with the string of lights and "de Natal" wording only in December. FinalDeNatal hides its "Dar um vale-presente" button on that page.

## New Year on the inner pages: "Réveillon na praia" (2026-12-07)
User picked sketch 2 of https://claude.ai/artifact/PVt7HJ8iQFom5mLjZd5wSj ("pode deixar o 2 para subir quando for subir o do réveillon"). `components/ano-novo-praia.tsx`, only while `useAnoNovo()` (26/12–15/01, `?anonovo=1` to preview); the homepage keeps its own New Year. Same pattern as the Ateliê de Natal:
- `AnoNovoNoCabecalho` next to `NatalNoCabecalho` in PageHeader, /categoria, /personalizar: night sky + moon, sea with shimmer, fireworks canvas over the sea (`Fogos`: ~30 fps, only on screen, none with reduced motion, faint reflection on the water), gold-and-white rope with swinging gold stars and white flowers; sets `html.anonovo-praia` (cream header text, CSS shared with natal-atelie).
- `EnfeiteAnoNovoNaFoto` (cards + product page, not on "/"): bit of rope with a star and a flower. `FitaAnoNovo` (gold ribbon) is now homepage-only.
- `FinalDeAnoNovo` (layout, before the footer, not on "/" or /admin): "Pule as 7 ondinhas" band — 7 wave buttons, a wish each (`DESEJOS`), confetti on the 7th — plus the flip countdown to 1/1 00:00 Brasília (hidden after the turn) and "Ver as cadeiras"; then a sea-and-sand band "Feliz {ano}, com pé na areia" (sand drawn last, below the text).
- `ConfeteAoComprar` also fires at New Year, in the beach colours.
- `Desenho` (SVG-from-box-size) is exported from natal-atelie.tsx and reused. CSS: `.praia-noite`, `.praia-rodape`, `.praia-onda` in globals.css.

## Cadeira da vez — e-mail to the list (2026-12-14)
User: "deixa rodando algo que de semana a semana manda um email com ofertas… de uma em uma cadeira até fazer todas", "tem que mudar toda vez… hoje uma de time, amanhã outra boho", "como estamos em natal… dia sim dia não" (approved Mon/Wed/Fri). `lib/cadeira-semana.ts`: `semanal:config` {ligado, dia (all year, default 4 = quinta), diasNatal (1–25 Dec, default [1,3,5]), cupom?}. On a sending day from 9h Brasília, `talvezCadeiraDaSemana()` (inside `talvezRodarLembretes`, so the daily cron at 10h and site visits trigger it) queues ONE normal campaign (`criarCampanha`, same Gmail queue/limit/unsubscribe) for the next chair of `ordemDasCadeiras()` (every chair with a photo, groups alternating boho/desenhos/times/…) not in `semanal:enviadas`; when all went, the set resets. Once per day via `semanal:dia:<YYYY-MM-DD>` (deleted on failure; set it by hand to skip a day). Every send also mails a copy to the atelier Gmail ("[Cópia do que foi para a lista]", user asked). Skipped while the list is empty. History `semanal:historico` (its length picks one of 3 subjects). The e-mail is its own HTML (`campanhaDaCadeira`; `Campanha.html`/`textoPronto` with `{nome}`/`{sair}` filled per person in `emailDaCampanha`): photo, name, description, 3 size boxes (struck price + price with the offer), offer box (picked coupon, else NATALNASENTARTE10 in Christmas, else the automatic one), green "Quero essa cadeira", Christmas vale-presente band, 3 next chairs, socials + unsubscribe. 1–25 Dec = green/red/gold Christmas theme with lights; 26 Dec–15 Jan = night-blue/gold New Year theme ("Feliz {ano}", user: "depois do de natal vc vai lançar o de ano novo") with the virtual coupon ANONOVO10 (10%, `lib/ano-novo.ts`, accepted by `buscarCupom` only in that window). Both windows use `diasNatal`. Redesign 2026-12-14 ("dava para ser melhor"): offer strip under the header with "faltam N dias" (Oferta.fim), trust row (handmade, ships everywhere, PARCELAS_MAX, PIX_DESCONTO), a real review from content.depoimentos (≥4 stars, ≥15 chars, rotating), square thumbnails with prices (public/email/<slug>.jpg, list in lib/fotos-email.ts — new chairs fall back to their photo), Instagram button. Admin card "Cadeira da vez (automático)" in /admin/campanhas (on/off, day, Christmas days, offer, next chair, test to own Gmail).

## Automatic e-mails 1–4 (2026-12-14)
User picked 4 automations ("quero do 1 ao 4"), all in `lib/automacoes.ts`, run by `rodarAutomacoes()` inside `talvezRodarLembretes` (cron 10h + visits), only 9h–21h Brasília, each once per person/step (`auto:<...>` NX keys, deleted on a send error):
1. **Welcome coupon expiring**: list members whose one-use `OLA…` code (`boasvindas:por-email`) is unused and ends in 0–3 days get one reminder. Shared admin coupons are skipped (no per-person expiry).
2. **Welcome series** for list members with origem janela/colecao who joined from `SERIE_DESDE` (13/12/2026): day 3 "como a sua cadeira nasce" (thread-spools photo, 3 steps, Monte a sua trama), day 7 "as mais pedidas" (top 3 by recent paid orders, square thumbs, their OLA coupon if still valid; skipped if they bought).
3. **Monday summary** to the atelier Gmail: paid sales 7 days vs previous 7, visitors/views, orders to make, who failed to pay, most viewed chairs, list growth, cadeira da vez sent, cart adds/WhatsApp clicks, Melhor Envio balance, reviews waiting.
4. **One year with the chair**: `marcarPedido` (first "pago") calls `guardarAniversario` → `aniversario:<ref>` + zset `aniversarios`, only for site orders whose buyer e-mail is on the list. 365–380 days later: care tips + one-use 10% `VOLTA…` code (30 days, kept in `boasvindas:cupons`; `buscarCupom` reads OLA… and VOLTA… there) + review link.
Customer ones carry the unsubscribe link + List-Unsubscribe headers. Shared look `envelope()` (espresso header).

## Automatic e-mails 5–7 (2026-12-14)
User: "carrinho esquecido e interessante... datas comemorativas sozinhas... e o 5 faça". All in `lib/automacoes.ts` `rodarAutomacoes()` (same 9h–21h / 10-min throttle, `primeiraVez` guards).
- **5. Carrinho esquecido** (`lib/carrinho-esquecido.ts`): ONLY list members. Their browser holds a signed "ficha" (`fichaDaLista(email)` = b64url email + HMAC of SESSION_SECRET; localStorage `sentarte-lista`, `lib/ficha-lista.ts`), given by `POST /api/boas-vindas` (janela-cupom stores it) or by `?l=<ficha>` on list-campaign links (`{ficha}` placeholder filled per person in `emailDaCampanha`; `components/ficha-lista.tsx` in the layout saves it and cleans the URL). While it has one, `CartProvider` mirrors the cart (2.5 s debounce) to `POST /api/lista/carrinho` → `esquecido:<email>` (7 days) + zset `esquecidos` (score = when the cart last changed; same items keep the old time). A cart idle 20–72 h with no order from that e-mail since → ONE e-mail (max one per 14 days, `auto:esquecido:<email>`) with the chairs, the still-valid OLA coupon and the button `/voltar-carrinho/<ficha>` (refills the cart via the `/retomar` component). Privacy default text ("Lista de novidades") mentions it.
- **6. Datas comemorativas**: Carnaval, Mães, Namorados, Pais, Crianças (`TEMAS_DATAS`, dates from `DATAS_DO_ANO` + the top strip's `antecedencia`). `dataDaVez(hoje)` = from 10 to 3 days before the "peça até" deadline; once per date per year (`auto:data:<id>:<ano>`) a themed campaign to the whole list (`campanhaDaData`: colored band, 3 chairs from the theme's groups at the theme's size — Pais reclinável, Crianças infantil —, automatic coupon line, vale-presente box) + a copy to the Gmail. Next: Carnaval 2027 ≈ 06–13/01.
- **7. Pedido de foto**: paid site orders with an e-mail, 20–45 days after `etapaEm.entregue` (not `origem: "painel"`, not unsubscribed, not vale-only), once per order: "manda uma foto da sua cadeira na praia" → `/acompanhar/<ref>#avaliar`. That form now sends `ref`; `/api/avaliacoes` keeps it on the pending review when the order is paid (`AvaliacaoPendente.ref`, badge in admin Depoimentos). Approving such a review WITH a photo → `recompensarFoto(ref)` mails a one-use 10% `FOTO…` coupon (60 days, in `boasvindas:cupons`; `cupomDeBoasVindas` accepts OLA/VOLTA/FOTO), once per order.

## Automatic e-mails 8–10 (2026-12-14, "quero 1 o 2 e o 3")
In `lib/automacoes.ts`:
- **8. Ainda pensando nela?** `ProdutoCompra` posts `{ficha, slug}` to `/api/lista/visto` when the browser has a list ficha → `anotarVisita` (lib/carrinho-esquecido.ts): hash `visto:<email>` slug → {n, primeiro, ultimo} (a new visit counts after 1 h, resets after 7 days, 10-day TTL) + zset `vistos`. A chair with ≥2 visits, last seen 20–72 h ago, not in the saved cart and no order since → `emailAindaPensando` (big photo, 3 size prices, Q&A tamanho/frete/prazo/pagamento, last 3 real customer photos from `depoimentos`). Guards: one per chair per 90 days, one per person per 7 days.
- **9. Vigia do site** `conferirSite()`: once a day (`auto:vigia:<dia>`) fetches the homepage, `/feed/google.xml` and every `g:link` (pages) and `g:image_link` (must be image/*) in it, 6 at a time, 15 s timeout, one retry after 4 s; homepage + 3 products again with a Googlebot User-Agent. Result in `vigia:ultimo`. Problems → `avisarAtelie()` (lib/avisos.ts: ntfy push with tag + e-mail to the Gmail); after a bad day, a "tudo certo de novo". First live run 14/12: 51 pages, 17 photos, 0 problems — so Merchant Center's "página não funciona" isn't a page that fails to open now.
- **10. Convite para o Google**: a review sent from `/acompanhar/<ref>` of a paid order → `convidarParaGoogle(ref, texto, estrelas)` (after() in /api/avaliacoes): thank-you e-mail quoting their text + "Avaliar no Google" (`site.googleUrl`), once per order. Sent for EVERY star count on purpose: Google's policy forbids "review gating" (asking only happy customers) — don't restrict it to 5 stars.

## Automações 11–13 (2026-12-15, "manda oque vc me sugerriu de automação")
In `lib/automacoes.ts`, run by `rodarAutomacoes()` like the others:
- **11. Pedido parado no correio** `entregasParadas`: an order in "enviado" for 10+ business days (`VIAGEM_DIAS_UTEIS`, counted with `diaUtil`/`hojeBR` from lib/prazo-entrega.ts, holidays skipped) and not delivered → `avisarAtelie` once (`auto:parado:<ref>`). With Melhor Envio shipments (`envios`), the customer also gets `emailEntregaDeOlho` ("estamos de olho", transactional, no unsubscribe link). Without them (code pasted, not trackable) only the atelier is told to check and mark it delivered. Also: ME status `undelivered` → alert; label `released`/`generated` while still "produção" for 2+ business days → "etiqueta paga, cadeira não postada".
- **12. Saldo baixo no Melhor Envio** `saldoBaixo`: once a day, if paid chairs wait for a label (`etiquetasEsperando`: status pago, etapa produção, no live shipment; cost = order's `frete.valor` or R$ 45/chair) and `saldoMelhorEnvio()` is below that → push + e-mail with the amount to add. `MELHORENVIO_TOKEN` is only on Vercel (not in .env.local), so it can't be checked locally.
- **13. Cliente da casa** `clientesDaCasa`: when a numbered collection (lib/colecoes.ts) is in "espera" or "aberta" (created in the last 60 days), list members (consent) with 2+ paid site orders (`clientesFieis`, painel sales don't count) get `emailClienteFiel` once per collection, with a one-use 10% `FIEL…` coupon (30 days; lib/cupons-store.ts accepts the prefix). On 15/12 there were 0 collections and 0 such customers, so nothing goes out until both exist.

## Cadeira da vez: Mon/Wed/Fri all year (2026-12-15)
User: "depois do natal mantenha os mesmo dia sim e dia não". `ConfigSemanal.dias` (default [1,3,5]) is the rest-of-year schedule; `diasNatal` still rules 1 Dec – 15 Jan. The stored config had only `dia: 4`, so the default `dias` takes over (`dia` is now just a fallback). Admin /admin/campanhas: the single-day select became "Dias no resto do ano" checkboxes.

## Datas de venda + time campeão (2026-12-15)
User: "quero esses emails altomaticos com temas comemorativos .. sobre o 10 ... faça". In `lib/automacoes.ts`:
- **6b. `DATAS_VENDA`** (separate from the gift dates in lib/faixas-calendario.ts, so the site strips don't change): Semana do Consumidor (sent 15–17/03, shared code `CONSUMIDORaa` 10% until 21/03), Férias de julho (like gift dates: 10 days before "peça até" = 10/07 − antecedência), Cyber Monday (Black Friday + 3, only that day, `CYBERaa` 10% that day), O verão começou (21–23/12, shows NATALNASENTARTE10 / then ANONOVO10). Codes are created in the admin coupon list by `garantirCupomDaData` (never overwrites an existing one). Once a year each (`auto:venda:<id>:<ano>`), whole list, copy to the Gmail. 2027: 15/03, 09/06, 29/11, 21/12.
- **Cadeira da vez skips date days**: `emailDeDataHoje()` — if a gift-date or sale-date e-mail still goes today, `talvezCadeiraDaSemana` doesn't send (no two e-mails the same day).
- **6c. Time campeão**: /admin/campanhas card "Time campeão" (team chairs = `grupo === "times"`, championship text) → `timeCampeaoAction` → `campanhaTimeCampeao` (big photo, 3 size prices). Test to own Gmail or the whole list; guard `campeao:<slug>` 3 days.

## Aniversário da SentArte (2026-12-15)
User: "pode ser então 15 de outubro" (sentarte.com.br opened 15/10/2026; first commit 19/09/2026) + "crie cupons de 15% ... no mês de outubro". `lib/aniversario-sentarte.ts`: every year from 2027, 15–31 October, virtual coupon **ANIVERSARIO15** (15%, any chair; lib/cupons-store.ts buscarCupom, like NATALNASENTARTE10), the Cadeira da vez offers it in that window, and the "aniversario" sale-date e-mail goes 15/10 (DATAS_VENDA). The site's birthday look (layout/design) was shown as a sketch to choose first, like the date themes.

## Commemorative-date looks (2026-12-15)

User picked from the sketches artifact (claude.ai/artifact/MVMY2zJkFqyoEM2U7HindA): Carnaval C, Mães C, Namorados B + A's rising hearts, Pais C (the B "Pai 10 × 0 Sofá" scoreboard was replaced by a wooden "Lugar reservado para o pai" plaque beside the woven tie), Crianças A + C's sand band "Dia de praia é dia de brincar", and the 1-year look ("perfeito"). Rule from the user: **the carousel photos stay clean** ("não quero nada na frente") — only the greeting line changes and a light, slow animation drifts over the photos (masked behind the title, off with reduce motion); the hero tags were removed from the sketches but NOT from the live site (user didn't answer).
- Windows: `lib/temas-datas.ts` `janelasDoAno` — Carnaval 16/01 (day after the New Year look) → Carnaval Tuesday; Mães/Namorados/Pais/Crianças start 66 days before the date (the "peça até" strip window) but never before the previous look ends, and end on the day; **October is all anniversary** (1–31/10, from 2027), so Crianças ends 30/09 (its day, 12/10, shows the anniversary look). Gaps = normal site. 2027: carnaval 16/01–09/02, mães 04/03–09/05, namorados 10/05–12/06, pais 13/06–08/08, crianças 09/08–30/09, aniversário 01–31/10.
- `components/temas-datas.tsx`: `useTema()` (browser date; `?tema=<id>` previews any day, kept per tab in sessionStorage `sentarte-tema-previa`, `?tema=0` ends; it turns Natal/Ano Novo off in that tab and hides Black Friday via lib/previa-epoca.ts), `FaixaDoTema` (themed top strip; shows the calendar's "peça até" text when on its real date, else its own text; anniversary always its own with "Usar o cupom"), `useSaudacaoTema` (carousel greeting), `AnimacaoTema` (CSS particles), `VitrineDoTema` (band under the carousel, homepage — none on the birthday: the thread-spools band with the leather coupon was removed the same day, user "retira isso daqui"), `FitaTema` (diagonal ribbon on homepage chair cards), `SeloAniversarioLogo` (gold ring + "1 ano" on the header logo). CSS `.tema-*` in globals.css; seasonal hex colors live only there and in that file.
- Anniversary coupon ANIVERSARIO15 now valid **1–31 October** (was 15–31) and its e-mail goes 01–03/10 (copy: "Outubro é o mês do nosso aniversário"), in espresso/gold.

- Same day (user: "olha o do ano novo, olha o do natal… o do aniversário tem que ser parecido"): the birthday now decorates the SAME spots as Christmas / New Year — `components/aniversario-site.tsx` (gated by `useAniversario()`): `VaralAniversario` (gold stitched thread with woven pennants; where `LuzesTitulo`/`GuirlandaDeEstrelas` go: Escolha a sua cadeira, Nossas cadeiras, material, contato), `SeloMiniAniversario` (woven-gold "1" seal; where holly/sparkle go: Como funciona, material seals + divider, contato title), `ConfeteAniversario`, `SubtituloEscolhaAniversario`, `EnfeiteAniversarioCartao` (swinging leather tag on the 4 collection cards), `PrecoAniversario` (rendered by `PrecoNatal` outside Christmas: "R$ X no aniversário com o cupom"), `EtiquetaCupomAniversario` (Novidades), `AniversarioNoCarrinho`, `AniversarioNoCabecalho` (inner page headers), `FinalDeAniversario` ("Obrigado por 1 ano" espresso band before the footer on every page). Add-to-cart confetti in brand colours. The leather "1 ano · 15%" ribbon shows on every chair photo (other looks: homepage only).
- Header logo: its wrapper is `shrink-0` (2026-12-15) — at ~1440px the 9 nav links squeezed the logo image to 0 width.

- Same day: the birthday falling confetti became small woven balloons rising on a gold thread (`ConfeteAniversario`, CSS `.aniv-balao-sobe` / `.aniv-balao`; user picked option B of the animation sketches, "pode ser menores" → 14–22px). The header WhatsApp button now shows only from 2xl (and below lg): with the logo at full size, the 9 links ran into the name at 1280–1536px.

- Same day (user: "vamos editar uma por uma, quando eu falar acabei você me fala a próxima" — order Carnaval → Mães → Namorados → Pais → Crianças): **Carnaval now decorates the same spots as the birthday**, through the same components in components/aniversario-site.tsx (`useVisual()` picks the look: purple/gold thread with magenta/turquoise/gold/orange pennants, `SeloMascara` gold mask seal, falling carnival confetti, "Carnaval" tag on the collection cards, Novidades note, cart line, purple "Bom Carnaval!" final band). No coupon (none given) → no price line. The "Carnaval" ribbon shows on every chair photo, like the birthday one. Add-to-cart confetti uses `useCoresConfeteDoTema()`. Next themes go into the same `Visual` switch.

- Same day: Carnaval redone as sketch A "Paetê e lantejoula" (artifact https://claude.ai/artifact/LpZ39Fmkc8jKgi9jYchZXf, user: "o A ficou melhor… coloque uma máscara como se fosse de fantasia"): the thread carries a twinkling sequin cord with gold sequin drops (`Lantejoulas`), falling spinning sequins (`.carn-lant`), `MascaraFantasia` (gold Venetian mask, sequin edge, jewel, swaying feather plume) hanging on each collection card and large in the final band (purple sequin background `.carn-paete`), `SeloMascara` = the same mask on a purple sequin disc. Ribbon has a gold edge.

- Same day: Carnaval top strip = sketch B "Mensagens correndo" (artifact https://claude.ai/artifact/5UxKmk11iXPpNAqhBeXdbW): `FaixaCarnaval` in components/temas-datas.tsx — phrases run right→left between twinkling sequins (`.carn-faixa`/`.carn-trilho`, list rendered twice for a seamless -50% loop, hover pauses, still under reduced motion); on the real dates the calendar "peça até" text replaces the last phrase. `MascaraNoLogo` (aniversario-site.tsx) hangs the costume mask off the header logo. Falling sequins over the carousel (`ANIM.carnaval`, `M.lantejoula`). User then said "vamos para o próximo" → Carnaval DONE; next is Dia das Mães.

- Same day: **Dia das Mães = sketch A "Laço de presente"** (artifact https://claude.ai/artifact/C8ECYhbqg4hniFodLZcRbz, user: "o A está muito bom"), through the same `useVisual()` switch: pink satin ribbon on the thread with swinging bows at the hooks (`LacoDesenho`/`Laco`; white bows on the pink final band via `Visual.laco`), falling rose petals (`.maes-petala`, also on the carousel: `M.petala`), "Para a mãe" gift tag on the cards, bow on the logo (`MascaraNoLogo` handles both looks), satin top strip with a bow mid-sentence (`.maes-cetim`; the calendar "peça até" text replaces it on the real dates), Novidades/cart notes, "Feliz Dia das Mães" final band. Ribbon on every chair photo. No coupon.

- Same day: **Dia dos Namorados = sketch A "Corações em par"** (artifact https://claude.ai/artifact/8Q1BNduCygoiLimT34MtH5, user: "gostei do primeiro"), same `useVisual()` switch: woven hearts hanging two by two on the leather/gold thread (`ParDesenho`/`ParDeCoracoes`), pairs of hearts rising (reuses `.aniv-balao-sobe`), "Leve o par" tag on the cards and fita on photos, beating pair on the logo and on both sides of the red top strip (`.tema-bate`), Novidades/cart notes, wine final band "Uma para você, outra para mim" with two chairs (`DuasCadeiras`). No coupon.

- Same day: **Dia dos Pais = sketch B "Porto seguro"** (artifact https://claude.ai/artifact/UqwBUtYLw3hox6wRC3R1Xx, user: "o B está legal"), same `useVisual()` switch: thick rope garland with anchors, life buoys and rope rings (`AncoraDesenho`/`BoiaDesenho`/`ArgolaDesenho`; gold anchors on the dark band via `Visual.laco`), seagulls flying across (`.pais-gaivota`/`.pais-asa`; the carousel already had gulls in ANIM.pais), "Pai, meu porto seguro" buoy on the cards, anchor on the logo, sailor-stripe top strip (`.pais-listras`), Novidades/cart notes, sea-blue final band (`.pais-mar`) with a gold anchor and a moving wave. `ConfeteAniversario` takes an optional `v` to recolor it on the dark band. No coupon.
- Same day, user: "quero uma animação na primeira aba… umas gaivotas voando": ANIM.pais on the carousel now uses `M.gaivotaVoando` (simple white "M" stroke — user asked for simpler gulls than the outlined ones — flapping via `.tema-asa` scaleY), 10 birds, bigger, across the top half.

## 2026-12-30: real thread colors + horizontal three colors
- **Only 36 thread colors exist** (user sent the maker's chart: "só tem essas cores então não dá para inventar cores"). `lib/palette.ts` `FAMILIAS`/`FIOS` = that chart (name, maker's `codigo`, hex sampled from it); the free "Outra cor" picker is gone from the builder. Never offer a color outside it. `fioMaisProximo()` maps designs saved with the old palette when they are reopened in the builder (old links still render with their own colors); `nomeDoFio()` also knows the old names, for passports. `components/cartela-fios.tsx` shows the whole chart on /personalizar and /admin/montar (`comCodigo` adds the maker's number).
- **Three colors, vertical OR horizontal** (never both), chosen only in the admin builder (`painel`, `components/sentido-cores.tsx`). `Opcoes.sentidoCores: "horizontal"`, link `s=h` (needs `c`): the lying thread becomes the main one, corA on top and corC below (side straps too) + the seat in corC; the standing thread corB makes the figure and the exposed bands (Fluminense chair). The shop doesn't offer it but renders/keeps it when a link brings it.
