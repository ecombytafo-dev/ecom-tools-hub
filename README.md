# Ecom Tools Hub

Free, functional calculators for marketplace sellers — right in your browser. No install, no sign-up, no Python needed. The page uses a familiar marketplace-style layout (dark header with tool search, category strip, product-style tool cards and buy-box results) so sellers feel at home; search filters the tools as you type. Independent project by Ecom by Tafo — not affiliated with Amazon or Walmart.

**Live demo:** https://ecombytafo-dev.github.io/ecom-tools-hub/

## The problem

Sellers launch products without knowing their real per-unit profit, run ads without checking ACOS against break-even, and write listing titles that miss the keywords buyers search for. Spreadsheets get messy, and most online calculators are buried in ads or sign-up walls.

## Tools

1. **Marketplace Profit Calculator** — profit per unit, margin, ROI and break-even ACOS after product cost, shipping, marketplace fees and ad spend.
2. **PPC Metrics Calculator** — CTR, CPC, conversion rate, ACOS and ROAS from your campaign totals.
3. **Listing Title Checker** — title length, missing target keywords (whole-word matching, so "cat" does not count inside "Category"), repeated-word/stuffing detection, and a 0–100 quality score.
4. **Inventory Reorder Calculator** — safety stock, reorder point, days of cover and suggested order quantity, so you reorder before you stock out. Formula: safety stock = daily sales × safety days; reorder point = daily sales × lead time + safety stock; suggested order = daily sales × order cycle + safety stock − current stock (never below 0). Example: 20/day, 14-day lead time, 500 in stock, 7 safety days, 30-day cycle → safety stock **140**, reorder point **420**, **25 days** of cover, suggested order **240 units**.

Results update live as you type, inputs are validated with clear messages, and each tool has a **Copy results** button for sharing numbers with a partner or client.

## Example

Price $29.99, product cost $9.50, shipping $3.20, fee 15%, ad spend $2.00/unit → fee **$4.50**, profit **$10.79/unit**, margin **35.98%**, break-even ACOS **42.65%**. The page opens with these numbers so you can see it working immediately, then replace them with your own.

## How to run locally

No build step and no dependencies — it is plain HTML, CSS and vanilla JavaScript.

```bash
git clone https://github.com/ecombytafo-dev/ecom-tools-hub.git
cd ecom-tools-hub
# then open index.html in your browser, or serve it:
python3 -m http.server 8000   # visit http://localhost:8000
```

The same formulas also exist as Python CLI tools in this account: [marketplace-profit-calculator](https://github.com/ecombytafo-dev/marketplace-profit-calculator), [ppc-metrics-calculator](https://github.com/ecombytafo-dev/ppc-metrics-calculator) and [listing-title-checker](https://github.com/ecombytafo-dev/listing-title-checker).

## Roadmap

- [x] Inventory reorder-point calculator
- [ ] Keyword frequency helper
- [ ] Dark-mode toggle
- [ ] Saved scenarios (localStorage)

## Author

**Tafazul Khan** — Founder, Ecom by Tafo. Marketplace specialist helping sellers with Walmart approval & setup, Amazon PPC, and growth on eBay, Shopify and TikTok Shop.

- LinkedIn: https://www.linkedin.com/in/tafazul
- X: https://x.com/EcomByTafo

If these tools saved you time or money, a ⭐ on this repo helps other sellers find them. Issues and suggestions are welcome.

## License

MIT — see [LICENSE](LICENSE).
