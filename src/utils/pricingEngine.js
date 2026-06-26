/**
 * Calculates the checkout summary including subtotals, item-level bulk discounts,
 * tiered cart value discounts, category diversity discounts, and free gift qualifications.
 * 
 * @param {Array} items - List of cart items: { productId, name, category, price, quantity }
 * @returns {Object} Pricing breakdown summary
 */
function calculatePricing(items = []) {
  if (!items || items.length === 0) {
    return {
      subtotal: 0,
      itemDiscounts: [],
      appliedCampaigns: [],
      totalDiscounts: 0,
      freeGiftAdded: false,
      giftItem: null,
      finalTotal: 0
    };
  }

  let subtotalBeforeDiscounts = 0;
  let subtotalAfterItemDiscounts = 0;
  const itemDiscounts = [];
  const appliedCampaigns = [];

  // 1. Process Item-Level Bulk Discounts (Quantity >= 5)
  const processedItems = items.map(item => {
    const itemSubtotalOriginal = item.price * item.quantity;
    subtotalBeforeDiscounts += itemSubtotalOriginal;

    let finalPrice = item.price;
    let isBulkDiscounted = false;
    let discountAmount = 0;

    if (item.quantity >= 5) {
      isBulkDiscounted = true;
      // 10% bulk discount on unit price
      finalPrice = Math.round(item.price * 0.9 * 100) / 100;
      discountAmount = Math.round((item.price - finalPrice) * item.quantity * 100) / 100;
    }

    const itemSubtotalFinal = finalPrice * item.quantity;
    subtotalAfterItemDiscounts += itemSubtotalFinal;

    if (isBulkDiscounted && discountAmount > 0) {
      itemDiscounts.push({
        productId: item.productId,
        name: item.name,
        originalPrice: item.price,
        discountedPrice: finalPrice,
        quantity: item.quantity,
        savings: discountAmount
      });
    }

    return {
      ...item,
      discountedPrice: finalPrice,
      itemSubtotal: itemSubtotalFinal
    };
  });

  let runningTotal = subtotalAfterItemDiscounts;
  let totalCampaignDiscounts = 0;

  // 2. Cart Value Tiers (Subtotal-based)
  // Gold: Subtotal >= $500 -> 20% discount
  // Silver: Subtotal >= $200 -> 15% discount
  // Bronze: Subtotal >= $100 -> 10% discount
  let tierName = null;
  let tierPercentage = 0;

  if (subtotalAfterItemDiscounts >= 500) {
    tierName = 'Gold Value Tier (20% Off)';
    tierPercentage = 0.20;
  } else if (subtotalAfterItemDiscounts >= 200) {
    tierName = 'Silver Value Tier (15% Off)';
    tierPercentage = 0.15;
  } else if (subtotalAfterItemDiscounts >= 100) {
    tierName = 'Bronze Value Tier (10% Off)';
    tierPercentage = 0.10;
  }

  if (tierName && tierPercentage > 0) {
    const valueTierSavings = Math.round(subtotalAfterItemDiscounts * tierPercentage * 100) / 100;
    appliedCampaigns.push({
      campaignName: tierName,
      type: 'percentage',
      value: tierPercentage * 100,
      savings: valueTierSavings
    });
    runningTotal -= valueTierSavings;
    totalCampaignDiscounts += valueTierSavings;
  }

  // 3. Category Diversity Discount
  // If the cart contains items from 3 or more unique categories -> flat $15 discount
  const uniqueCategories = [...new Set(items.map(item => item.category.trim().toLowerCase()))];
  if (uniqueCategories.length >= 3) {
    const diversitySavings = Math.round(Math.min(runningTotal, 15.00) * 100) / 100; // Cannot discount below $0
    if (diversitySavings > 0) {
      appliedCampaigns.push({
        campaignName: 'Multi-Category Diversity Reward ($15 Off)',
        type: 'flat',
        value: 15.00,
        savings: diversitySavings
      });
      runningTotal -= diversitySavings;
      totalCampaignDiscounts += diversitySavings;
    }
  }

  // 4. Free Gift Reward
  // If subtotal is >= $150 -> Add a Free Mystery Gift
  let freeGiftAdded = false;
  let giftItem = null;
  if (subtotalAfterItemDiscounts >= 150) {
    freeGiftAdded = true;
    giftItem = {
      productId: 'gift_mystery_box',
      name: 'Mystery Gift Box (Promotional)',
      category: 'Promotional',
      price: 0,
      quantity: 1,
      isGift: true
    };
  }

  // Calculate overall metrics
  const totalItemSavings = itemDiscounts.reduce((sum, item) => sum + item.savings, 0);
  const totalDiscounts = Math.round((totalItemSavings + totalCampaignDiscounts) * 100) / 100;
  const finalTotal = Math.round(Math.max(0, subtotalBeforeDiscounts - totalDiscounts) * 100) / 100;

  return {
    originalSubtotal: Math.round(subtotalBeforeDiscounts * 100) / 100,
    subtotalAfterItemDiscounts: Math.round(subtotalAfterItemDiscounts * 100) / 100,
    itemDiscounts,
    appliedCampaigns,
    totalDiscounts,
    freeGiftAdded,
    giftItem,
    finalTotal,
    processedItems: processedItems.map(item => ({
      productId: item.productId,
      name: item.name,
      category: item.category,
      price: item.price,
      discountedPrice: item.discountedPrice,
      quantity: item.quantity,
      itemSubtotal: item.itemSubtotal
    }))
  };
}

module.exports = {
  calculatePricing
};
