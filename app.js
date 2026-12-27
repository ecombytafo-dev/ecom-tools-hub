"use strict";
/* Ecom Tools Hub — vanilla JS, no dependencies.
   Formulas match the Python projects in this GitHub account:
   marketplace-profit-calculator, ppc-metrics-calculator, listing-title-checker. */

function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

function num(name, value, opts) {
  opts = opts || {};
  if (typeof value !== "number" || !isFinite(value)) {
    throw new Error(name + " must be a number.");
  }
  if (opts.whole && Math.floor(value) !== value) {
    throw new Error(name + " must be a whole number.");
  }
  if (opts.exclusiveMin !== undefined && value <= opts.exclusiveMin) {
    throw new Error(name + " must be greater than " + opts.exclusiveMin + ".");
  }
  if (opts.min !== undefined && value < opts.min) {
    throw new Error(name + " must be at least " + opts.min + ".");
  }
  if (opts.max !== undefined && value > opts.max) {
    throw new Error(name + " must be at most " + opts.max + ".");
  }
  return value;
}

/* ---- 1. Marketplace profit ---- */
function calculateProfit(price, productCost, shipping, feePercent, adSpend) {
  price = num("Selling price", price, { exclusiveMin: 0 });
  productCost = num("Product cost", productCost, { min: 0 });
  shipping = num("Shipping", shipping, { min: 0 });
  feePercent = num("Marketplace fee %", feePercent, { min: 0, max: 100 });
  adSpend = num("Ad spend", adSpend === undefined ? 0 : adSpend, { min: 0 });

  var fee = price * feePercent / 100;
  var totalCost = productCost + shipping + fee + adSpend;
  var profit = price - totalCost;
  var margin = profit / price * 100;
  var invested = productCost + shipping;
  var roi = invested ? profit / invested * 100 : 0;
  var breakevenAcos = (price - productCost - shipping - fee) / price * 100;

  return {
    fee: round2(fee),
    total_cost: round2(totalCost),
    profit: round2(profit),
    margin_percent: round2(margin),
    roi_percent: round2(roi),
    breakeven_acos_percent: round2(breakevenAcos)
  };
}

/* ---- 2. PPC metrics ---- */
function calculatePPC(impressions, clicks, spend, orders, revenue) {
  impressions = num("Impressions", impressions, { min: 0, whole: true });
  clicks = num("Clicks", clicks, { min: 0, whole: true });
  orders = num("Orders", orders, { min: 0, whole: true });
  spend = num("Ad spend", spend, { min: 0 });
  revenue = num("Revenue", revenue, { min: 0 });
  if (impressions <= 0) { throw new Error("Impressions must be greater than 0."); }
  if (clicks > impressions) { throw new Error("Clicks cannot exceed impressions."); }

  return {
    ctr_percent: round2(clicks / impressions * 100),
    cpc: round2(clicks ? spend / clicks : 0),
    conversion_rate_percent: round2(clicks ? orders / clicks * 100 : 0),
    acos_percent: round2(revenue ? spend / revenue * 100 : 0),
    roas: round2(spend ? revenue / spend : 0)
  };
}

/* ---- 3. Listing title checker ---- */
var MAX_WORD_REPEATS = 2;
var MISSING_KEYWORD_PENALTY = 15;
var REPEATED_WORD_PENALTY = 10;
var OVER_LENGTH_PENALTY = 20;

