import {
  mcpAddToCartInputSchema,
  mcpCancelOrderInputSchema,
  mcpGetMenuInputSchema,
  mcpPlaceOrderInputSchema,
  mcpPreviewOrderInputSchema,
  mcpSearchRestaurantsInputSchema,
  mcpTrackOrderInputSchema,
  mcpViewCartInputSchema,
} from '@twiggy/shared';

export const MCP_TOOL_SCHEMAS = {
  search_restaurants: mcpSearchRestaurantsInputSchema.shape,
  get_menu: mcpGetMenuInputSchema.shape,
  add_to_cart: mcpAddToCartInputSchema.shape,
  view_cart: mcpViewCartInputSchema.shape,
  preview_order: mcpPreviewOrderInputSchema.shape,
  place_order: mcpPlaceOrderInputSchema.shape,
  track_order: mcpTrackOrderInputSchema.shape,
  cancel_order: mcpCancelOrderInputSchema.shape,
};
