"use strict";
/* Ecom Tools Hub — vanilla JS, no dependencies.
   Formulas match the Python projects in this GitHub account:
   marketplace-profit-calculator, ppc-metrics-calculator, listing-title-checker, keyword-frequency-helper. */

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
  var counts = Object.create(null);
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

/* ---- 7. Keyword frequency checker ----
   Mirrors keyword-frequency-helper (Python): stopwords excluded from
   top words/phrases, whole-word keyword matching, stuffing flagged
   only at 4+ uses above the density threshold (default 3%). */
var STOPWORDS = Object.create(null);
("a an and are as at be by for from has have in is it its of on or our " +
 "that the this to with you your").split(" ").forEach(function (w) { STOPWORDS[w] = true; });
var MIN_STUFFING_COUNT = 4;
var DEFAULT_STUFFING_THRESHOLD = 3.0;

function analyseKeywords(text, keywords, topN, stuffingThreshold) {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Listing text must not be empty.");
  }
  if (!Array.isArray(keywords)) { throw new Error("Keywords must be a list."); }
  topN = topN === undefined ? 10 : topN;
  if (typeof topN !== "number" || Math.floor(topN) !== topN || topN <= 0) {
    throw new Error("Top count must be a positive whole number.");
  }
  stuffingThreshold = stuffingThreshold === undefined
    ? DEFAULT_STUFFING_THRESHOLD : stuffingThreshold;
  if (typeof stuffingThreshold !== "number" || !isFinite(stuffingThreshold) ||
      stuffingThreshold <= 0 || stuffingThreshold > 100) {
    throw new Error("Stuffing threshold must be a number between 0 and 100.");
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

  var words = text.toLowerCase().match(/[a-z0-9]+/g) || [];
  if (!words.length) { throw new Error("Listing text must contain at least one word."); }
  var wordCount = words.length;
  var counts = Object.create(null), order = [];
  words.forEach(function (w) {
    if (!counts[w]) { order.push(w); }
    counts[w] = (counts[w] || 0) + 1;
  });
  var uniqueCount = Object.keys(counts).length;
  var sentences = text.split(/[.!?]+/).filter(function (s) { return s.trim(); });
  var sentenceCount = Math.max(1, sentences.length);
  function density(c) { return round2(c / wordCount * 100); }
  function byCountThenFirstSeen(a, b) {
    return counts[b] - counts[a] || order.indexOf(a) - order.indexOf(b);
  }

  var contentWords = Object.keys(counts).filter(function (w) { return !STOPWORDS[w]; });
  var topWords = contentWords.slice().sort(byCountThenFirstSeen).slice(0, topN)
    .map(function (w) { return { word: w, count: counts[w], density_percent: density(counts[w]) }; });

  var bigramCounts = Object.create(null), bigramOrder = [];
  for (var i = 0; i + 1 < words.length; i++) {
    if (STOPWORDS[words[i]] || STOPWORDS[words[i + 1]]) { continue; }
    var phrase = words[i] + " " + words[i + 1];
    if (!bigramCounts[phrase]) { bigramOrder.push(phrase); }
    bigramCounts[phrase] = (bigramCounts[phrase] || 0) + 1;
  }
  var topPhrases = Object.keys(bigramCounts)
    .sort(function (a, b) {
      return bigramCounts[b] - bigramCounts[a] ||
        bigramOrder.indexOf(a) - bigramOrder.indexOf(b);
    })
    .slice(0, topN)
    .filter(function (p) { return bigramCounts[p] > 1; })
    .map(function (p) {
      return { phrase: p, count: bigramCounts[p], density_percent: density(bigramCounts[p]) };
    });

  var normalisedText = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  var keywordReport = clean.map(function (k) {
    var phrase = k.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    var matches = phrase
      ? normalisedText.match(new RegExp("\\b" + escapeRegExp(phrase) + "\\b", "g"))
      : null;
    var count = matches ? matches.length : 0;
    return { keyword: k, count: count, density_percent: density(count), present: count > 0 };
  });

  var warnings = [];
  contentWords.forEach(function (w) {
    if (counts[w] >= MIN_STUFFING_COUNT && density(counts[w]) > stuffingThreshold) {
      warnings.push("\"" + w + "\" appears " + counts[w] + " times (" +
        density(counts[w]) + "% density) — possible keyword stuffing");
    }
  });
  keywordReport.forEach(function (e) {
    var phrase = e.keyword.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (e.count >= MIN_STUFFING_COUNT && e.density_percent > stuffingThreshold &&
        !counts[phrase]) {
      warnings.push("keyword \"" + e.keyword + "\" appears " + e.count +
        " times (" + e.density_percent + "% density) — possible keyword stuffing");
    }
  });

  var totalLength = words.reduce(function (sum, w) { return sum + w.length; }, 0);
  return {
    word_count: wordCount,
    unique_word_count: uniqueCount,
    unique_ratio_percent: round2(uniqueCount / wordCount * 100),
    avg_word_length: round2(totalLength / wordCount),
    sentence_count: sentenceCount,
    avg_words_per_sentence: round2(wordCount / sentenceCount),
    top_words: topWords,
    top_phrases: topPhrases,
    keyword_report: keywordReport,
    present_keywords: keywordReport.filter(function (e) { return e.present; })
      .map(function (e) { return e.keyword; }),
    missing_keywords: keywordReport.filter(function (e) { return !e.present; })
      .map(function (e) { return e.keyword; }),
    stuffing_warnings: warnings
  };
}


