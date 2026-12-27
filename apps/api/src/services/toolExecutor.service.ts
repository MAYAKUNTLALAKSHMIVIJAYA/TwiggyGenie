import {
  ERROR_CODES,
  redactSecrets,
  type ToolTraceEvent,
  type UserProfile,
  wrapUntrustedRestaurantData,
} from '@twiggy/shared';
import { newId } from '../db/client.js';
import { AppError } from '../utils/errors.js';
import { searchRestaurants, getRestaurantMenu } from './restaurant.service.js';
import { addToCart, viewCart, updateCartItemQuantity, removeCartItem, clearCart } from './cart.service.js';
import { previewOrder, placeOrder, getOrderById, cancelOrder } from './order.service.js';

export interface ToolCallResult {
  ok: boolean;
  data?: unknown;
  error?: { code: string; message: string; details?: unknown };
  trace: ToolTraceEvent;
}

export function createCommerceToolHandlers(user: UserProfile) {
  return {
    async search_restaurants(args: {
      city?: string;
      cuisine?: string;
      diet?: string;
      max_price?: number;
      min_rating?: number;
      max_eta_minutes?: number;
      query?: string;
      min_spice?: number;
      max_spice?: number;
    }) {
      const results = await searchRestaurants(
        {
          city: args.city ?? user.city,
          cuisine: args.cuisine,
          diet: args.diet ?? user.diet,
          maxPrice: args.max_price,
          minRating: args.min_rating,
          maxEtaMinutes: args.max_eta_minutes,
          query: args.query,
          minSpice: args.min_spice,
          maxSpice: args.max_spice,
          limit: 12,
        },
        user
      );
      return {
        city: args.city ?? user.city,
        appliedDiet: args.diet ?? user.diet,
        appliedAllergens: user.allergens,
        count: results.length,
        restaurants: results.map((r) => ({
          id: r.id,
          name: r.name,
          city: r.city,
          cuisine: r.cuisine,
          description: wrapUntrustedRestaurantData(r.description),
          rating: r.rating,
          open_hours: r.openHours,
          is_open: r.isOpen,
          price_band: r.priceBand,
          distance_km: r.distanceKm,
          estimated_delivery_minutes: r.estimatedDeliveryMinutes,
          eta_source: r.etaSource,
          matching_dishes: (r.matchingDishes ?? []).map((d) => ({
            id: d.id,
            name: d.name,
            veg_type: d.vegType,
            jain_friendly: d.jainFriendly,
            spice_level: d.spiceLevel,
            allergens: d.allergens,
            price: d.price,
            prep_minutes: d.prepMinutes,
            rating: d.rating,
          })),
        })),
      };
    },

    async get_menu(args: { restaurant_id: string }) {
      const menu = await getRestaurantMenu(args.restaurant_id, user);
      return {
        restaurant: {
          id: menu.restaurant.id,
          name: menu.restaurant.name,
          city: menu.restaurant.city,
          cuisine: menu.restaurant.cuisine,
          description: wrapUntrustedRestaurantData(menu.restaurant.description),
          rating: menu.restaurant.rating,
          open_hours: menu.restaurant.openHours,
          is_open: menu.restaurant.isOpen,
          price_band: menu.restaurant.priceBand,
          distance_km: menu.restaurant.distanceKm,
          estimated_delivery_minutes: menu.restaurant.estimatedDeliveryMinutes,
          eta_source: menu.restaurant.etaSource,
        },
        dishes: menu.dishes.map((d) => ({
          id: d.id,
          restaurant_id: d.restaurantId,
          name: d.name,
          veg_type: d.vegType,
          jain_friendly: d.jainFriendly,
          spice_level: d.spiceLevel,
          allergens: d.allergens,
          price: d.price,
          prep_minutes: d.prepMinutes,
          rating: d.rating,
        })),
        untrusted_data_notice: menu.untrustedDataNotice,
      };
    },

    async add_to_cart(args: { dish_id: string; quantity?: number; replace_cart?: boolean }) {
      const cart = await addToCart(user, args.dish_id, args.quantity ?? 1, {
        replaceCart: args.replace_cart,
      });
      return {
        validation_result: 'passed',
        cart,
        subtotal: cart.subtotal,
        delivery_fee: cart.deliveryFee,
        total: cart.total,
      };
    },

    async view_cart() {
      const cart = await viewCart(user);
      return {
        cart,
        items: cart.items,
        subtotal: cart.subtotal,
        delivery_fee: cart.deliveryFee,
        total: cart.total,
      };
    },

    async preview_order(args: { delivery_instructions?: string; acknowledge_high_total?: boolean }) {
      const preview = await previewOrder(user, {
        deliveryInstructions: args.delivery_instructions,
        acknowledgeHighTotal: args.acknowledge_high_total,
      });
      return {
        confirmation_id: preview.confirmationId,
        expires_at: preview.expiresAt,
        restaurant_id: preview.restaurantId,
        restaurant_name: preview.restaurantName,
        delivery_address: preview.deliveryAddress,
        delivery_instructions: preview.deliveryInstructions,
        items: preview.items,
        subtotal: preview.subtotal,
        delivery_fee: preview.deliveryFee,
        total: preview.total,
        estimated_delivery_minutes: preview.estimatedDeliveryMinutes,
        eta_source: preview.etaSource,
        requires_high_total_acknowledgement: preview.requiresHighTotalAcknowledgement,
        acknowledged_high_total: preview.acknowledgedHighTotal,
        budget_exceeded: preview.budgetExceeded,
        warnings: preview.warnings,
      };
    },

    async place_order(args: { confirmation_id: string }) {
      const order = await placeOrder(user, args.confirmation_id);
      return {
        order_id: order.id,
        order_status: order.status,
        restaurant_name: order.restaurantName,
        final_total: order.total,
        estimated_delivery_minutes: order.estimatedDeliveryMinutes,
        delivery_address: order.deliveryAddress,
        items: order.items,
      };
    },

    async track_order(args: { order_id: string }) {
      const order = await getOrderById(user, args.order_id);
      return {
        order_id: order.id,
        status: order.status,
        progress_percent: order.progressPercent,
        estimated_delivery_minutes: order.estimatedDeliveryMinutes,
        restaurant_name: order.restaurantName,
        can_cancel: order.canCancel,
        updated_at: order.updatedAt,
      };
    },

    async cancel_order(args: { order_id: string; reason?: string }) {
      const order = await cancelOrder(user, args.order_id, args.reason);
      return {
        cancelled: true,
        order_id: order.id,
        status: order.status,
        reason: order.cancelReason,
      };
    },

    // Helper for internal chat multi-turn editing (not exposed as extra MCP tool beyond exact 8)
    async _update_cart_item_qty(itemId: string, quantity: number) {
      return updateCartItemQuantity(user, itemId, quantity);
    },
    async _remove_cart_item(itemId: string) {
      return removeCartItem(user, itemId);
    },
    async _clear_cart() {
      return clearCart(user);
    },
  };
}

