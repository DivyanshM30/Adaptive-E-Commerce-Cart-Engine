/**
 * Trackzio Cart Engine - Developer Dashboard Client
 */

// State
let currentTenant = 'dev_user_1';
const API_BASE = '/api/cart';

// DOM Elements
const inputTenant = document.getElementById('tenantId');
const btnSwitchUser = document.getElementById('btnSwitchUser');
const presetBadges = document.querySelectorAll('.preset-badge');
const ingestionForm = document.getElementById('ingestion-form');
const btnPresetProducts = document.querySelectorAll('.btn-preset');
const cartItemsContainer = document.querySelector('.cart-items-container');
const btnClearCart = document.getElementById('btnClearCart');
const logsOutput = document.getElementById('logsOutput');
const btnClearLogs = document.getElementById('btnClearLogs');

// Logging Utility
function log(msg, type = 'info') {
  const line = document.createElement('div');
  line.className = `log-line log-${type}`;
  const timestamp = new Date().toLocaleTimeString();
  line.textContent = `[${timestamp}] ${msg}`;
  logsOutput.appendChild(line);
  logsOutput.scrollTop = logsOutput.scrollHeight;
}

// Initial setup
document.addEventListener('DOMContentLoaded', () => {
  log('Application loaded. Tenant set to: ' + currentTenant, 'success');
  inputTenant.value = currentTenant;
  refreshDashboard();
});

// Switch Tenant
btnSwitchUser.addEventListener('click', () => {
  const newTenant = inputTenant.value.trim();
  if (!newTenant) {
    log('Tenant ID cannot be empty.', 'error');
    return;
  }
  currentTenant = newTenant;
  log(`Switched active tenant to: ${currentTenant}`, 'info');
  updatePresetBadges(currentTenant);
  refreshDashboard();
});

presetBadges.forEach(badge => {
  badge.addEventListener('click', (e) => {
    const user = e.target.getAttribute('data-user');
    inputTenant.value = user;
    currentTenant = user;
    log(`Switched active tenant to preset: ${currentTenant}`, 'info');
    updatePresetBadges(user);
    refreshDashboard();
  });
});

function updatePresetBadges(activeUser) {
  presetBadges.forEach(badge => {
    if (badge.getAttribute('data-user') === activeUser) {
      badge.classList.add('active');
    } else {
      badge.classList.remove('active');
    }
  });
}

// Populate preset products
btnPresetProducts.forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('productId').value = btn.dataset.id;
    document.getElementById('productName').value = btn.dataset.name;
    document.getElementById('productCategory').value = btn.dataset.cat;
    document.getElementById('productPrice').value = btn.dataset.price;
    document.getElementById('productQuantity').value = 1;
    log(`Filled ingestion form with preset: ${btn.dataset.name}`);
  });
});

// Clear Logs
btnClearLogs.addEventListener('click', () => {
  logsOutput.innerHTML = '<div class="log-line log-info">Console cleared.</div>';
});

// Ingestion Form Submit
ingestionForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const payload = {
    productId: document.getElementById('productId').value,
    name: document.getElementById('productName').value,
    category: document.getElementById('productCategory').value,
    price: parseFloat(document.getElementById('productPrice').value),
    quantity: parseInt(document.getElementById('productQuantity').value, 10)
  };

  log(`Sending POST /api/cart/items...`, 'info');
  
  try {
    const res = await fetch(`${API_BASE}/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': currentTenant
      },
      body: JSON.stringify(payload)
    });
    
    const data = await res.json();
    
    if (data.success) {
      log(`Item added successfully. Cart TTL extended.`, 'success');
      refreshDashboard();
      ingestionForm.reset();
    } else {
      log(`API Error: ${data.message || JSON.stringify(data.details)}`, 'error');
    }
  } catch (error) {
    log(`Network Error: ${error.message}`, 'error');
  }
});

// Clear Cart
btnClearCart.addEventListener('click', async () => {
  log(`Sending DELETE /api/cart...`, 'warn');
  try {
    const res = await fetch(API_BASE, {
      method: 'DELETE',
      headers: {
        'x-user-id': currentTenant
      }
    });
    const data = await res.json();
    if (data.success) {
      log('Cart cleared successfully.', 'success');
      refreshDashboard();
    }
  } catch (error) {
    log(`Network Error: ${error.message}`, 'error');
  }
});

// Refresh all dashboard state (Cart DB State & Checkout Summary)
async function refreshDashboard() {
  await fetchCartState();
  await fetchCheckoutSummary();
}

// Fetch and render Cart State
async function fetchCartState() {
  try {
    const res = await fetch(API_BASE, {
      headers: {
        'x-user-id': currentTenant
      }
    });
    const data = await res.json();
    
    if (data.success) {
      renderCartItems(data.data.items || []);
      updateDiagnostics(data.data);
    }
  } catch (error) {
    log(`Failed to fetch cart state: ${error.message}`, 'error');
  }
}

// Fetch and render Checkout Summary
async function fetchCheckoutSummary() {
  try {
    const res = await fetch(`${API_BASE}/checkout`, {
      headers: {
        'x-user-id': currentTenant
      }
    });
    const data = await res.json();
    
    if (data.success) {
      renderCheckoutReceipt(data.data);
    }
  } catch (error) {
    log(`Failed to fetch checkout summary: ${error.message}`, 'error');
  }
}

// Render cart items to DOM
function renderCartItems(items) {
  cartItemsContainer.innerHTML = '';
  
  if (items.length === 0) {
    cartItemsContainer.innerHTML = `
      <div class="empty-state">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/></svg>
        <p>Cart is currently empty in MongoDB.</p>
      </div>
    `;
    return;
  }
  
  items.forEach(item => {
    const el = document.createElement('div');
    el.className = 'cart-item-row';
    el.innerHTML = `
      <div class="item-info">
        <div class="item-title">${item.name} <span class="item-price-unit">($${item.price.toFixed(2)})</span></div>
        <div class="item-meta">
          <span class="item-category-badge">${item.category}</span>
          <span>ID: ${item.productId}</span>
        </div>
      </div>
      <div class="item-actions">
        <div class="qty-control">
          <button class="qty-btn" onclick="updateItemQuantity('${item.productId}', ${item.quantity - 1})">-</button>
          <span class="qty-value">${item.quantity}</span>
          <button class="qty-btn" onclick="updateItemQuantity('${item.productId}', ${item.quantity + 1})">+</button>
        </div>
        <button class="btn-remove-item" onclick="removeItem('${item.productId}')" title="Remove item">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
        </button>
      </div>
    `;
    cartItemsContainer.appendChild(el);
  });
}

// Global functions for inline onclick handlers
window.updateItemQuantity = async (productId, newQuantity) => {
  log(`Sending PUT /api/cart/items/${productId} (qty: ${newQuantity})...`, 'info');
  try {
    const res = await fetch(`${API_BASE}/items/${productId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': currentTenant
      },
      body: JSON.stringify({ quantity: newQuantity })
    });
    const data = await res.json();
    if (data.success) refreshDashboard();
  } catch (error) {
    log(`Update Error: ${error.message}`, 'error');
  }
};