/* ---- 8. Amazon fee estimator (matches amazon-fee-estimator Python) ---- */
function estimateAmazonFees(price, referralPercent, fulfilmentFee, cubicFeet,
                            storageMonths, storageRate, productCost) {
  price = num("Selling price", price, { exclusiveMin: 0 });
  referralPercent = num("Referral fee %", referralPercent, { min: 0, max: 100 });
  fulfilmentFee = num("Fulfilment fee", fulfilmentFee, { min: 0 });
  cubicFeet = num("Packaged volume", cubicFeet, { min: 0 });
  storageMonths = num("Months in storage", storageMonths, { min: 0 });
  storageRate = num("Storage rate", storageRate, { min: 0 });
  productCost = num("Product cost", productCost === undefined ? 0 : productCost, { min: 0 });

  var referralFee = price * referralPercent / 100;
  var storageFee = cubicFeet * storageRate * storageMonths;
  var totalFees = referralFee + fulfilmentFee + storageFee;
  var net = price - totalFees;

  return {
    referral_fee: round2(referralFee),
    fulfilment_fee: round2(fulfilmentFee),
    storage_fee: round2(storageFee),
    total_fees: round2(totalFees),
    fee_percent_of_price: round2(totalFees / price * 100),
    net_before_product_cost: round2(net),
    profit_after_product_cost: round2(net - productCost)
  };
}

