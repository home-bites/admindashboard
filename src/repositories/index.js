import { BaseRepository } from "./baseRepository";

export class UserRepository extends BaseRepository {
  constructor() {
    super("users");
  }
}

export class AddressRepository extends BaseRepository {
  constructor() {
    super("addresses");
  }
}

export class CategoryRepository extends BaseRepository {
  constructor() {
    super("categories");
  }
}

export class MenuItemRepository extends BaseRepository {
  constructor() {
    super("menuItems");
  }
}

export class BannerRepository extends BaseRepository {
  constructor() {
    super("banners");
  }
}

export class DealRepository extends BaseRepository {
  constructor() {
    super("deals");
  }
}

export class CouponRepository extends BaseRepository {
  constructor() {
    super("coupons");
  }
}

export class OrderRepository extends BaseRepository {
  constructor() {
    super("orders");
  }
}

export class OrderTrackingRepository extends BaseRepository {
  constructor() {
    super("orderTracking");
  }
}

export class DeliveryPartnerRepository extends BaseRepository {
  constructor() {
    super("deliveryPartners");
  }
}

export class WalletTransactionRepository extends BaseRepository {
  constructor() {
    super("walletTransactions");
  }
}

export class SupportTicketRepository extends BaseRepository {
  constructor() {
    super("supportTickets");
  }
}

export class NotificationRepository extends BaseRepository {
  constructor() {
    super("notifications");
  }
}

export class ReviewRepository extends BaseRepository {
  constructor() {
    super("reviews");
  }
}

export class AppSettingsRepository extends BaseRepository {
  constructor() {
    super("appSettings");
  }
}

export class AuditLogRepository extends BaseRepository {
  constructor() {
    super("auditLogs");
  }

  /**
   * Record an action. Never throws.
   *
   * Callers write the audit entry inside the same `try` as the operation it
   * describes:
   *
   *     await repos.mealPlanRepository.delete(id);
   *     await repos.auditLogRepository.logAction(...);   // <- same try
   *
   * so a rejected log entry surfaced as "Error deleting meal plan: Missing or
   * insufficient permissions" even when the delete itself had already
   * succeeded. The operator sees a failure, retries, and the second attempt
   * fails differently — all because of a side-effect that has no bearing on
   * whether the business operation worked.
   *
   * Audit logging is observability. It must not be able to fail the thing it
   * is observing. Failures are reported to the console so a silently broken
   * audit trail is still noticeable, which matters because the trail is a
   * compliance artefact in its own right.
   */
  async logAction(userId, module, action, metadata) {
    try {
      return await this.create({
        userId,
        module,
        action,
        metadata,
        timestamp: new Date().toISOString()
      });
    } catch (e) {
      console.error(
        `[auditLog] could not record ${module}/${action} — the operation itself ` +
        "was NOT affected, but the audit trail now has a gap:",
        e
      );
      return null;
    }
  }
}

export class DietFoodRepository extends BaseRepository {
  constructor() {
    super("dietFoods");
  }
}

export class MealPlanRepository extends BaseRepository {
  constructor() {
    super("mealPlans");
  }
}

export class DietCategoryRepository extends BaseRepository {
  constructor() {
    super("dietCategories");
  }
}

export class DietOfferRepository extends BaseRepository {
  constructor() {
    super("dietOffers");
  }
}

export class DietBannerRepository extends BaseRepository {
  constructor() {
    super("dietBanners");
  }
}

export class SubscriptionRepository extends BaseRepository {
  constructor() {
    super("subscriptions");
  }

  async delete(id) {
    if (!id) throw new Error("Subscription ID is required");

    // In mock mode, update local in-memory store
    if (this.isMockMode()) {
      return await this.update(id, {
        status: "Cancelled",
        isDeleted: true,
        isArchived: true,
      });
    }

    // Authoritative Backend Cancellation Workflow:
    // Invoke Cloud Function to trigger full lifecycle side-effects (entitlement cleanup, kitchen queue, locks, profile)
    try {
      const { getFunctions, httpsCallable } = await import("firebase/functions");
      const { app } = await import("../firebase/firebaseConfig");
      const functionsInstance = getFunctions(app, "asia-south1");
      const adminArchive = httpsCallable(functionsInstance, "adminArchiveCustomerSubscription");
      await adminArchive({ subscriptionId: id, reason: "ADMIN_REPOSITORY_DELETE" });
      return id;
    } catch (e) {
      console.warn("[SubscriptionRepository] Cloud Function archive call failed, falling back to secure update:", e);
      return await this.update(id, {
        status: "Cancelled",
        isDeleted: true,
        isArchived: true,
      });
    }
  }
}

