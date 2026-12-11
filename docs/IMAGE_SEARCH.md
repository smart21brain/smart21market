# AI image-based product search (architecture)

Status: **prepared, not enabled.** The shop page has an "Image search" button and the API exposes `POST /api/catalog/search/image`, which currently answers `501` with an explanatory message. No fake results are returned.

## Recommended Cloudflare design

1. **Index** (offline job or on product approval): for each approved product's first image, compute an embedding with a multimodal embedding model on **Workers AI**, and upsert `{id: product_id, values: embedding, metadata: {slug}}` into a **Vectorize** index.
2. **Query**: the browser uploads a photo (≤5 MB) to `POST /api/catalog/search/image`. The Worker validates the image (same magic-byte check as `routes/media.ts`), embeds it with the same model, queries Vectorize for the top 24 neighbours, loads those products from D1 (approved only) with the existing `CARD_SELECT`, and returns the same shape as `/api/catalog/products`.
3. **Frontend**: the existing button opens a file picker (`<input type="file" accept="image/*" capture>` on mobile) and shows results with the normal `ProductCard` grid.

## Bindings to add

```toml
[ai]
binding = "AI"

[[vectorize]]
binding = "VECTORS"
index_name = "smart21market-products"
```
```bash
npx wrangler vectorize create smart21market-products --dimensions=<model dimension> --metric=cosine
```
Pick a current image-embedding model from the Workers AI catalogue and use its output dimension for the index.