/* ---- Browser UI (skipped when run under Node for testing) ---- */
if (typeof document !== "undefined") {
  var $ = function (id) { return document.getElementById(id); };
  var money = function (n) { return "$" + n.toFixed(2); };
  var pct = function (n) { return n.toFixed(2) + "%"; };
  var lastResults = { profit: "", ppc: "", title: "", inventory: "", pricing: "", discount: "", keywords: "", fees: "" };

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

  function updateKeywords() {
    var err = $("k-error");
    try {
      var keywords = $("k-keywords").value.split(",")
        .map(function (k) { return k.trim(); })
        .filter(function (k) { return k.length > 0; });
      var r = analyseKeywords($("k-text").value, keywords);
      err.textContent = "";
      var topWords = r.top_words.slice(0, 5).map(function (e) {
        return e.word + " " + e.count + "x (" + pct(e.density_percent) + ")";
      }).join(", ") || "none";
      var topPhrases = r.top_phrases.slice(0, 5).map(function (e) {
        return e.phrase + " " + e.count + "x (" + pct(e.density_percent) + ")";
      }).join(", ") || "none repeated";
      $("k-r-words").textContent = String(r.word_count);
      $("k-r-unique").textContent = r.unique_word_count +
        " (" + pct(r.unique_ratio_percent) + " unique)";
      $("k-r-top").textContent = topWords;
      $("k-r-phrases").textContent = topPhrases;
      $("k-r-missing").textContent = r.missing_keywords.length
        ? r.missing_keywords.join(", ") : "none";
      $("k-r-stuffing").textContent = r.stuffing_warnings.length
        ? r.stuffing_warnings.join("; ") : "none — density looks natural";
      $("k-verdict").textContent = r.stuffing_warnings.length
        ? "Density is crossing into stuffing — trim the repeated words so the copy reads naturally."
        : r.missing_keywords.length
          ? "No stuffing, but " + r.missing_keywords.join(", ") +
            (r.missing_keywords.length > 1
              ? " are missing — add them to your bullets if they are true for the product."
              : " is missing — add it to a bullet if it is true for the product.")
          : "All target keywords are present and density looks natural.";
      lastResults.keywords =
        "Keyword Frequency Checker\nWords: " + r.word_count +
        " (" + r.unique_word_count + " unique, " + pct(r.unique_ratio_percent) + ")" +
        "\nTop words: " + topWords +
        "\nTop phrases: " + topPhrases +
        "\nMissing keywords: " + (r.missing_keywords.join(", ") || "none") +
        "\nStuffing warnings: " + (r.stuffing_warnings.join("; ") || "none");
    } catch (e) { err.textContent = e.message; }
  }


  function updateFees() {
    var err = $("f-error");
    try {
      var r = estimateAmazonFees(
        readNumber("f-price"), readNumber("f-referral"),
        readNumber("f-fulfilment"), readNumber("f-volume"),
        readNumber("f-months"), readNumber("f-storage-rate"),
        readNumber("f-cost"));
      err.textContent = "";
      $("f-r-total").textContent = money(r.total_fees);
      $("f-r-referral").textContent = money(r.referral_fee);
      $("f-r-fulfilment").textContent = money(r.fulfilment_fee);
      $("f-r-storage").textContent = money(r.storage_fee);
      $("f-r-percent").textContent = pct(r.fee_percent_of_price);
      $("f-r-net").textContent = money(r.net_before_product_cost);
      $("f-r-profit").textContent = money(r.profit_after_product_cost);
      $("f-verdict").textContent = r.profit_after_product_cost <= 0
        ? "At this price, Amazon fees and product cost leave no profit — raise the price, cut costs, or rethink the product."
        : "Amazon fees take " + pct(r.fee_percent_of_price) +
          " of your price. Confirm current rates in Seller Central before launching.";
      lastResults.fees =
        "Amazon Fee Estimator\nTotal fees: " + money(r.total_fees) +
        " (" + pct(r.fee_percent_of_price) + " of price)" +
        "\nReferral fee: " + money(r.referral_fee) +
        "\nFBA fulfilment fee: " + money(r.fulfilment_fee) +
        "\nStorage estimate: " + money(r.storage_fee) +
        "\nNet before product cost: " + money(r.net_before_product_cost) +
        "\nProfit after product cost: " + money(r.profit_after_product_cost);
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

  /* Category pages carry only their own tools: bind + run each calculator
     only when its inputs exist on this page. */
  function bind(ids, fn) {
    if (!ids.every(function (id) { return $(id); })) { return; }
    ids.forEach(function (id) { $(id).addEventListener("input", fn); });
    fn();
  }
  bind(["p-price", "p-cost", "p-shipping", "p-fee", "p-ads"], updateProfit);
  bind(["a-impressions", "a-clicks", "a-spend", "a-orders", "a-revenue"], updatePPC);
  bind(["t-title", "t-keywords", "t-max"], updateTitle);
  bind(["i-daily", "i-lead", "i-stock", "i-safety", "i-cycle"], updateInventory);
  bind(["m-cost", "m-shipping", "m-fee", "m-ads", "m-target"], updatePricing);
  bind(["d-price", "d-discount", "d-cost", "d-fee"], updateDiscount);
  bind(["k-text", "k-keywords"], updateKeywords);
  bind(["f-price", "f-referral", "f-fulfilment", "f-volume", "f-months",
        "f-storage-rate", "f-cost"], updateFees);
  if ($("f-category")) {
    $("f-category").addEventListener("change", function () {
      $("f-referral").value = this.value; updateFees();
    });
  }
  if ($("f-tier")) {
    $("f-tier").addEventListener("change", function () {
      $("f-fulfilment").value = this.value; updateFees();
    });
  }
  document.querySelectorAll(".copy-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      copyText(lastResults[btn.getAttribute("data-copy")] || "", btn);
    });
  });

  /* Header search: filters category cards (home) or tool sections
     (category pages) as you type; submitting jumps to the first match. */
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
      if (match) { visible++; }
    });
    if (noResults) { noResults.hidden = visible !== 0; }
    return visible;
  }
  if (searchInput && searchForm) {
    var qParam = new URLSearchParams(window.location.search).get("q");
    if (qParam) { searchInput.value = qParam; filterTools(); }
    searchInput.addEventListener("input", filterTools);
    searchForm.addEventListener("submit", function (e) {
      if (!document.querySelector("[data-search]")) { return; }
      e.preventDefault();
      filterTools();
      var first = document.querySelector("[data-search]:not([style*='none'])");
      if (first) { first.scrollIntoView({ behavior: "smooth" }); }
    });
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { calculateProfit: calculateProfit, calculatePPC: calculatePPC, checkTitle: checkTitle, calculateReorder: calculateReorder, calculateTargetPrice: calculateTargetPrice, calculateDiscount: calculateDiscount, analyseKeywords: analyseKeywords };
}

