import crypto from "node:crypto";
import { getDb, withTransaction } from "./db";

export type PaymentProviderName = "sandbox" | "stripe" | "alipay";

export function getWebhookSecret(): string {
  return (
    process.env.PAYMENT_WEBHOOK_SECRET ||
    "aetherport_dev_webhook_secret_replace_in_prod"
  );
}

export function signWebhookPayload(rawPayload: string): string {
  return crypto
    .createHmac("sha256", getWebhookSecret())
    .update(rawPayload)
    .digest("hex");
}

export function verifyWebhookSignature(
  rawPayload: string,
  signature: string | null
): boolean {
  if (!signature) return false;
  const expected = signWebhookPayload(rawPayload);
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signature, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export interface CheckoutSessionResult {
  orderId: string;
  packageId: string;
  packageName: string;
  amountCents: number;
  currency: string;
  creditsToGrant: number;
  provider: PaymentProviderName;
  sandboxConfirmUrl: string;
  webhookSignature: string;
}

export function createCheckoutOrder(params: {
  userId: string;
  packageId: string;
  provider?: PaymentProviderName;
}): CheckoutSessionResult {
  const db = getDb();
  const pkg = db
    .prepare(
      "SELECT id, name, credits_amount, bonus_credits, price_cents, currency, active FROM credit_packages WHERE id = ?"
    )
    .get(params.packageId) as
    | {
        id: string;
        name: string;
        credits_amount: number;
        bonus_credits: number;
        price_cents: number;
        currency: string;
        active: number;
      }
    | undefined;

  if (!pkg || !pkg.active) {
    throw new Error("所选点数套餐不存在或已下架");
  }

  const orderId = `ord_${crypto.randomBytes(8).toString("hex")}`;
  const provider: PaymentProviderName = params.provider || "sandbox";
  const creditsToGrant = pkg.credits_amount + pkg.bonus_credits;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO orders (id, user_id, package_id, amount_cents, currency, credits_to_grant, provider, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
  ).run(
    orderId,
    params.userId,
    pkg.id,
    pkg.price_cents,
    pkg.currency,
    creditsToGrant,
    provider,
    now
  );

  // For local sandbox demo, pre-sign the deterministic webhook payload so the frontend simulator
  // invokes the exact same verified webhook fulfillment pipeline as a real Stripe/Alipay callback.
  const payload = JSON.stringify({ orderId, event: "payment.succeeded" });
  const webhookSignature = signWebhookPayload(payload);

  return {
    orderId,
    packageId: pkg.id,
    packageName: pkg.name,
    amountCents: pkg.price_cents,
    currency: pkg.currency,
    creditsToGrant,
    provider,
    sandboxConfirmUrl: "/api/billing/webhook",
    webhookSignature,
  };
}

export function fulfillPaidOrder(params: {
  orderId: string;
  providerRef?: string;
}): {
  alreadyPaid: boolean;
  orderId: string;
  creditsGranted: number;
  newBalance: number;
} {
  return withTransaction((db) => {
    const order = db
      .prepare(
        "SELECT id, user_id, package_id, credits_to_grant, status FROM orders WHERE id = ?"
      )
      .get(params.orderId) as
      | {
          id: string;
          user_id: string;
          package_id: string;
          credits_to_grant: number;
          status: string;
        }
      | undefined;

    if (!order) {
      throw new Error("订单不存在");
    }

    const user = db
      .prepare("SELECT credits FROM users WHERE id = ?")
      .get(order.user_id) as { credits: number } | undefined;

    if (!user) {
      throw new Error("订单关联用户不存在");
    }

    if (order.status === "paid") {
      return {
        alreadyPaid: true,
        orderId: order.id,
        creditsGranted: 0,
        newBalance: user.credits,
      };
    }

    const now = new Date().toISOString();
    const newBalance = user.credits + order.credits_to_grant;
    const providerRef =
      params.providerRef || `pay_${crypto.randomBytes(6).toString("hex")}`;

    db.prepare(
      "UPDATE orders SET status = 'paid', provider_ref = ?, paid_at = ? WHERE id = ?"
    ).run(providerRef, now, order.id);

    db.prepare("UPDATE users SET credits = ? WHERE id = ?").run(
      newBalance,
      order.user_id
    );

    db.prepare(
      `INSERT INTO credit_ledger (id, user_id, delta, balance_after, reason_code, description, ref_id, created_at)
       VALUES (?, ?, ?, ?, 'topup', ?, ?, ?)`
    ).run(
      `led_${crypto.randomBytes(8).toString("hex")}`,
      order.user_id,
      order.credits_to_grant,
      newBalance,
      `充值套餐 ${order.package_id} 到账`,
      order.id,
      now
    );

    return {
      alreadyPaid: false,
      orderId: order.id,
      creditsGranted: order.credits_to_grant,
      newBalance,
    };
  });
}

export function spendUserCredits(params: {
  userId: string;
  amount: number;
  reasonCode: string;
  description: string;
  refId?: string;
}): number {
  if (params.amount <= 0) {
    throw new Error("点数扣减金额必须大于 0");
  }

  return withTransaction((db) => {
    const user = db
      .prepare("SELECT credits FROM users WHERE id = ?")
      .get(params.userId) as { credits: number } | undefined;
    if (!user) throw new Error("用户不存在");
    if (user.credits < params.amount) {
      throw new Error(
        `Credits 余额不足（当前 ${user.credits}，需要 ${params.amount}），请先前往点数商城充值。`
      );
    }

    const newBalance = user.credits - params.amount;
    const now = new Date().toISOString();

    db.prepare("UPDATE users SET credits = ? WHERE id = ?").run(
      newBalance,
      params.userId
    );
    db.prepare(
      `INSERT INTO credit_ledger (id, user_id, delta, balance_after, reason_code, description, ref_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      `led_${crypto.randomBytes(8).toString("hex")}`,
      params.userId,
      -params.amount,
      newBalance,
      params.reasonCode,
      params.description,
      params.refId || null,
      now
    );

    return newBalance;
  });
}