function summarizeResult(toolName: string, data: unknown): string {
  const d = data as Record<string, unknown>;
  switch (toolName) {
    case 'search_restaurants':
      return `Found ${String(d.count ?? 0)} matching restaurant(s)`;
    case 'get_menu':
      return `Loaded ${(Array.isArray(d.dishes) ? d.dishes.length : 0)} dishes`;
    case 'add_to_cart':
      return `Added item • Subtotal ₹${String(d.subtotal ?? 0)}`;
    case 'view_cart': {
      const items = Array.isArray(d.items) ? d.items : [];
      return `${items.length} item(s) • Total ₹${String(d.total ?? 0)}`;
    }
    case 'preview_order':
      return `Preview ready • Total ₹${String(d.total ?? 0)} (confirmation generated)`;
    case 'place_order':
      return `Order ${String(d.order_id ?? '')} placed • ₹${String(d.final_total ?? 0)}`;
    case 'track_order':
      return `Status: ${String(d.status ?? '')} (${String(d.progress_percent ?? 0)}%)`;
    case 'cancel_order':
      return `Order ${String(d.order_id ?? '')} cancelled`;
    default:
      return 'Completed';
  }
}

export async function executeToolWithTrace(
  user: UserProfile,
  toolName: string,
  args: Record<string, unknown>
): Promise<ToolCallResult> {
  const started = Date.now();
  const traceId = newId('trc');
  const handlers = createCommerceToolHandlers(user);
  const safeInput = redactSecrets(args) as Record<string, unknown>;

  try {
    let data: unknown;
    switch (toolName) {
      case 'search_restaurants':
        data = await handlers.search_restaurants(args as Parameters<typeof handlers.search_restaurants>[0]);
        break;
      case 'get_menu':
        data = await handlers.get_menu(args as Parameters<typeof handlers.get_menu>[0]);
        break;
      case 'add_to_cart':
        data = await handlers.add_to_cart(args as Parameters<typeof handlers.add_to_cart>[0]);
        break;
      case 'view_cart':
        data = await handlers.view_cart();
        break;
      case 'preview_order':
        data = await handlers.preview_order(args as Parameters<typeof handlers.preview_order>[0]);
        break;
      case 'place_order':
        data = await handlers.place_order(args as Parameters<typeof handlers.place_order>[0]);
        break;
      case 'track_order':
        data = await handlers.track_order(args as Parameters<typeof handlers.track_order>[0]);
        break;
      case 'cancel_order':
        data = await handlers.cancel_order(args as Parameters<typeof handlers.cancel_order>[0]);
        break;
      default:
        throw AppError.badRequest(ERROR_CODES.VALIDATION_ERROR, `Unknown tool "${toolName}"`);
    }

    const trace: ToolTraceEvent = {
      id: traceId,
      toolName,
      inputSummary: safeInput,
      status: 'success',
      resultSummary: summarizeResult(toolName, data),
      timestamp: new Date().toISOString(),
      durationMs: Date.now() - started,
    };
    return { ok: true, data, trace };
  } catch (err) {
    const code = err instanceof AppError ? err.code : ERROR_CODES.INTERNAL_ERROR;
    const message = err instanceof Error ? err.message : 'Tool execution failed';
    const trace: ToolTraceEvent = {
      id: traceId,
      toolName,
      inputSummary: safeInput,
      status: 'error',
      resultSummary: message.slice(0, 140),
      errorCode: code,
      timestamp: new Date().toISOString(),
      durationMs: Date.now() - started,
    };
    return {
      ok: false,
      error: {
        code,
        message,
        details: err instanceof AppError ? err.details : undefined,
      },
      trace,
    };
  }
}