/* ===== Analytics + subscribe (v6) =====
   OWNER SETUP — the only two things to activate:
   1) GoatCounter: sign up free at goatcounter.com with site code "ecombytafo"
      (or change the code in index.html). Events below then appear in its dashboard.
   2) Subscribe endpoint: paste your free Formspree (formspree.io) or Buttondown
      form endpoint between the quotes below. While empty, subscribing opens a
      pre-filled email to ecombytafo@gmail.com instead (still functional). */
var SUBSCRIBE_ENDPOINT = "https://formspree.io/f/xbgyqbjr";

function trackEvent(name) {
  try {
    if (typeof window !== "undefined" && window.goatcounter && window.goatcounter.count) {
      window.goatcounter.count({ path: "event/" + name, title: name, event: true });
    }
  } catch (e) { /* analytics must never break the tools */ }
}

function attribution() {
  var data = { referrer: "", utm_source: "", utm_medium: "", utm_campaign: "" };
  try {
    var params = new URLSearchParams(window.location.search);
    data.referrer = document.referrer || "";
    ["utm_source", "utm_medium", "utm_campaign"].forEach(function (k) {
      data[k] = params.get(k) || "";
    });
    var saved = sessionStorage.getItem("eth-attribution");
    if (saved) { return JSON.parse(saved); }
    sessionStorage.setItem("eth-attribution", JSON.stringify(data));
  } catch (e) { /* private mode etc. */ }
  return data;
}

