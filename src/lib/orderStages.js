/**
 * The six stages an order moves through, and how the stored status maps onto
 * them.
 *
 * ## Why a mapping rather than six status values
 *
 * Three surfaces write `status` and they do not agree. The customer app writes
 * `Pending` and `Payment Pending`; the dashboard writes `Accepted`,
 * `Preparing`, `Ready`; the delivery app writes `Out for Delivery` — and one
 * client writes it without spaces. `Delivered` and `Completed` both exist and
 * mean the same thing.
 *
 * Collapsing that to six stored values would be the tidier answer, and it is
 * the one to reach eventually. It is not the one to reach in the middle of
 * service: it needs a migration over live orders and a matching release of two
 * Flutter apps that cannot be compiled here. So this maps instead. Nothing
 * about the stored data changes, orders in flight keep working, and the
 * delivery app can go on writing whatever it writes.
 *
 * The mapping is deliberately total: an unrecognised status lands in
 * {@link STAGE.ORDERS} rather than vanishing. A status nobody planned for is a
 * thing to notice at the top of the queue, not a document that quietly stops
 * appearing anywhere.
 *
 * ## READY used to live inside PREPARING
 *
 * It was folded in on the reasoning that a cooked meal still on the pass has
 * not left the kitchen. That is still true, but it turned out to matter
 * operationally which of the two an order is in: "still cooking" and "cooked,
 * waiting for a rider" call for different actions (kitchen staff vs. whoever
 * assigns riders) and looked identical in one bucket. Split into its own
 * stage so the dashboard can tell them apart; `isInKitchenQueue` below still
 * counts both, because the food has not left the building either way.
 */

