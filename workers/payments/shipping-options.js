export function normalizeShippingRates(result, usdGhsRate) {
  const rows = Array.isArray(result) ? result : [];
  const fx = Number(usdGhsRate);
  if (!Number.isFinite(fx) || fx <= 0) return [];
  const byMethod = new Map();
  for (const candidate of rows) {
    if (!candidate || typeof candidate !== "object") continue;
    const method = String(candidate.id || candidate.shipping || "").trim().toUpperCase();
    if (!["STANDARD", "EXPRESS"].includes(method) || byMethod.has(method)) continue;
    const amount = Number(candidate.rate);
    const currency = String(candidate.currency || "").trim().toUpperCase();
    if (!Number.isFinite(amount) || amount < 0 || currency !== "USD") continue;
    const shippingUsdMinor = Math.round(amount * 100);
    const shippingMinor = Math.round(shippingUsdMinor * fx);
    if (!Number.isSafeInteger(shippingUsdMinor) || !Number.isSafeInteger(shippingMinor)) continue;
    byMethod.set(method, {
      method,
      rate: candidate,
      shipping_usd_minor: shippingUsdMinor,
      shipping_minor: shippingMinor
    });
  }
  return ["STANDARD", "EXPRESS"].filter(method => byMethod.has(method)).map(method => byMethod.get(method));
}

export function selectShippingRate(options, requestedMethod = "STANDARD") {
  const method = String(requestedMethod || "STANDARD").trim().toUpperCase();
  if (!["STANDARD", "EXPRESS"].includes(method)) {
    throw new Error("Choose a valid shipping method.");
  }
  const standard = options.find(option => option.method === "STANDARD");
  if (!standard) {
    throw new Error("Standard shipping is unavailable or its live quote is invalid. Please contact support@maisontenacious.com.");
  }
  const selected = options.find(option => option.method === method);
  if (!selected) {
    throw new Error(method === "EXPRESS"
      ? "Express shipping is not available for this order and delivery address. Choose Standard shipping."
      : "The selected shipping method is unavailable. Please request a fresh quote.");
  }
  return selected;
}