function initGrowth() {
  var attr = attribution();

  /* --- floating back-to-top button (both pages) --- */
  var toTop = document.getElementById("back-to-top-btn");
  if (toTop) {
    var ticking = false;
    function toggleToTop() {
      var show = window.scrollY > 600;
      if (show && toTop.hidden) { toTop.hidden = false; }
      /* next frame so the fade/slide transition runs */
      requestAnimationFrame(function () { toTop.classList.toggle("visible", show); });
      if (!show) { setTimeout(function () { if (window.scrollY <= 600) { toTop.hidden = true; } }, 300); }
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(toggleToTop); }
    }, { passive: true });
    toggleToTop();
    toTop.addEventListener("click", function () {
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      trackEvent("back-to-top");
    });
  }
  var lastTool = "unknown";
  var engagedAt = null;
  var popupTimer = null;

  document.querySelectorAll("[data-track]").forEach(function (el) {
    el.addEventListener("click", function () { trackEvent(el.getAttribute("data-track")); });
  });

  var shareCopy = document.getElementById("share-copy");
  if (shareCopy) {
    shareCopy.addEventListener("click", function () {
      var url = "https://ecombytafo-dev.github.io/ecom-tools-hub/?utm_source=copy&utm_medium=share&utm_campaign=share";
      function done() { shareCopy.textContent = "Link copied!"; setTimeout(function () { shareCopy.textContent = "Copy link"; }, 1600); }
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(done, done); } else { done(); }
    });
  }

  /* --- subscribe popup state --- */
  var modal = document.getElementById("subscribe-modal");
  var closeBtn = document.getElementById("subscribe-close");
  var lastFocus = null;
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function popupAllowed() {
    if (lsGet("eth-subscribed")) { return false; }
    var dismissed = parseInt(lsGet("eth-sub-dismissed") || "0", 10);
    return !dismissed || (Date.now() - dismissed) > 7 * 24 * 60 * 60 * 1000;
  }
  function openPopup(source) {
    if (!modal || !modal.hidden || !popupAllowed()) { return; }
    lastTool = source || lastTool;
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    trackEvent("subscribe-open-" + lastTool);
    var input = document.getElementById("sub-email-popup");
    if (input) { setTimeout(function () { input.focus(); }, 60); }
  }
  function closePopup(markDismissed) {
    if (!modal || modal.hidden) { return; }
    modal.hidden = true;
    document.body.style.overflow = "";
    if (markDismissed) { lsSet("eth-sub-dismissed", String(Date.now())); trackEvent("subscribe-dismiss"); }
    if (lastFocus && lastFocus.focus) { lastFocus.focus(); }
  }
  if (closeBtn) { closeBtn.addEventListener("click", function () { closePopup(true); }); }
  if (modal) {
    modal.addEventListener("click", function (e) { if (e.target === modal) { closePopup(true); } });
    document.addEventListener("keydown", function (e) {
      if (modal.hidden) { return; }
      if (e.key === "Escape") { closePopup(true); }
      if (e.key === "Tab") {
        var focusables = modal.querySelectorAll("button, input, a[href]");
        var list = Array.prototype.filter.call(focusables, function (el) { return el.offsetParent !== null; });
        if (!list.length) { return; }
        var first = list[0], last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* triggers: first copy-results, or 60s after first tool input change */
  document.querySelectorAll(".copy-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var tool = btn.getAttribute("data-copy") || "tool";
      trackEvent("copy-results-" + tool);
      setTimeout(function () { openPopup(tool); }, 900);
    });
  });
  document.querySelectorAll(".tool-section input, .tool-section textarea").forEach(function (input) {
    input.addEventListener("input", function () {
      var section = input.closest(".tool-section");
      if (section) { lastTool = section.id || lastTool; }
      if (!engagedAt) {
        engagedAt = Date.now();
        popupTimer = setTimeout(function () { openPopup(lastTool); }, 60000);
      }
    });
  });

  /* --- subscribe submit (popup + inline share this logic) --- */
  document.querySelectorAll("[data-subscribe-form]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var emailInput = form.querySelector("input[type=email]");
      var honeypot = form.querySelector(".hp-field");
      var msg = form.querySelector(".subscribe-msg");
      var email = (emailInput.value || "").trim();
      if (honeypot && honeypot.value) { return; } /* bot */
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        msg.textContent = "Please enter a valid email address.";
        emailInput.focus();
        return;
      }
      var payload = {
        email: email,
        source: form.getAttribute("data-source") || "site",
        tool: lastTool,
        referrer: attr.referrer,
        utm_source: attr.utm_source,
        utm_medium: attr.utm_medium,
        utm_campaign: attr.utm_campaign
      };
      function success(text) {
        lsSet("eth-subscribed", "1");
        trackEvent("subscribe-submit-" + payload.source);
        msg.textContent = text;
        form.querySelectorAll("input, button").forEach(function (el) { el.disabled = true; });
        if (form.getAttribute("data-source") === "popup") {
          setTimeout(function () { closePopup(false); }, 2200);
        }
      }
      if (SUBSCRIBE_ENDPOINT) {
        msg.textContent = "Subscribing…";
        fetch(SUBSCRIBE_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(payload)
        }).then(function (res) {
          if (res.ok) { success("You're in! New tools will land in your inbox."); }
          else { msg.textContent = "Something went wrong — please try again."; }
        }).catch(function () { msg.textContent = "Network error — please try again."; });
      } else {
        var subject = encodeURIComponent("Subscribe me to new free seller tools");
        var body = encodeURIComponent("Hi Tafazul,\n\nPlease subscribe this email for new free seller tools: " + email +
          "\n(Source: " + payload.source + ", tool: " + payload.tool + ")");
        window.location.href = "mailto:ecombytafo@gmail.com?subject=" + subject + "&body=" + body;
        success("Almost done — just press send in your email app and you're subscribed.");
      }
    });
  });
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGrowth);
  } else { initGrowth(); }
}

/* ===== Scroll reveal (fade-up) ===== */
(function () {
  if (typeof document === "undefined") { return; }
  document.documentElement.classList.add("js-reveal");
  var els = document.querySelectorAll(".reveal");
  if (!els.length) { return; }
  if (!("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    els.forEach(function (el) { el.classList.add("in"); });
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  els.forEach(function (el) { io.observe(el); });
})();