export const STAGE = {
  ORDERS: 'orders',
  PREPARING: 'preparing',
  READY: 'ready',
  OUT_FOR_DELIVERY: 'out_for_delivery',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

/** Tab order, left to right. Labels are display only. */
export const STAGES = [
  { id: STAGE.ORDERS, label: 'New Orders' },
  { id: STAGE.PREPARING, label: 'Preparing' },
  { id: STAGE.READY, label: 'Ready for Pickup' },
  { id: STAGE.OUT_FOR_DELIVERY, label: 'Out for Delivery' },
  { id: STAGE.COMPLETED, label: 'Completed' },
  { id: STAGE.CANCELLED, label: 'Cancelled' },
];

export const STAGE_LABEL = Object.fromEntries(STAGES.map((s) => [s.id, s.label]));

/** Spaces, underscores and case are noise; three clients disagree on all three. */
export function normaliseStatus(status) {
  return String(status || '').toLowerCase().replace(/[\s_-]/g, '');
}

/**
 * Every stored spelling, grouped.
 *
 * `Ready` gets its own stage: the meal is cooked and on the pass, but a rider
 * has not taken it yet — a different operational moment from "still cooking"
 * and from "a bike is moving", so it is neither PREPARING nor
 * OUT_FOR_DELIVERY.
 */
const STATUS_TO_STAGE = new Map(Object.entries({
  // — Orders: arrived, not yet cooking.
  pending: STAGE.ORDERS,
  paymentpending: STAGE.ORDERS,
  new: STAGE.ORDERS,
  placed: STAGE.ORDERS,
  confirmed: STAGE.ORDERS,
  accepted: STAGE.ORDERS,

  // — Preparing: actively cooking in the kitchen.
  preparing: STAGE.PREPARING,
  cooking: STAGE.PREPARING,
  inkitchen: STAGE.PREPARING,

  // — Ready: cooked, on the pass, waiting for a rider or a pickup.
  ready: STAGE.READY,
  readyforpickup: STAGE.READY,

  // — Out for delivery: a rider has it.
  outfordelivery: STAGE.OUT_FOR_DELIVERY,
  pickedup: STAGE.OUT_FOR_DELIVERY,
  ontheway: STAGE.OUT_FOR_DELIVERY,
  dispatched: STAGE.OUT_FOR_DELIVERY,

  // — Completed. Two spellings, one meaning.
  delivered: STAGE.COMPLETED,
  completed: STAGE.COMPLETED,

  // — Cancelled.
  cancelled: STAGE.CANCELLED,
  canceled: STAGE.CANCELLED,
  rejected: STAGE.CANCELLED,
}));

/** @returns {string} one of STAGE.*, never undefined. */
export function stageOf(order) {
  const raw = typeof order === 'string' ? order : order?.status;
  return STATUS_TO_STAGE.get(normaliseStatus(raw)) || STAGE.ORDERS;
}

/**
 * True when the order is still live work: placed, and neither delivered nor
 * cancelled.
 *
 * Screens were open-coding this as `status !== 'Delivered' && status !==
 * 'Cancelled'`, which is wrong on the vocabulary this module exists to
 * describe. `Completed` means the same as `Delivered` and `Canceled` /
 * `Rejected` mean the same as `Cancelled`, so all three slipped through the
 * literal comparison and finished orders stayed on the live radar
 * indefinitely — visible as an in-flight count that only ever grew.
 *
 * Going through `stageOf` makes it right for every spelling, including ones
 * nobody has written yet: an unrecognised status maps to ORDERS and therefore
 * counts as active, which is the safe direction to be wrong in. An order
 * nobody planned for should appear at the top of the queue, not disappear.
 *
 * @param {object|string} order  an order document, or a status string
 */
export function isActiveOrder(order) {
  const stage = stageOf(order);
  return stage !== STAGE.COMPLETED && stage !== STAGE.CANCELLED;
}

/**
 * How many of the newest orders a live operational screen subscribes to.
 *
 * Active orders are always among the most recent, so a recency window bounds
 * the read without a status filter — see the note in LiveCommandCenter for
 * why status is the wrong thing to select on here. 300 is comfortably above
 * any plausible simultaneous in-flight count; screens flag saturation rather
 * than silently under-reporting if that ever stops holding.
 */
export const ACTIVE_ORDER_WINDOW = 300;

/**
 * True when the order should appear in the kitchen queue — still cooking, or
 * cooked and waiting on the pass. Both are "the food has not left the
 * building yet".
 */
export function isInKitchenQueue(order) {
  const stage = stageOf(order);
  return stage === STAGE.PREPARING || stage === STAGE.READY;
}

/**
 * The status to write for a given move, and whether the move is allowed from
 * where the order currently is.
 *
 * Both the dashboard and the delivery app can drive a transition, and they can
 * race — a rider marking Out for Delivery while an admin marks Ready. Rather
 * than forbid that, the rule is simply that an order never moves backwards: a
 * transition to a stage at or before the current one is refused, so a late
 * write from a slow client cannot pull an order back out of a stage it has
 * already left.
 */
const STAGE_ORDER = [
  STAGE.ORDERS,
  STAGE.PREPARING,
  STAGE.READY,
  STAGE.OUT_FOR_DELIVERY,
  STAGE.COMPLETED,
];

/** Canonical status written when moving into a stage. */
export const STAGE_WRITE_STATUS = {
  [STAGE.PREPARING]: 'Preparing',
  [STAGE.READY]: 'Ready',
  [STAGE.OUT_FOR_DELIVERY]: 'Out for Delivery',
  [STAGE.COMPLETED]: 'Delivered',
  [STAGE.CANCELLED]: 'Cancelled',
};

/**
 * Evaluates whether an order has valid payment eligibility to enter
 * acceptance, kitchen, or delivery stages.
 *
 * - COD is never confused with Wallet.
 * - Wallet-only requires verified wallet debit evidence.
 * - Mixed Wallet + Razorpay requires both wallet debit and online capture evidence.
 * - Online/Razorpay requires authoritative captured payment evidence.
 * - Zero-payable promotional (coupon) and authorized complimentary orders are explicitly handled.
 */
export function evaluateOrderPaymentEligibility(order) {
  if (typeof order !== 'object' || order === null) {
    return { eligible: true, mode: 'unknown' };
  }

  const rawMethod = String(order.paymentMethod || '').toLowerCase().trim();
  const payStatus = String(order.paymentStatus || '').toLowerCase().trim();
  const isSettledStatus = ['completed', 'paid', 'captured', 'verified'].includes(payStatus);

  const breakdown = (order.paymentBreakdown && typeof order.paymentBreakdown === 'object')
    ? order.paymentBreakdown
    : null;

  const hasWalletEvidence =
    order.walletDebited === true ||
    Boolean(order.walletDebitTxId) ||
    Boolean(breakdown?.walletTxnId) ||
    (Number(breakdown?.walletUsed || 0) > 0 && isSettledStatus);

  const hasOnlineEvidence =
    order.paymentVerified === true ||
    Boolean(order.razorpayPaymentId) ||
    (Boolean(order.paymentId) && isSettledStatus) ||
    (Boolean(breakdown?.gatewayRef) && breakdown.gatewayRef !== 'Wallet Debit' && isSettledStatus) ||
    isSettledStatus;

  // 1. Authorized complimentary / admin counter orders
  if (
    order.isComplimentary === true ||
    String(order.placedBy || '').toLowerCase().trim() === 'admin' ||
    rawMethod === 'complimentary'
  ) {
    return { eligible: true, mode: 'complimentary' };
  }

  // 2. Cash on Delivery (explicitly excludes Wallet)
  if (rawMethod === 'cod' || rawMethod === 'cash on delivery' || rawMethod === 'cash') {
    return { eligible: true, mode: 'cod' };
  }

  // 3. Zero-payable promotional orders (100% coupon-covered)
  const payable = order.payableAmount !== undefined ? Number(order.payableAmount) : Number(order.totalAmount);
  const hasCouponOrDiscount = Number(order.discountAmount || 0) > 0 || Boolean(String(order.couponCode || '').trim());
  if (Number.isFinite(payable) && payable === 0 && (hasCouponOrDiscount || rawMethod === 'free')) {
    return { eligible: true, mode: 'zero_payable_promo' };
  }

  // 4. Mixed Wallet + Online (Razorpay)
  const walletUsed = Number(order.walletAmountUsed || breakdown?.walletUsed || 0);
  const onlinePart = Number(breakdown?.onlinePaid || 0);
  if (rawMethod === 'mixed' || (walletUsed > 0 && (onlinePart > 0 || (Number.isFinite(payable) && payable > 0 && rawMethod !== 'wallet')))) {
    if (!hasWalletEvidence || !hasOnlineEvidence) {
      return {
        eligible: false,
        mode: 'mixed',
        reason: `Mixed payment is unverified (${order.paymentStatus || 'Pending'}). Both wallet debit and online payment must be confirmed.`,
      };
    }
    return { eligible: true, mode: 'mixed' };
  }

  // 5. Wallet-only
  if (rawMethod === 'wallet') {
    if (!hasWalletEvidence) {
      return {
        eligible: false,
        mode: 'wallet',
        reason: `Wallet payment is unverified (${order.paymentStatus || 'Pending'}). Orders cannot be accepted until wallet debit is confirmed.`,
      };
    }
    return { eligible: true, mode: 'wallet' };
  }

  // 6. Razorpay / Online
  if (rawMethod && !hasOnlineEvidence) {
    return {
      eligible: false,
      mode: 'online',
      reason: `Payment is unverified (${order.paymentStatus || 'Pending'}). Non-COD orders cannot be accepted or prepared until payment is confirmed.`,
    };
  }

  return { eligible: true, mode: rawMethod || 'legacy' };
}

/**
 * Normalizes either a STAGE.* id or a canonical display status string
 * (e.g. "Accepted", "Preparing", "Ready", "Out for Delivery", "Delivered", "Cancelled", "Rejected").
 */
function resolveTargetTransition(toStageOrStatus) {
  if (!toStageOrStatus) return null;
  const raw = String(toStageOrStatus).trim();
  if (STAGE_WRITE_STATUS[raw]) {
    return { stage: raw, status: STAGE_WRITE_STATUS[raw], isAcceptOnly: false };
  }
  const norm = normaliseStatus(raw);
  if (norm === 'accepted' || norm === 'accept') {
    return { stage: STAGE.ORDERS, status: 'Accepted', isAcceptOnly: true };
  }
  if (norm === 'rejected' || norm === 'reject') {
    return { stage: STAGE.CANCELLED, status: 'Cancelled', isAcceptOnly: false };
  }
  const mappedStage = STATUS_TO_STAGE.get(norm);
  if (mappedStage && STAGE_WRITE_STATUS[mappedStage]) {
    return { stage: mappedStage, status: STAGE_WRITE_STATUS[mappedStage], isAcceptOnly: false };
  }
  return null;
}

/**
 * @returns {{allowed: boolean, status?: string, stage?: string, reason?: string}}
 */
export function planTransition(order, toStageOrStatus) {
  const from = stageOf(order);
  const target = resolveTargetTransition(toStageOrStatus);
  if (!target) return { allowed: false, reason: `Unknown stage "${toStageOrStatus}"` };

  const { stage: toStage, status, isAcceptOnly } = target;

  if (from === STAGE.CANCELLED) {
    return { allowed: false, reason: 'This order was cancelled and cannot be moved on.' };
  }
  // Cancelling is allowed from anywhere except a completed delivery: the food
  // is with the customer and cancelling it afterwards is a refund, not a
  // status change.
  if (toStage === STAGE.CANCELLED) {
    return from === STAGE.COMPLETED
      ? { allowed: false, reason: 'This order was delivered. Raise a refund rather than cancelling.' }
      : { allowed: true, stage: toStage, status };
  }

  // MANDATORY KITCHEN PAYMENT-STATE GUARD
  const paymentCheck = evaluateOrderPaymentEligibility(order);
  if (!paymentCheck.eligible) {
    return {
      allowed: false,
      reason: paymentCheck.reason,
    };
  }

  // Accepting an order moves Pending / Payment Pending / Placed / New -> Accepted
  // within STAGE.ORDERS without jumping straight to Preparing.
  if (isAcceptOnly) {
    if (from !== STAGE.ORDERS) {
      return {
        allowed: false,
        reason: `This order is already at "${from}" and cannot be accepted again.`,
      };
    }
    const rawNorm = normaliseStatus(typeof order === 'string' ? order : order?.status);
    if (rawNorm === 'accepted') {
      return {
        allowed: false,
        reason: 'This order has already been accepted.',
      };
    }
    return { allowed: true, stage: STAGE.ORDERS, status: 'Accepted' };
  }

  const fromIdx = STAGE_ORDER.indexOf(from);
  const toIdx = STAGE_ORDER.indexOf(toStage);
  if (fromIdx === -1 || toIdx === -1) return { allowed: false, reason: 'Not a forward move.' };
  if (toIdx <= fromIdx) {
    return {
      allowed: false,
      reason: `This order is already at "${from}" and cannot go back to "${toStage}".`,
    };
  }
  return { allowed: true, stage: toStage, status };
}