function escapeRegExp(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

function checkTitle(title, keywords, maxLength) {
  if (typeof title !== "string" || !title.trim()) {
    throw new Error("Title must not be empty.");
  }
  if (!Array.isArray(keywords)) {
    throw new Error("Keywords must be a list.");
  }
  maxLength = maxLength === undefined ? 200 : maxLength;
  if (typeof maxLength !== "number" || Math.floor(maxLength) !== maxLength || maxLength <= 0) {
    throw new Error("Maximum length must be a positive whole number.");
  }
  var clean = [];
  keywords.forEach(function (k) {
    if (typeof k !== "string" || !k.trim()) {
      throw new Error("Each keyword must be non-empty.");
    }
    var trimmed = k.trim();
    var exists = clean.some(function (c) { return c.toLowerCase() === trimmed.toLowerCase(); });
    if (!exists) { clean.push(trimmed); }
  });

  title = title.trim();
  var words = title.toLowerCase().match(/[a-z0-9]+/g) || [];
  var counts = {};
  words.forEach(function (w) { counts[w] = (counts[w] || 0) + 1; });
  var repeated = Object.keys(counts).filter(function (w) {
    return counts[w] > MAX_WORD_REPEATS;
  }).sort();

  /* Whole-word/phrase match: "cat" must not count inside "Category",
     and "leak proof" should match "Leak-Proof". */
  var normalisedTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  var missing = clean.filter(function (k) {
    var phrase = k.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    return !new RegExp("\\b" + escapeRegExp(phrase) + "\\b").test(normalisedTitle);
  });

  var withinLimit = title.length <= maxLength;
  var score = 100
    - MISSING_KEYWORD_PENALTY * missing.length
    - REPEATED_WORD_PENALTY * repeated.length
    - (withinLimit ? 0 : OVER_LENGTH_PENALTY);

  return {
    length: title.length,
    within_limit: withinLimit,
    word_count: words.length,
    missing_keywords: missing,
    repeated_words: repeated,
    score: Math.max(0, score)
  };
}

/* ---- 4. Inventory reorder calculator ----
   Safety stock = daily sales x safety days
   Reorder point = daily sales x lead time + safety stock
   Days of cover = current stock / daily sales
   Suggested order = daily sales x order cycle + safety stock - current stock
   (never below 0; unit quantities rounded up). */
function calculateReorder(dailySales, leadTimeDays, currentStock, safetyDays, orderCycleDays) {
  dailySales = num("Daily sales", dailySales, { exclusiveMin: 0 });
  leadTimeDays = num("Lead time", leadTimeDays, { min: 0 });
  currentStock = num("Current stock", currentStock, { min: 0, whole: true });
  safetyDays = num("Safety days", safetyDays, { min: 0 });
  orderCycleDays = num("Order cycle", orderCycleDays, { exclusiveMin: 0 });

  var safetyStock = Math.ceil(dailySales * safetyDays);
  var reorderPoint = Math.ceil(dailySales * leadTimeDays + safetyStock);
  var daysOfCover = currentStock / dailySales;
  var suggestedOrder = Math.max(0,
    Math.ceil(dailySales * orderCycleDays + safetyStock - currentStock));
  var daysUntilReorder = Math.max(0, (currentStock - reorderPoint) / dailySales);

  return {
    safety_stock: safetyStock,
    reorder_point: reorderPoint,
    days_of_cover: round2(daysOfCover),
    suggested_order_qty: suggestedOrder,
    days_until_reorder: round2(daysUntilReorder),
    order_now: currentStock <= reorderPoint
  };
}

/* ---- 5. Target margin price (basic) ----
   price = (cost + shipping) / (1 - fee% - ad% - target margin%) */
function calculateTargetPrice(productCost, shipping, feePercent, adPercent, targetMarginPercent) {
  productCost = num("Product cost", productCost, { min: 0 });
  shipping = num("Shipping", shipping, { min: 0 });
  feePercent = num("Marketplace fee %", feePercent, { min: 0, max: 100 });
  adPercent = num("Ad spend %", adPercent, { min: 0, max: 100 });
  targetMarginPercent = num("Target margin %", targetMarginPercent, { min: 0, max: 100 });
  var keep = 1 - (feePercent + adPercent + targetMarginPercent) / 100;
  if (keep <= 0) {
    throw new Error("Fee % + ad % + target margin % must be under 100%.");
  }
  var price = (productCost + shipping) / keep;
  return {
    required_price: round2(price),
    profit_at_price: round2(price * targetMarginPercent / 100),
    margin_percent: round2(targetMarginPercent)
  };
}

/* ---- 6. Discount impact (basic) ---- */
function calculateDiscount(price, discountPercent, unitCost, feePercent) {
  price = num("Current price", price, { exclusiveMin: 0 });
  discountPercent = num("Discount %", discountPercent, { min: 0, max: 100 });
  unitCost = num("Unit cost", unitCost, { min: 0 });
  feePercent = num("Marketplace fee %", feePercent, { min: 0, max: 100 });
  var discounted = price * (1 - discountPercent / 100);
  var profitBefore = price * (1 - feePercent / 100) - unitCost;
  var profitAfter = discounted * (1 - feePercent / 100) - unitCost;
  var extraUnitsPercent = profitAfter > 0 && profitBefore > 0
    ? (profitBefore / profitAfter - 1) * 100 : null;
  return {
    discounted_price: round2(discounted),
    profit_before: round2(profitBefore),
    profit_after: round2(profitAfter),
    extra_units_percent: extraUnitsPercent === null ? null : round2(extraUnitsPercent)
  };
}

/* ---- Browser UI (skipped when run under Node for testing) ---- */
if (typeof document !== "undefined") {
  var $ = function (id) { return document.getElementById(id); };
  var money = function (n) { return "$" + n.toFixed(2); };
  var pct = function (n) { return n.toFixed(2) + "%"; };
  var lastResults = { profit: "", ppc: "", title: "", inventory: "", pricing: "", discount: "" };

  function readNumber(id) {
    var raw = $(id).value.trim();
    return raw === "" ? NaN : Number(raw);
  }

  function updateProfit() {
    var err = $("p-error");
    try {
      var r = calculateProfit(
        readNumber("p-price"), readNumber("p-cost"), readNumber("p-shipping"),
        readNumber("p-fee"), readNumber("p-ads"));
      err.textContent = "";
      $("p-r-fee").textContent = money(r.fee);
      $("p-r-total").textContent = money(r.total_cost);
      $("p-r-profit").textContent = money(r.profit);
      $("p-r-margin").textContent = pct(r.margin_percent);
      $("p-r-roi").textContent = pct(r.roi_percent);
      $("p-r-breakeven").textContent = pct(r.breakeven_acos_percent);
      $("p-verdict").textContent = r.profit > 0
        ? "Profitable. Keep your ACOS under " + pct(r.breakeven_acos_percent) + " to stay in profit."
        : "You lose money on every unit at these numbers — raise the price or cut costs before launching.";
      lastResults.profit =
        "Marketplace Profit Calculator\nFee: " + money(r.fee) +
        "\nTotal cost/unit: " + money(r.total_cost) +
        "\nProfit/unit: " + money(r.profit) +
        "\nMargin: " + pct(r.margin_percent) +
        "\nROI: " + pct(r.roi_percent) +
        "\nBreak-even ACOS: " + pct(r.breakeven_acos_percent);
    } catch (e) {
      err.textContent = e.message;
    }
  }

  function updatePPC() {
    var err = $("a-error");
    try {
      var r = calculatePPC(
        readNumber("a-impressions"), readNumber("a-clicks"), readNumber("a-spend"),
        readNumber("a-orders"), readNumber("a-revenue"));
      err.textContent = "";
      $("a-r-ctr").textContent = pct(r.ctr_percent);
      $("a-r-cpc").textContent = money(r.cpc);
      $("a-r-cvr").textContent = pct(r.conversion_rate_percent);
      $("a-r-acos").textContent = pct(r.acos_percent);
      $("a-r-roas").textContent = r.roas.toFixed(2) + "x";
      $("a-verdict").textContent =
        "Every $1 of ad spend returned $" + r.roas.toFixed(2) + " in revenue. " +
        "Compare ACOS (" + pct(r.acos_percent) + ") with your break-even ACOS from the profit calculator.";
      lastResults.ppc =
        "PPC Metrics\nCTR: " + pct(r.ctr_percent) +
        "\nCPC: " + money(r.cpc) +
        "\nConversion rate: " + pct(r.conversion_rate_percent) +
        "\nACOS: " + pct(r.acos_percent) +
        "\nROAS: " + r.roas.toFixed(2) + "x";
    } catch (e) {
      err.textContent = e.message;
    }
  }

  function updateTitle() {
    var err = $("t-error");
    try {
      var keywords = $("t-keywords").value.split(",")
        .map(function (k) { return k.trim(); })
        .filter(function (k) { return k.length > 0; });
      var r = checkTitle($("t-title").value, keywords, readNumber("t-max"));
      err.textContent = "";
      $("t-r-length").textContent = r.length + " characters" +
        (r.within_limit ? " (within limit)" : " (OVER limit)");
      $("t-r-words").textContent = String(r.word_count);
      $("t-r-missing").textContent = r.missing_keywords.length ? r.missing_keywords.join(", ") : "none";
      $("t-r-repeated").textContent = r.repeated_words.length ? r.repeated_words.join(", ") : "none";
      $("t-r-score").textContent = r.score + "/100";
      $("t-verdict").textContent = r.score >= 85
        ? "Strong title — keywords covered without stuffing."
        : r.score >= 60
          ? "Decent title — fix the issues above to improve it."
          : "Weak title — add missing keywords, remove repeats and check the length.";
      lastResults.title =
        "Listing Title Checker\nLength: " + r.length +
        "\nWord count: " + r.word_count +
        "\nMissing keywords: " + (r.missing_keywords.join(", ") || "none") +
        "\nRepeated words: " + (r.repeated_words.join(", ") || "none") +
        "\nQuality score: " + r.score + "/100";
    } catch (e) {
      err.textContent = e.message;
    }
  }

  function updateInventory() {
    var err = $("i-error");
    try {
      var r = calculateReorder(
        readNumber("i-daily"), readNumber("i-lead"), readNumber("i-stock"),
        readNumber("i-safety"), readNumber("i-cycle"));
      err.textContent = "";
      $("i-r-safety").textContent = r.safety_stock + " units";
      $("i-r-reorder").textContent = r.reorder_point + " units";
      $("i-r-cover").textContent = r.days_of_cover + " days";
      $("i-r-order").textContent = r.suggested_order_qty + " units";
      $("i-verdict").textContent = r.order_now
        ? "Order now — stock is at or below your reorder point of " + r.reorder_point +
          " units. Suggested order: " + r.suggested_order_qty + " units."
        : "Stock is healthy. You will hit the reorder point (" + r.reorder_point +
          " units) in about " + r.days_until_reorder + " days — plan to order then.";
      lastResults.inventory =
        "Inventory Reorder Calculator\nSafety stock: " + r.safety_stock + " units" +
        "\nReorder point: " + r.reorder_point + " units" +
        "\nDays of cover: " + r.days_of_cover + " days" +
        "\nSuggested order quantity: " + r.suggested_order_qty + " units" +
        "\nOrder now: " + (r.order_now ? "yes" : "no, in about " + r.days_until_reorder + " days");
    } catch (e) {
      err.textContent = e.message;
    }
  }

  function updatePricing() {
    var err = $("m-error");
    try {
      var r = calculateTargetPrice(
        readNumber("m-cost"), readNumber("m-shipping"), readNumber("m-fee"),
        readNumber("m-ads"), readNumber("m-target"));
      err.textContent = "";
      $("m-r-price").textContent = money(r.required_price);
      $("m-r-profit").textContent = money(r.profit_at_price);
      $("m-r-margin").textContent = pct(r.margin_percent);
      $("m-verdict").textContent = "Price at " + money(r.required_price) +
        " or above to hold a " + pct(r.margin_percent) + " margin at these costs.";
      lastResults.pricing =
        "Target Margin Price Calculator\nRequired price: " + money(r.required_price) +
        "\nProfit at that price: " + money(r.profit_at_price) +
        "\nMargin: " + pct(r.margin_percent);
    } catch (e) { err.textContent = e.message; }
  }

  function updateDiscount() {
    var err = $("d-error");
    try {
      var r = calculateDiscount(
        readNumber("d-price"), readNumber("d-discount"),
        readNumber("d-cost"), readNumber("d-fee"));
      err.textContent = "";
      $("d-r-price").textContent = money(r.discounted_price);
      $("d-r-before").textContent = money(r.profit_before);
      $("d-r-after").textContent = money(r.profit_after);
      $("d-r-units").textContent = r.extra_units_percent === null
        ? "not possible" : "+" + pct(r.extra_units_percent);
      $("d-verdict").textContent = r.profit_after <= 0
        ? "At this discount you lose money on every unit — volume cannot fix that."
        : "You must sell " + pct(r.extra_units_percent) +
          " more units during the sale just to make the same profit.";
      lastResults.discount =
        "Discount Impact Calculator\nDiscounted price: " + money(r.discounted_price) +
        "\nProfit before: " + money(r.profit_before) +
        "\nProfit after: " + money(r.profit_after) +
        "\nExtra units needed: " + (r.extra_units_percent === null ? "not possible" : "+" + pct(r.extra_units_percent));
    } catch (e) { err.textContent = e.message; }
  }

  function copyText(text, btn) {
    function done() {
      var old = btn.textContent;
      btn.textContent = "Copied!";
      setTimeout(function () { btn.textContent = old; }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (e) { /* ignore */ }
      document.body.removeChild(ta);
      done();
    }
  }

  ["p-price", "p-cost", "p-shipping", "p-fee", "p-ads"].forEach(function (id) {
    $(id).addEventListener("input", updateProfit);
  });
  ["a-impressions", "a-clicks", "a-spend", "a-orders", "a-revenue"].forEach(function (id) {
    $(id).addEventListener("input", updatePPC);
  });
  ["t-title", "t-keywords", "t-max"].forEach(function (id) {
    $(id).addEventListener("input", updateTitle);
  });
  ["i-daily", "i-lead", "i-stock", "i-safety", "i-cycle"].forEach(function (id) {
    $(id).addEventListener("input", updateInventory);
  });
  ["m-cost", "m-shipping", "m-fee", "m-ads", "m-target"].forEach(function (id) {
    $(id).addEventListener("input", updatePricing);
  });
  ["d-price", "d-discount", "d-cost", "d-fee"].forEach(function (id) {
    $(id).addEventListener("input", updateDiscount);
  });
  document.querySelectorAll(".copy-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      copyText(lastResults[btn.getAttribute("data-copy")] || "", btn);
    });
  });

  /* Header search: filters listing cards + calculator sections as you type;
     submitting jumps to the first matching tool. */
  var searchInput = $("tool-search");
  var searchForm = $("tool-search-form");
  var noResults = $("no-results");
  function filterTools() {
    var q = searchInput.value.trim().toLowerCase();
    var visible = 0;
    document.querySelectorAll("[data-search]").forEach(function (el) {
      var match = !q || el.getAttribute("data-search").indexOf(q) !== -1 ||
        el.textContent.toLowerCase().indexOf(q) !== -1;
      el.style.display = match ? "" : "none";
      if (match && el.classList.contains("tool-section")) { visible++; }
    });
    if (noResults) { noResults.hidden = visible !== 0; }
    return visible;
  }
  if (searchInput && searchForm) {
    searchInput.addEventListener("input", filterTools);
    searchForm.addEventListener("submit", function (e) {
      e.preventDefault();
      filterTools();
      var first = document.querySelector(".tool-section:not([style*='none'])");
      if (first) { first.scrollIntoView({ behavior: "smooth" }); }
    });
  }

  updateProfit();
  updatePPC();
  updateTitle();
  updateInventory();
  updatePricing();
  updateDiscount();
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { calculateProfit: calculateProfit, calculatePPC: calculatePPC, checkTitle: checkTitle, calculateReorder: calculateReorder, calculateTargetPrice: calculateTargetPrice, calculateDiscount: calculateDiscount };
}