window.removeItem = async (productId) => {
  log(`Sending DELETE /api/cart/items/${productId}...`, 'warn');
  try {
    const res = await fetch(`${API_BASE}/items/${productId}`, {
      method: 'DELETE',
      headers: {
        'x-user-id': currentTenant
      }
    });
    const data = await res.json();
    if (data.success) {
      log(`Removed item ${productId}`, 'success');
      refreshDashboard();
    }
  } catch (error) {
    log(`Remove Error: ${error.message}`, 'error');
  }
};

// Update Feature X Diagnostics
function updateDiagnostics(cartData) {
  document.getElementById('diagSession').textContent = currentTenant;
  const ttlEl = document.getElementById('diagTTL');
  
  if (cartData.expiration && cartData.expiration.secondsRemaining !== null) {
    const h = Math.floor(cartData.expiration.secondsRemaining / 3600);
    const m = Math.floor((cartData.expiration.secondsRemaining % 3600) / 60);
    ttlEl.textContent = `${h}h ${m}m remaining until MongoDB purge`;
    ttlEl.className = 'diag-value font-mono text-yellow';
  } else {
    ttlEl.textContent = 'No active cart document';
    ttlEl.className = 'diag-value font-mono text-muted';
  }
}

// Render Checkout Summary logic
function renderCheckoutReceipt(summaryData) {
  const checkout = summaryData.checkout;
  
  document.getElementById('summaryUserId').textContent = `USER: ${summaryData.userId}`;
  
  // Format currency helper
  const fmt = (val) => '$' + Number(val).toFixed(2);
  
  document.getElementById('subtotalBefore').textContent = fmt(checkout.originalSubtotal);
  
  // Render Item Bulk Savings
  const bulkContainer = document.getElementById('bulkSavingsContainer');
  bulkContainer.innerHTML = '';
  if (checkout.itemDiscounts && checkout.itemDiscounts.length > 0) {
    checkout.itemDiscounts.forEach(discount => {
      bulkContainer.innerHTML += `
        <div class="receipt-savings-line">
          <span>Bulk Reward (${discount.name})</span>
          <span>-${fmt(discount.savings)}</span>
        </div>
      `;
    });
  }
  
  document.getElementById('subtotalAfterBulk').textContent = fmt(checkout.subtotalAfterItemDiscounts);
  
  // Render Campaign Savings
  const campContainer = document.getElementById('campaignSavingsContainer');
  campContainer.innerHTML = '';
  if (checkout.appliedCampaigns && checkout.appliedCampaigns.length > 0) {
    checkout.appliedCampaigns.forEach(campaign => {
      campContainer.innerHTML += `
        <div class="receipt-savings-line">
          <span>${campaign.campaignName}</span>
          <span>-${fmt(campaign.savings)}</span>
        </div>
      `;
    });
  } else {
    campContainer.innerHTML = `
      <div class="receipt-savings-line" style="color: var(--color-text-muted);">
        <span>No active order campaigns</span>
        <span>-</span>
      </div>
    `;
  }
  
  document.getElementById('totalSavings').textContent = `-${fmt(checkout.totalDiscounts)}`;
  document.getElementById('finalTotal').textContent = fmt(checkout.finalTotal);
  
  // Handle Gift Banner
  const giftBanner = document.getElementById('giftRewardBanner');
  if (checkout.freeGiftAdded && checkout.giftItem) {
    giftBanner.classList.remove('hidden');
    document.getElementById('giftItemName').textContent = `${checkout.giftItem.name} ($0.00)`;
  } else {
    giftBanner.classList.add('hidden');
  }
}
