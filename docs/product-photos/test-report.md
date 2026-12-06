# Product photos and menu in the owner's bottom bar: test report

Date: 2026-12-06 · Environment: local build (`pnpm build && pnpm start`) against the dev Supabase and Clerk · Playwright, 400×860, São Paulo time.

## What changed

- **Bottom bar (owner):** Início · **Cardápio** · Vender · Faturas · Mais. Clientes moved to **Mais** and is still one tap away from the "Ver clientes" shortcut on Início.
- **Product photos:** add, change or remove a photo when creating or editing a product. The browser shrinks the photo (longest side 1200 px, WebP, JPEG fallback) before sending, so a 3–10 MB camera photo becomes ~30–250 KB.
- Photos show on the owner's menu (with a plate placeholder when missing), on **Vender** (only once the store has some photo), and on the public storefront (no placeholder for visitors).
- Storage: public bucket `product-images` (2 MB, JPEG/PNG/WebP). The server uploads with the service role after checking the user manages the product; the row keeps only `image_path`, and a check constraint pins it to `<store>/<product>/<random>.<ext>`, so a product can never point at another store's file or an outside URL. File bytes are checked against the claimed type. Replaced and removed photos are deleted from storage.

## Automated checks

- `pnpm check` (lint + types + unit tests): pass. New `ProductImage.test.ts` (7 tests): type/size/content checks, upload path, replace deletes the old file, failed row update deletes the new file, foreign product refused before upload, remove.
- `pnpm test:db`: pass. New `product_images.test.sql` (8 tests): owner sets/removes a path in the product folder; outside URL, another store's folder and path tricks rejected; another owner cannot set it; the storefront returns the path to visitors.

## End-to-end (Playwright), 14 cases, all pass

| # | Case | Result |
|---|---|---|
| 1 | Bottom bar reads Início · Cardápio · Vender · Faturas · Mais | PASS |
| 2 | Cardápio tab highlighted on the menu page | PASS |
| 3 | Menu shows placeholders for products without a photo | PASS |
| 4 | Mais lists Clientes; the customers page highlights Mais | PASS |
| 5 | Photo saved and served from the public bucket | PASS |
| 6 | 3000×2250 JPEG (390 KB) stored as 1200 px WebP (31 KB) | PASS |
| 7 | Photo served with `max-age=31536000` | PASS |
| 8 | Replacing gives a new file and deletes the old one | PASS |
| 9 | Remove shows the placeholder, saves, and deletes the file | PASS |
| 10 | A non-image file shows "Não deu para abrir essa foto…" | PASS |
| 11 | Vender shows product photos | PASS |
| 12 | English edit page has the photo controls | PASS |
| 13 | Storefront shows photos to visitors, without placeholders | PASS |
| 14 | New product created with a photo in one save | PASS |

## Screenshots

| Home with the new bar | Menu, before photos | Mais with Clientes |
|---|---|---|
| ![](../images/product-photos/01-owner-home-nav.png) | ![](../images/product-photos/02-menu-placeholders.png) | ![](../images/product-photos/03-more-customers.png) |

| Photo preview on edit | Menu with photos | Unreadable file |
|---|---|---|
| ![](../images/product-photos/04-edit-photo-preview.png) | ![](../images/product-photos/05-menu-with-photos.png) | ![](../images/product-photos/06-edit-photo-error.png) |

| Vender with photos | Edit page in English | Storefront (visitor) |
|---|---|---|
| ![](../images/product-photos/07-quick-sale-photos.png) | ![](../images/product-photos/08-edit-photo-en.png) | ![](../images/product-photos/09-storefront-photos.png) |

## Notes

- Migration `20261217000000_product_images` applied to dev Supabase (`lidlkkqwakbcoxsqwulw`) through the Supabase MCP.
- The test photos are generated drawings, not real food photos.
- Removing a product from the menu is a soft delete, so its photo file stays in storage (it is no longer shown anywhere).