/**
 * The dish a customer chose for one subscription-day-slot.
 *
 * Document ids are deterministic — `{subscriptionId}_{YYYY-MM-DD}_{slot}` —
 * and firestore.rules enforces that shape, so a row can always be located
 * without a query when the subscription, date and slot are known.
 *
 * Read on demand rather than streamed. Over a month-long plan with a few
 * hundred subscribers this collection reaches tens of thousands of documents,
 * and a live listener across all of them to populate a table nobody has
 * opened would be both slow and expensive.
 */
export class SubscriptionMealSelectionRepository extends BaseRepository {
  constructor() {
    super("subscriptionMealSelections");
  }
}

/** The admin's published menu for a plan on a given date and slot. */
export class SubscriptionMealAvailabilityRepository extends BaseRepository {
  constructor() {
    super("subscriptionMealAvailability");
  }
}

export class PaymentRepository extends BaseRepository {
  constructor() {
    super("payments");
  }
}

export class FavoriteRepository extends BaseRepository {
  constructor() {
    super("favorites");
  }
}

export class CartRepository extends BaseRepository {
  constructor() {
    super("carts");
  }
}

export class SystemCounterRepository extends BaseRepository {
  constructor() {
    super("systemCounters");
  }
}

export class ThreatScoreRepository extends BaseRepository {
  constructor() {
    super("threatScores");
  }
}

/**
 * Uploaded media assets.
 *
 * The Media Library page held its contents in `useState`, seeded with four
 * hardcoded Unsplash URLs. Uploading pushed onto that array and reported
 * "added successfully"; deleting spliced it. Nothing was ever persisted, so a
 * refresh discarded every asset an admin had added and restored the four
 * stock photos. This collection makes the page real.
 */
export class MediaAssetRepository extends BaseRepository {
  constructor() {
    super("mediaAssets");
  }
}

export class SeasonalThemeRepository extends BaseRepository {
  constructor() {
    super("seasonalThemes");
  }
}

export class AppConfigurationRepository extends BaseRepository {
  constructor() {
    super("appConfiguration");
  }
}

// Instantiate and export singleton instances for easy usage
export const userRepository = new UserRepository();
export const addressRepository = new AddressRepository();
export const categoryRepository = new CategoryRepository();
export const menuItemRepository = new MenuItemRepository();
export const bannerRepository = new BannerRepository();
export const dealRepository = new DealRepository();
export const couponRepository = new CouponRepository();
export const orderRepository = new OrderRepository();
export const orderTrackingRepository = new OrderTrackingRepository();
export const deliveryPartnerRepository = new DeliveryPartnerRepository();
export const walletTransactionRepository = new WalletTransactionRepository();
export const supportTicketRepository = new SupportTicketRepository();
export const notificationRepository = new NotificationRepository();
export const reviewRepository = new ReviewRepository();
export const appSettingsRepository = new AppSettingsRepository();
export const auditLogRepository = new AuditLogRepository();
export const dietFoodRepository = new DietFoodRepository();
export const mealPlanRepository = new MealPlanRepository();
export const dietCategoryRepository = new DietCategoryRepository();
export const dietOfferRepository = new DietOfferRepository();
export const dietBannerRepository = new DietBannerRepository();
export const subscriptionRepository = new SubscriptionRepository();
export const subscriptionMealSelectionRepository = new SubscriptionMealSelectionRepository();
export const subscriptionMealAvailabilityRepository = new SubscriptionMealAvailabilityRepository();
export const paymentRepository = new PaymentRepository();
export const favoriteRepository = new FavoriteRepository();
export const cartRepository = new CartRepository();
export const systemCounterRepository = new SystemCounterRepository();
export const threatScoreRepository = new ThreatScoreRepository();
export const mediaAssetRepository = new MediaAssetRepository();
export const seasonalThemeRepository = new SeasonalThemeRepository();
export const appConfigurationRepository = new AppConfigurationRepository();
