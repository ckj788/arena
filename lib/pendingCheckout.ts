const prefix = "indieclash:pending-checkout:";
const lifetime = 48 * 60 * 60_000;

export function rememberCheckout(userId: string, orderId: string, sessionId: string) {
  try {
    localStorage.setItem(prefix + userId + ":" + orderId, JSON.stringify({ sessionId, expires: Date.now() + lifetime }));
  } catch { /* Stripe's webhook and the receipt also confirm payment. */ }
}

export function forgetCheckout(userId: string, orderId: string) {
  try { localStorage.removeItem(prefix + userId + ":" + orderId); } catch { /* Storage may be disabled. */ }
}

export function pendingCheckouts(userId: string) {
  const entries: { orderId: string; sessionId: string }[] = [];
  const ownerPrefix = prefix + userId + ":";
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(ownerPrefix)) continue;
      const orderId = key.slice(ownerPrefix.length);
      try {
        const item = JSON.parse(localStorage.getItem(key) ?? "null");
        if (item?.expires > Date.now() && typeof item.sessionId === "string") {
          entries.push({ orderId, sessionId: item.sessionId });
          continue;
        }
      } catch { /* Discard malformed records. */ }
      forgetCheckout(userId, orderId);
    }
  } catch { /* Fall back to the stored order history. */ }
  return entries;
}
