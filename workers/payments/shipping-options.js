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
