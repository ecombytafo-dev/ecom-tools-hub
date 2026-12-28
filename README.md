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
5. **Target Margin Price Calculator** — the selling price needed to hold your target margin after cost, shipping, fee % and ad %. Example: cost $9.50, shipping $3.20, fee 15%, ads 10%, target 30% → price **$28.22**, profit **$8.47**.
6. **Discount Impact Calculator** — profit before/after a discount and the extra units needed to match profit. Example: $29.99 at 20% off, $12.70 unit cost, 15% fee → **$23.99**, profit $12.79 → $7.69, **+66.27%** more units needed.
7. **Keyword Frequency Checker** — paste listing copy and target keywords to see word count, top words/phrases with density, missing keywords and keyword-stuffing warnings (whole-word matching, so "cat" does not count inside "Category"). Example: the built-in 48-word bottle listing → top word **bottle 3x (6.25%)**, top phrase **water bottle 2x (4.17%)**, **"bpa free" missing**, no stuffing warnings.
8. **Amazon Fee Estimator** — referral fee by category %, FBA fulfilment fee by size tier and monthly storage estimate, with total fees and net before/after product cost. Example: $29.99 Home & Kitchen, large standard, 0.10 cu ft → referral **$4.50**, fulfilment **$5.40**, storage **$0.09**, total **$9.99 (33.30% of price)**, net **$20.00**. Rates are editable estimates — confirm in Seller Central.

Each tool is accompanied by a short 'Beyond the calculator' note on the wider factors experienced sellers review — returns, search-term performance, seasonality and more. The page also introduces Ecom by Tafo's marketplace services, a five-point launch checklist and seller FAQs.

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

The same formulas also exist as Python CLI tools in this account: [marketplace-profit-calculator](https://github.com/ecombytafo-dev/marketplace-profit-calculator), [ppc-metrics-calculator](https://github.com/ecombytafo-dev/ppc-metrics-calculator) and [listing-title-checker](https://github.com/ecombytafo-dev/listing-title-checker), [inventory-reorder-calculator](https://github.com/ecombytafo-dev/inventory-reorder-calculator) and [keyword-frequency-helper](https://github.com/ecombytafo-dev/keyword-frequency-helper) and [amazon-fee-estimator](https://github.com/ecombytafo-dev/amazon-fee-estimator).

## Roadmap

- [x] Inventory reorder-point calculator
- [x] Target-margin pricing + discount impact calculators
- [x] Services, launch checklist and FAQ sections
- [x] Keyword frequency checker (tool 7)
- [x] Amazon fee estimator (tool 8) + About Me portfolio page (about.html)
- [ ] Dark-mode toggle
- [ ] Saved scenarios (localStorage)

## Author

**Tafazul Khan** — Founder, Ecom by Tafo. Marketplace specialist helping sellers with Walmart approval & setup, Amazon PPC, and growth on eBay, Shopify and TikTok Shop.

- LinkedIn: https://www.linkedin.com/in/tafazul
- X: https://x.com/EcomByTafo

If these tools saved you time or money, a ⭐ on this repo helps other sellers find them. Issues and suggestions are welcome.

## License

MIT — see [LICENSE](LICENSE).

## Analytics, subscribers & SEO — owner setup (one-time, free)

The site is wired and ready; these free accounts switch it on:

1. **Visitor tracker (GoatCounter)** — sign up free at https://www.goatcounter.com and create the site code **`ecombytafo`**. That's it: page views, referrers (where visitors came from), countries, and click events (tool cards, copy-results, LinkedIn/service CTAs, subscribe opens/submits, shares) appear in the GoatCounter dashboard. To use a different code, change it in the one `data-goatcounter` line in `index.html`.
2. **Email subscribers (Formspree or Buttondown)** — create a free form at https://formspree.io (or a free newsletter at https://buttondown.com), copy its endpoint URL, and paste it into `SUBSCRIBE_ENDPOINT` at the top of the analytics section in `app.js`. Until then, the subscribe popup/strip opens a pre-filled email to ecombytafo@gmail.com, so sign-ups still reach the owner. Each submission includes the visitor's email, which tool they used, referrer and UTM tags.
3. **Google Search Console (SEO)** — add the property `https://ecombytafo-dev.github.io/ecom-tools-hub/` at https://search.google.com/search-console, choose the **HTML file** verification method, upload the verification file Google gives you into this repo, then submit `sitemap.xml` under Sitemaps. The page already carries keyword title/description, canonical, Open Graph/Twitter cards, JSON-LD (WebSite, tool list, FAQ), `robots.txt` and `sitemap.xml` — Google can index it without ads; ranking then grows with shares and backlinks (LinkedIn/X/WhatsApp share buttons are built in, tagged `utm_campaign=share`).
