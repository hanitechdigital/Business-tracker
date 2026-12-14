// js/modules/clothes.js
import { db } from '../firebase.js';
import { collection, addDoc, query, where, serverTimestamp, doc, updateDoc, setDoc, deleteDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";
import { state, esc, escJs, money, todayStr, thisMonthStr, thisYearStr, showToast } from '../core.js';

// ═══════════════════════════════════════════
// 🌐 LOCAL STATE (የዚህ ሞጁል ብቻ)
// ═══════════════════════════════════════════
let allBranches = [];
let allItems = [];
let allSales = [];
let allExpenses = [];
let allPayments = [];
let allCustomers = [];
let cart = [];

let editingItemId = null;
let editingCustomerName = null;
let currentCustomerName = null;

let itemPage = 1, ordersPage = 1, customersPage = 1, expensesPage = 1;
let itemPerPage = 10, ordersPerPage = 10, customersPerPage = 10, expensesPerPage = 10;

let openCategories = new Set();
let orderDateFilter = 'recent';
let expenseDateFilter = 'recent';
let reportType = 'daily';

let unsubBranches = null, unsubItems = null, unsubSales = null, unsubExpenses = null, unsubPayments = null, unsubCustomers = null;

const ITEM_MODAL_ID = 'clothesItemModal';
const PROFILE_MODAL_ID = 'customerProfileModal';
const EDIT_CUSTOMER_MODAL_ID = 'editCustomerModal';

function isAm() {
  return (state?.language || localStorage.getItem('hy_lang') || 'am') === 'am';
}

function t(amStr, enStr) {
  return isAm() ? amStr : enStr;
}

const CLOTHES_MODALS_HTML = `
<div class="modal-overlay" id="${ITEM_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3 id="itemModalTitle">➕ Add Item</h3>
      <button class="modal-close" onclick="window.closeItemModal()">×</button>
    </div>
    <div class="modal-body">
      <div id="itemBranchSection" style="display:none;">
        <label class="field-label" style="margin-top:0;" id="lblItemBranch">🏢 Branch *</label>
        <select id="itemBranch"></select>
      </div>
      <label class="field-label" style="margin-top:0;" id="lblItemCategory">📁 Category *</label>
      <input list="clothesCategoryList" id="itemCategory" placeholder="e.g. Shoes, Men's Clothes, Women's Clothes">
      <datalist id="clothesCategoryList">
        <option value="Shoes">
        <option value="Men's Clothes">
        <option value="Women's Clothes">
        <option value="Kids">
        <option value="Bags & Accessories">
      </datalist>
      <label class="field-label" id="lblItemName">👟 Item Name *</label>
      <input type="text" id="itemName" placeholder="e.g. Nike Air / ጂንስ ሱሪ / ጃኬት">
      <label class="field-label" id="lblItemSize">📏 Size</label>
      <input list="clothesSizeList" id="itemSize" placeholder="e.g. 40, 42, M, L, XL">
      <datalist id="clothesSizeList">
        <option value="S"><option value="M"><option value="L"><option value="XL"><option value="XXL">
        <option value="38"><option value="39"><option value="40"><option value="41"><option value="42"><option value="43">
      </datalist>
      <label class="field-label" id="lblItemColor">🎨 Color / Model</label>
      <input type="text" id="itemColor" placeholder="e.g. Black, White, Navy">
      <label class="field-label" id="lblItemPrice">💰 Selling Price (ETB) *</label>
      <input type="number" id="itemPrice" placeholder="0.00" step="any">
      <label class="field-label" id="lblItemStock">📦 Stock Quantity</label>
      <input type="number" id="itemStock" placeholder="0" step="any">
      <button class="btn btn-success" onclick="window.saveItem()" id="saveItemBtn">💾 Save</button>
    </div>
  </div>
</div>

<div class="modal-overlay" id="${PROFILE_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3 id="custProfileTitle">👤 Customer Profile</h3>
      <button class="modal-close" onclick="window.closeCustomerProfile()">×</button>
    </div>
    <div class="modal-body" id="customerProfileBody"></div>
  </div>
</div>

<div class="modal-overlay" id="${EDIT_CUSTOMER_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3 id="editCustModalTitle">✏️ Edit Customer</h3>
      <button class="modal-close" onclick="window.closeEditCustomerModal()">×</button>
    </div>
    <div class="modal-body">
      <label class="field-label" style="margin-top:0;" id="lblEditCustName">👤 Customer Name *</label>
      <input type="text" id="editCustName" placeholder="Customer name">
      <label class="field-label" id="lblEditCustPhone">📞 Phone</label>
      <input type="text" id="editCustPhone" placeholder="+251...">
      <button class="btn btn-success" onclick="window.saveEditedCustomer()" id="saveEditCustBtn">💾 Save Changes</button>
    </div>
  </div>
</div>
`;

export const ClothesModule = {
  name: 'Clothes & Shoes',
  icon: '👟',
  navItems: [
    { id: 'panelMobileHome', label: 'Home', icon: '🏠', default: true },
    { id: 'panel2', label: 'Sell', icon: '🛒' },
    { id: 'panelQuickSale', label: 'Quick Sale', icon: '⚡' },
    { id: 'panel3', label: 'Sales', icon: '📜' },
    { id: 'panelCustomers', label: 'Customers', icon: '👥' },
    { id: 'panelStock', label: 'Stock', icon: '📦' },
    { id: 'panel1', label: 'Items', icon: '👟' },
    { id: 'panel4', label: 'Expenses', icon: '💸' },
    { id: 'panel6', label: 'Reports', icon: '📊' },
    { id: 'panel8', label: 'More', icon: '⚙️' }
  ],
  panels: [
    { id: 'panelMobileHome', html: `
      <div class="mobile-summary-card">
        <div style="font-size: 13px; font-weight: 700; margin-bottom: 16px; opacity: 0.9;" id="mobSumTitle">📅 Today's Summary</div>
        <div class="mobile-summary-row">
          <div class="mobile-summary-item"><div class="lbl" id="mobLblSales">Sales</div><div class="val green" id="mobTodaySales">0.00</div></div>
          <div class="mobile-summary-item"><div class="lbl" id="mobLblExpenses">Expenses</div><div class="val red" id="mobTodayExpenses">0.00</div></div>
          <div class="mobile-summary-item"><div class="lbl" id="mobLblProfit">Profit</div><div class="val blue" id="mobTodayProfit">0.00</div></div>
        </div>
      </div>
      <h3 style="font-size: 16px; font-weight: 800; color: var(--text-main); margin-bottom: 16px;" id="mobQaTitle">⚡ Quick Actions</h3>
      <div class="qa-grid">
        <div class="qa-card" onclick="switchPage('panel2', null)"><div class="qa-icon" style="background:rgba(245,158,11,0.1); color:var(--warning);">🛒</div><div class="qa-title" id="qaNewSale">New Sale</div></div>
        <div class="qa-card" onclick="switchPage('panelQuickSale', null)"><div class="qa-icon" style="background:rgba(234,179,8,0.14); color:#ca8a04;">⚡</div><div class="qa-title" id="qaQuickSale">Quick Sale</div></div>
        <div class="qa-card" onclick="switchPage('panelStock', null)"><div class="qa-icon" style="background:rgba(16,185,129,0.12); color:var(--success);">📦</div><div class="qa-title" id="qaStock">Stock</div></div>
        <div class="qa-card" onclick="switchPage('panel1', null)"><div class="qa-icon" style="background:rgba(59,130,246,0.1); color:var(--info);">👟</div><div class="qa-title" id="qaItems">Items</div></div>
        <div class="qa-card" onclick="switchPage('panel3', null)"><div class="qa-icon" style="background:rgba(16,185,129,0.1); color:var(--success);">📜</div><div class="qa-title" id="qaSales">Sales</div></div>
        <div class="qa-card" onclick="switchPage('panelCustomers', null)"><div class="qa-icon" style="background:rgba(139,92,246,0.1); color:#8b5cf6;">👥</div><div class="qa-title" id="qaCustomers">Customers</div></div>
        <div class="qa-card" onclick="switchPage('panel4', null)"><div class="qa-icon" style="background:rgba(239,68,68,0.1); color:var(--danger);">💸</div><div class="qa-title" id="qaExpenses">Expenses</div></div>
        <div class="qa-card" onclick="switchPage('panel6', null)"><div class="qa-icon" style="background:rgba(59,130,246,0.1); color:var(--info);">📊</div><div class="qa-title" id="qaReports">Reports</div></div>
      </div>
    `},
    { id: 'panel1', html: `
      <div class="card">
        <div class="card-title"><span id="itemsCardTitle">👟 Clothes & Shoes</span><button class="btn btn-primary btn-sm" onclick="window.openItemModal()" id="btnAddItem">➕ Add Item</button></div>
        <div class="filter-bar"><input type="text" id="searchItemList" placeholder="🔍 Search item, size, color..." oninput="window.clItemSearch()"></div>
        <div id="itemListContainer"></div>
        <div class="pagination-controls" id="itemPagination"></div>
      </div>
    `},
    { id: 'panel2', html: `
      <div class="pos-layout">
        <div class="pos-cart">
          <div class="pos-cart-header">
            <div id="posBranchSection" style="display:none; margin-bottom:12px;"><label class="field-label" style="margin-top:0;" id="lblOrderBranch">🏢 Branch *</label><select id="orderBranch" style="margin-bottom:8px;"></select></div>
            <label class="field-label" style="margin-top:0;" id="lblOrderCustomer">👤 Customer (Optional)</label>
            <input type="text" id="orderCustomer" placeholder="Optional (credit customers only)" list="customerList" oninput="window.onOrderCustomerChange()" style="margin-bottom:8px;"><datalist id="customerList"></datalist>
            <label class="field-label" id="lblOrderPhone">📞 Phone</label><input type="text" id="orderPhone" placeholder="+251..." style="margin-bottom:8px;">
            <label class="field-label" id="lblOrderDate">📅 Sale Date *</label><input type="date" id="orderDate" style="margin-bottom:8px;">
            <label class="field-label" id="lblOrderPayType">💳 Payment Type</label><select id="orderPaymentType" style="margin-bottom:8px;"><option value="cash">💵 Cash</option><option value="transfer">🏦 Transfer</option></select>
          </div>
          <div class="pos-cart-items" id="cartList"></div>
          <div class="pos-cart-footer">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;"><span style="font-size:14px; font-weight:700;" id="lblCartTotal">Total:</span><span id="cartTotal" style="font-size:20px; font-weight:800; color:var(--primary);">0.00 ETB</span></div>
            <div id="orderCreditFields" style="display:none;">
              <label class="field-label" style="margin-top:0;" id="lblOrderPaid">💰 Paid Amount</label>
              <input type="number" id="orderPaid" placeholder="0.00" step="any" oninput="window.updateUnpaidDisplay()" style="margin-bottom:8px;">
              <div style="font-size:13px; color:var(--danger); font-weight:600; margin-bottom:12px;" id="unpaidDisplay">📝 Unpaid: 0.00 ETB</div>
            </div>
            <button class="btn btn-success" onclick="window.completeOrder()" id="btnCompleteSale">💸 Complete Sale</button>
            <button class="btn btn-outline" onclick="window.clearCart()" id="btnClearCart">🗑️ Clear</button>
          </div>
        </div>
        <div class="pos-products">
          <div class="pos-products-header"><input type="text" id="searchProduct" placeholder="🔍 Search item, size, color..." oninput="window.renderPOSProducts()" style="padding:12px 16px;"></div>
          <div class="pos-products-grid" id="sellProductList"></div>
        </div>
      </div>
    `},
    { id: 'panelQuickSale', html: `
      <div class="card">
        <div class="card-title"><span id="qsTitle">⚡ Quick Sale (End-of-Day Category Summary)</span><span style="font-size:12px; color:var(--text-muted);" id="qsSub">Record daily sales by category</span></div>
        <div style="background:var(--bg); border:1px solid var(--border); border-radius:10px; padding:14px; margin-bottom:16px;">
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(160px, 1fr)); gap:10px; margin-bottom:12px;">
            <div>
              <label class="field-label" style="margin-top:0;" id="lblQsCategory">📁 Category *</label>
              <select id="qsCategorySelect" onchange="window.onQsCategoryChange()">
                <option value="">-- Select Category --</option>
              </select>
            </div>
            <div>
              <label class="field-label" style="margin-top:0;" id="lblQsAmount">💰 Day's Category Total (ETB) *</label>
              <input type="number" id="qsTotalAmount" placeholder="0.00" step="any">
            </div>
            <div>
              <label class="field-label" style="margin-top:0;" id="lblQsPayType">💳 Payment Type</label>
              <select id="qsPaymentType">
                <option value="cash">💵 Cash</option>
                <option value="transfer">🏦 Transfer</option>
              </select>
            </div>
            <div>
              <label class="field-label" style="margin-top:0;" id="lblQsDate">📅 Date *</label>
              <input type="date" id="qsDate">
            </div>
          </div>
          <div style="margin-bottom:12px;">
            <label class="field-label" style="margin-top:0;" id="lblQsNote">📝 Note / Qty (Optional)</label>
            <input type="text" id="qsNote" placeholder="e.g. Evening batch / sold items note...">
          </div>
          <button class="btn btn-success" onclick="window.recordEndOfDayCategorySale()" id="btnSaveQs">⚡ Record Category Sale</button>
        </div>

        <h4 style="font-size:14px; font-weight:700; margin-bottom:10px;" id="qsCatBreakdownTitle">📊 Categories Overview</h4>
        <div id="qsCategoryCards" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px;"></div>
      </div>
    `},
    { id: 'panel3', html: `
      <div class="card">
        <div class="card-title"><span id="salesCardTitle">📜 Sales History</span></div>
        <div class="filter-bar"><input type="text" id="searchOrders" placeholder="🔍 Search customer or item..." oninput="window.clOrdersSearch()"><select id="orderBranchFilter" onchange="window.clOrdersSearch()" style="display:none; width:auto;"><option value="all">📊 All Branches</option></select></div>
        <div class="date-filter-chips" id="orderDateChips">
          <button class="date-chip active" onclick="window.setOrderDateFilter('recent', this)" id="chipOrdRecent">Recent</button>
          <button class="date-chip" onclick="window.setOrderDateFilter('date', this)" id="chipOrdDate">Date</button>
          <button class="date-chip" onclick="window.setOrderDateFilter('month', this)" id="chipOrdMonth">Month</button>
          <button class="date-chip" onclick="window.setOrderDateFilter('all', this)" id="chipOrdAll">All</button>
        </div>
        <div id="orderDatePicker" style="display:none; margin-bottom:12px;"><input type="date" id="orderFilterDate" onchange="window.clOrdersSearch()"><input type="month" id="orderFilterMonth" onchange="window.clOrdersSearch()" style="display:none;"></div>
        <div id="ordersList"></div>
        <div class="pagination-controls" id="ordersPagination"></div>
      </div>
    `},
    { id: 'panelCustomers', html: `
      <div class="card">
        <div class="card-title"><span id="custCardTitle">👥 Customers (Unpaid / Credit Only)</span></div>
        <div class="filter-bar"><input type="text" id="searchCustomers" placeholder="🔍 Search customer with debt..." oninput="window.clCustomersSearch()"><select id="customerBranchFilter" onchange="window.clCustomersSearch()" style="display:none; width:auto;"><option value="all">📊 All Branches</option></select></div>
        <div id="customersListContainer"></div>
        <div class="pagination-controls" id="customersPagination"></div>
      </div>
    `},
    { id: 'panelStock', html: `
      <div class="card">
        <div class="card-title"><span id="stockCardTitle">📦 Stock & Low Stock by Category</span><button class="btn btn-primary btn-sm" onclick="window.openItemModal()" id="btnStockAddItem">➕ Add Item</button></div>
        <div class="filter-bar" style="gap:8px; flex-wrap:wrap;">
          <input type="text" id="searchStock" placeholder="🔍 Search item or category..." oninput="window.renderStockTab()" style="flex:1; min-width:180px;">
          <input type="number" id="lowStockThreshold" value="5" min="1" step="1" oninput="window.renderStockTab()" style="width:95px;" title="Low Stock Threshold">
        </div>
        <h4 style="font-size:14px; font-weight:800; color:var(--danger); margin:12px 0 8px;" id="lowStockSectionTitle">⚠️ Low Stock by Category</h4>
        <div id="lowStockByCategoryContainer"></div>
        <h4 style="font-size:14px; font-weight:800; color:var(--text-main); margin:18px 0 8px;" id="allStockByCategoryTitle">📦 All Stock by Category</h4>
        <div id="allStockByCategoryContainer"></div>
      </div>
    `},
    { id: 'panel4', html: `
      <div class="card">
        <div class="card-title"><span id="expCardTitle">💸 Expenses</span></div>
        <div style="background:var(--bg); padding:16px; border-radius:8px; margin-bottom:20px; border:1px solid var(--border);">
          <h4 style="font-size:14px; font-weight:700; margin-bottom:12px;" id="addExpTitle">➕ Add Expense</h4>
          <div id="expBranchSection" style="display:none; margin-bottom:12px;"><label class="field-label" style="margin-top:0;" id="lblExpBranch">🏢 Branch *</label><select id="expBranch"></select></div>
          <label class="field-label" style="margin-top:0;" id="lblExpCat">📁 Category *</label>
          <input list="expenseCategoryList" id="expCategory" placeholder="e.g. 🏠 Rent, 🚚 Stock Purchase">
          <datalist id="expenseCategoryList"><option value="🏠 Rent"><option value="⚡ Electricity"><option value="💧 Water"><option value="🌐 Internet"><option value="👥 Salary"><option value="🚚 Stock Purchase"><option value="📱 Phone"></datalist>
          <label class="field-label" id="lblExpAmt">💰 Amount (ETB) *</label><input type="number" id="expAmount" placeholder="0.00" step="any">
          <label class="field-label" id="lblExpDate">📅 Date *</label><input type="date" id="expDate">
          <label class="field-label" id="lblExpNote">📝 Note</label><input type="text" id="expNote" placeholder="Additional details...">
          <button class="btn btn-danger" onclick="window.addExpense()" style="margin-top:16px;" id="btnSaveExp">💾 Save Expense</button>
        </div>
        <h4 style="font-size:14px; font-weight:700; margin-bottom:12px;" id="recentExpTitle">📋 Recent Expenses</h4>
        <div class="filter-bar"><input type="text" id="searchExpense" placeholder="🔍 Search..." oninput="window.clExpensesSearch()"></div>
        <div class="date-filter-chips" id="expenseDateChips">
          <button class="date-chip active" onclick="window.setExpenseDateFilter('recent', this)" id="chipExpRecent">Recent</button>
          <button class="date-chip" onclick="window.setExpenseDateFilter('date', this)" id="chipExpDate">Date</button>
          <button class="date-chip" onclick="window.setExpenseDateFilter('month', this)" id="chipExpMonth">Month</button>
          <button class="date-chip" onclick="window.setExpenseDateFilter('all', this)" id="chipExpAll">All</button>
        </div>
        <div id="expenseDatePicker" style="display:none; margin-bottom:12px;"><input type="date" id="expenseFilterDate" oninput="window.clExpensesSearch()"><input type="month" id="expenseFilterMonth" oninput="window.clExpensesSearch()" style="display:none;"></div>
        <div id="expenseList"></div>
        <div class="pagination-controls" id="expensesPagination"></div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:20px;">
          <div class="summary-box red" style="margin-bottom:0;"><div class="label" id="lblExpFiltered">Filtered / Today</div><div class="value" id="expMonthTotal" style="font-size:20px;">0.00</div></div>
          <div class="summary-box red" style="margin-bottom:0;"><div class="label" id="lblExpAllTime">All Time</div><div class="value" id="expAllTotal" style="font-size:20px;">0.00</div></div>
        </div>
      </div>
    `},
    { id: 'panel6', html: `
      <div class="card">
        <div class="card-title"><span id="repCardTitle">📊 Reports</span></div>
        <div class="report-type-tabs">
          <button class="report-type-tab active" onclick="window.setReportType('daily', this)" id="tabRepDaily">📅 Daily</button>
          <button class="report-type-tab" onclick="window.setReportType('monthly', this)" id="tabRepMonthly">📆 Monthly</button>
          <button class="report-type-tab" onclick="window.setReportType('yearly', this)" id="tabRepYearly">📊 Yearly</button>
        </div>
        <div id="reportHeader" style="text-align:center; font-size:13px; font-weight:700; color:var(--text-muted); margin-bottom:8px;">Daily</div>
        <div id="reportDateContainer" style="margin-bottom:16px;"><input type="date" id="reportDate" oninput="window.renderReports()"><input type="month" id="reportMonth" oninput="window.renderReports()" style="display:none;"><input type="number" id="reportYear" placeholder="2026" min="2000" max="2100" oninput="if(this.value.length >= 4) window.renderReports()" style="display:none;"></div>
        <div id="reportBranchSection" style="display:none; margin-bottom:16px;"><label class="field-label" style="margin-top:0;" id="lblRepBranch">🏢 Branch Filter</label><select id="reportBranch" onchange="window.renderReports()"><option value="all">📊 All Branches</option></select></div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:12px;">
          <div class="summary-box green" style="margin-bottom:0;"><div class="label" id="lblRepRev">Revenue</div><div class="value" id="repRevenue" style="font-size:20px;">0.00</div></div>
          <div class="summary-box red" style="margin-bottom:0;"><div class="label" id="lblRepExp">Expenses</div><div class="value" id="repExpenses" style="font-size:20px;">0.00</div></div>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:16px;">
          <div class="summary-box blue" style="margin-bottom:0;"><div class="label" id="lblRepProfit">Profit</div><div class="value" id="repProfit" style="font-size:20px;">0.00</div></div>
          <div class="summary-box red" style="margin-bottom:0;"><div class="label" id="lblRepUnpaid">Unpaid</div><div class="value" id="repUnpaid" style="font-size:20px;">0.00</div></div>
        </div>
        <div class="payment-breakdown">
          <div class="payment-breakdown-item cash"><div class="label" id="lblRepCash">💵 Cash</div><div class="value" id="repCash">0.00</div></div>
          <div class="payment-breakdown-item transfer"><div class="label" id="lblRepTransfer">🏦 Transfer</div><div class="value" id="repTransfer">0.00</div></div>
        </div>
      </div>
    `},
    { id: 'panel8', html: `
      <div class="card">
        <div class="card-title"><span id="setCardTitle">⚙️ Settings</span></div>
        <label class="field-label" style="margin-top:0;" id="lblSetBizName">🏢 Business Name</label><input type="text" id="settingBizName" placeholder="Business name">
        <label class="field-label" id="lblSetBizPhone">📞 Phone</label><input type="text" id="settingBizPhone" placeholder="+251...">
        <button class="btn btn-primary" onclick="window.saveSettings()" id="btnSaveSettings">💾 Save Settings</button>
      </div>
      <div class="card" id="branchSettingsCard" style="display:none;">
        <div class="card-title"><span>🏢 <span id="lblBranchesTitle">Branches</span> <span class="role-badge" style="background:var(--success); border-color:var(--success); margin-left:6px;">PRO</span></span></div>
        <div id="branchAddSection" style="display:flex; gap:10px; margin-bottom:16px;"><input type="text" id="newBranchName" placeholder="New branch name..." style="margin:0;"><button class="btn btn-primary" onclick="window.addBranch()" style="width:auto; margin-top:0; padding:0 16px;" id="btnAddBranch">➕ Add</button></div>
        <div id="branchesList" style="display:flex; flex-wrap:wrap; gap:8px;"></div>
      </div>
      <div class="card">
        <div class="card-title"><span id="lblThemeTitle">🎨 Theme</span></div>
        <div style="display:flex; gap:10px;"><button class="btn btn-outline" onclick="window.toggleDarkMode(false)" style="margin-top:0;" id="btnLightMode">☀️ Light</button><button class="btn btn-outline" onclick="window.toggleDarkMode(true)" style="margin-top:0;" id="btnDarkMode">🌙 Dark</button></div>
      </div>
      <div class="card">
        <div class="card-title"><span id="lblAccTitle">🚪 Account</span></div>
        <button class="btn btn-danger" onclick="window.logout()" id="btnSignOut">Sign Out</button>
      </div>
    `}
  ],

  init: async (appState) => {
    const modalHost = document.getElementById('globalModalContainer');
    if (modalHost) {
      if (
        !document.getElementById(ITEM_MODAL_ID) ||
        !document.getElementById(PROFILE_MODAL_ID) ||
        !document.getElementById(EDIT_CUSTOMER_MODAL_ID)
      ) {
        modalHost.insertAdjacentHTML('beforeend', CLOTHES_MODALS_HTML);
      }
    }

    window.openItemModal = openItemModal;
    window.closeItemModal = closeItemModal;
    window.saveItem = saveItem;
    window.deleteItem = deleteItem;
    window.toggleCategory = toggleCategory;
    window.renderItemList = renderItemList;

    window.renderPOSProducts = renderPOSProducts;
    window.addToCart = addToCart;
    window.updateCartQty = updateCartQty;
    window.removeFromCart = removeFromCart;
    window.clearCart = clearCart;
    window.updateUnpaidDisplay = updateUnpaidDisplay;
    window.onOrderCustomerChange = onOrderCustomerChange;
    window.completeOrder = completeOrder;

    window.onQsCategoryChange = onQsCategoryChange;
    window.recordEndOfDayCategorySale = recordEndOfDayCategorySale;
    window.renderQuickSaleCategoryView = renderQuickSaleCategoryView;

    window.renderStockTab = renderStockTab;

    window.setOrderDateFilter = setOrderDateFilter;
    window.renderOrders = renderOrders;

    window.renderCustomersList = renderCustomersList;
    window.showCustomerProfile = showCustomerProfile;
    window.closeCustomerProfile = closeCustomerProfile;
    window.setPaymentType = setPaymentType;
    window.recordPayment = recordPayment;
    window.editCustomer = editCustomer;
    window.closeEditCustomerModal = closeEditCustomerModal;
    window.saveEditedCustomer = saveEditedCustomer;
    window.deleteCustomer = deleteCustomer;

    window.addExpense = addExpense;
    window.setExpenseDateFilter = setExpenseDateFilter;
    window.renderExpenses = renderExpenses;
    window.deleteExpense = deleteExpense;

    window.setReportType = setReportType;
    window.renderReports = renderReports;
    window.saveSettings = saveSettings;
    window.addBranch = addBranch;
    window.deleteBranch = deleteBranch;

    window.clItemSearch = () => { itemPage = 1; renderItemList(); };
    window.clOrdersSearch = () => { ordersPage = 1; renderOrders(); };
    window.clCustomersSearch = () => { customersPage = 1; renderCustomersList(); };
    window.clExpensesSearch = () => { expensesPage = 1; renderExpenses(); };

    if (!window.__clGlobalListenersAttached) {
      window.__clGlobalListenersAttached = true;
      window.addEventListener('hy:branchChanged', () => {
        refreshAllBranchFilteredViews();
      });
      window.addEventListener('hy:languageChanged', () => {
        applyClothesLanguage();
        refreshAllBranchFilteredViews();
      });
    }

    const today = todayStr();
    if (document.getElementById('orderDate')) document.getElementById('orderDate').value = today;
    if (document.getElementById('qsDate')) document.getElementById('qsDate').value = today;
    if (document.getElementById('expDate')) document.getElementById('expDate').value = today;
    if (document.getElementById('reportDate')) document.getElementById('reportDate').value = today;
    if (document.getElementById('reportMonth')) document.getElementById('reportMonth').value = thisMonthStr();
    if (document.getElementById('reportYear')) document.getElementById('reportYear').value = thisYearStr();
    if (document.getElementById('orderFilterDate')) document.getElementById('orderFilterDate').value = today;
    if (document.getElementById('orderFilterMonth')) document.getElementById('orderFilterMonth').value = thisMonthStr();
    if (document.getElementById('expenseFilterDate')) document.getElementById('expenseFilterDate').value = today;
    if (document.getElementById('expenseFilterMonth')) document.getElementById('expenseFilterMonth').value = thisMonthStr();

    applyClothesLanguage();
    onOrderCustomerChange();
    await loadAllData(appState);
  },

  onPageChange: (panelId) => {
    applyClothesLanguage();
    if (panelId === 'panel1') renderItemList();
    if (panelId === 'panel2') { renderPOSProducts(); onOrderCustomerChange(); }
    if (panelId === 'panelQuickSale') {
      if (document.getElementById('qsDate') && !document.getElementById('qsDate').value) {
        document.getElementById('qsDate').value = todayStr();
      }
      updateItemCategories();
      renderQuickSaleCategoryView();
    }
    if (panelId === 'panel3') renderOrders();
    if (panelId === 'panelCustomers') renderCustomersList();
    if (panelId === 'panelStock') renderStockTab();
    if (panelId === 'panel4') renderExpenses();
    if (panelId === 'panel6') renderReports();
    if (panelId === 'panelMobileHome') updateMobileHome();
  },

  cleanup: () => {
    if (unsubBranches) unsubBranches();
    if (unsubItems) unsubItems();
    if (unsubSales) unsubSales();
    if (unsubExpenses) unsubExpenses();
    if (unsubPayments) unsubPayments();
    if (unsubCustomers) unsubCustomers();
    unsubBranches = unsubItems = unsubSales = unsubExpenses = unsubPayments = unsubCustomers = null;

    document.getElementById(ITEM_MODAL_ID)?.remove();
    document.getElementById(PROFILE_MODAL_ID)?.remove();
    document.getElementById(EDIT_CUSTOMER_MODAL_ID)?.remove();

    allBranches = []; allItems = []; allSales = []; allExpenses = []; allPayments = []; allCustomers = []; cart = [];
    editingItemId = null; editingCustomerName = null; currentCustomerName = null;
    itemPage = 1; ordersPage = 1; customersPage = 1; expensesPage = 1;
    openCategories = new Set(); orderDateFilter = 'recent'; expenseDateFilter = 'recent'; reportType = 'daily';
  }
};

// ═══════════════════════════════════════════
// 🌐 BILINGUAL TEXT SYNC
// ═══════════════════════════════════════════
function applyClothesLanguage() {
  const setTxt = (id, am, en) => {
    const el = document.getElementById(id);
    if (el) el.textContent = t(am, en);
  };
  const setPh = (id, am, en) => {
    const el = document.getElementById(id);
    if (el) el.placeholder = t(am, en);
  };

  setTxt('mobSumTitle', '📅 የዛሬ ማጠቃለያ', "📅 Today's Summary");
  setTxt('mobLblSales', 'ሽያጭ', 'Sales');
  setTxt('mobLblExpenses', 'ወጪ', 'Expenses');
  setTxt('mobLblProfit', 'ትርፍ', 'Profit');
  setTxt('mobQaTitle', '⚡ ፈጣን ትዕዛዞች', '⚡ Quick Actions');
  setTxt('qaNewSale', 'አዲስ ሽያጭ', 'New Sale');
  setTxt('qaQuickSale', 'ፈጣን ሽያጭ (ዘርፍ)', 'Quick Sale');
  setTxt('qaStock', 'ክምችት (Stock)', 'Stock');
  setTxt('qaItems', 'ልብስ እና ጫማ', 'Items');
  setTxt('qaSales', 'የሽያጭ ታሪክ', 'Sales');
  setTxt('qaCustomers', 'ዕዳ ያለባቸው ደንበኞች', 'Customers');
  setTxt('qaExpenses', 'ወጪዎች', 'Expenses');
  setTxt('qaReports', 'ሪፖርቶች', 'Reports');

  setTxt('itemsCardTitle', '👟 ልብስ እና ጫማ ዝርዝር', '👟 Clothes & Shoes');
  setTxt('btnAddItem', '➕ ዕቃ ጨምር', '➕ Add Item');
  setPh('searchItemList', '🔍 በስም፣ በሳይዝ ወይም በቀለም ይፈልጉ...', '🔍 Search item, size, color...');

  setTxt('lblOrderCustomer', '👤 የደንበኛ ስም (አማራጭ / ለዕዳ ብቻ)', '👤 Customer (Optional / Credit Only)');
  setPh('orderCustomer', 'አማራጭ (ዕዳ ካለ ብቻ ያስገቡ)', 'Optional (for credit/debt only)');
  setTxt('lblOrderPhone', '📞 ስልክ', '📞 Phone');
  setTxt('lblOrderDate', '📅 የሽያጭ ቀን *', '📅 Sale Date *');
  setTxt('lblOrderPayType', '💳 የክፍያ ዘዴ', '💳 Payment Type');
  setTxt('lblCartTotal', 'ጠቅላላ:', 'Total:');
  setTxt('lblOrderPaid', '💰 የተከፈለ መጠን', '💰 Paid Amount');
  setTxt('btnCompleteSale', '💸 ሽያጭ አጠናቅቅ', '💸 Complete Sale');
  setTxt('btnClearCart', '🗑️ አጽዳ', '🗑️ Clear');
  setPh('searchProduct', '🔍 በስም፣ በሳይዝ ወይም በቀለም ይፈልጉ...', '🔍 Search item, size, color...');

  setTxt('qsTitle', '⚡ ፈጣን ሽያጭ በምድብ (የቀን ማጠቃለያ)', '⚡ Quick Sale by Category (End-of-Day)');
  setTxt('qsSub', 'የቀን ሽያጭን ማታ በምድብ አንድ ጊዜ ይመዝግቡ', 'Record day sales once by category');
  setTxt('lblQsCategory', '📁 ምድብ (Category) *', '📁 Category *');
  setTxt('lblQsAmount', '💰 የቀኑ የምድብ ድምር (ETB) *', "💰 Day's Category Total (ETB) *");
  setTxt('lblQsPayType', '💳 የክፍያ ዘዴ', '💳 Payment Type');
  setTxt('lblQsDate', '📅 ቀን *', '📅 Date *');
  setTxt('lblQsNote', '📝 ማስታወሻ (አማራጭ)', '📝 Note (Optional)');
  setPh('qsNote', 'ለምሳሌ፡ የማታ ሽያጭ ማጠቃለያ...', 'e.g. End-of-day category batch...');
  setTxt('btnSaveQs', '⚡ የምድብ ሽያጭ መዝግብ', '⚡ Record Category Sale');
  setTxt('qsCatBreakdownTitle', '📊 የምድቦች የዛሬ ሽያጭ እና ክምችት', '📊 Today Category Sales & Stock');

  setTxt('salesCardTitle', '📜 የሽያጭ ታሪክ', '📜 Sales History');
  setPh('searchOrders', '🔍 ደንበኛ ወይም ዕቃ ይፈልጉ...', '🔍 Search customer or item...');
  setTxt('chipOrdRecent', 'የቅርብ ጊዜ', 'Recent');
  setTxt('chipOrdDate', 'በቀን', 'Date');
  setTxt('chipOrdMonth', 'በወር', 'Month');
  setTxt('chipOrdAll', 'ሁሉም', 'All');

  setTxt('custCardTitle', '👥 ዕዳ ያለባቸው ደንበኞች ብቻ', '👥 Customers (With Debt Only)');
  setPh('searchCustomers', '🔍 ዕዳ ያለበትን ደንበኛ ይፈልጉ...', '🔍 Search customer with debt...');

  setTxt('stockCardTitle', '📦 ክምችት እና አነስተኛ ክምችት በምድብ', '📦 Stock & Low Stock by Category');
  setTxt('btnStockAddItem', '➕ ዕቃ ጨምር', '➕ Add Item');
  setPh('searchStock', '🔍 ዕቃ ወይም ምድብ ይፈልጉ...', '🔍 Search item or category...');
  setTxt('lowStockSectionTitle', '⚠️ አነስተኛ ክምችት (Low Stock) በምድብ', '⚠️ Low Stock by Category');
  setTxt('allStockByCategoryTitle', '📦 ጠቅላላ ክምችት በምድብ', '📦 All Stock by Category');

  setTxt('expCardTitle', '💸 ወጪዎች', '💸 Expenses');
  setTxt('addExpTitle', '➕ ወጪ መዝግብ', '➕ Add Expense');
  setTxt('lblExpCat', '📁 ምድብ *', '📁 Category *');
  setTxt('lblExpAmt', '💰 መጠን (ETB) *', '💰 Amount (ETB) *');
  setTxt('lblExpDate', '📅 ቀን *', '📅 Date *');
  setTxt('lblExpNote', '📝 ማስታወሻ', '📝 Note');
  setTxt('btnSaveExp', '💾 ወጪ አስቀምጥ', '💾 Save Expense');
  setTxt('recentExpTitle', '📋 የቅርብ ጊዜ ወጪዎች', '📋 Recent Expenses');
  setPh('searchExpense', '🔍 ይፈልጉ...', '🔍 Search...');
  setTxt('chipExpRecent', 'የቅርብ ጊዜ', 'Recent');
  setTxt('chipExpDate', 'በቀን', 'Date');
  setTxt('chipExpMonth', 'በወር', 'Month');
  setTxt('chipExpAll', 'ሁሉም', 'All');
  setTxt('lblExpFiltered', 'የተመረጠ / ዛሬ', 'Filtered / Today');
  setTxt('lblExpAllTime', 'ጠቅላላ (All Time)', 'All Time');

  setTxt('repCardTitle', '📊 ሪፖርቶች', '📊 Reports');
  setTxt('tabRepDaily', '📅 ዕለታዊ', '📅 Daily');
  setTxt('tabRepMonthly', '📆 ወርሃዊ', '📆 Monthly');
  setTxt('tabRepYearly', '📊 ዓመታዊ', '📊 Yearly');
  setTxt('lblRepBranch', '🏢 የቅርንጫፍ ማጣሪያ', '🏢 Branch Filter');
  setTxt('lblRepRev', 'ገቢ (Revenue)', 'Revenue');
  setTxt('lblRepExp', 'ወጪ (Expenses)', 'Expenses');
  setTxt('lblRepProfit', 'ትርፍ (Profit)', 'Profit');
  setTxt('lblRepUnpaid', 'ያልተከፈለ (Unpaid)', 'Unpaid');
  setTxt('lblRepCash', '💵 ጥሬ ገንዘብ (Cash)', '💵 Cash');
  setTxt('lblRepTransfer', '🏦 ትራንስፈር (Transfer)', '🏦 Transfer');

  setTxt('setCardTitle', '⚙️ ቅንብሮች', '⚙️ Settings');
  setTxt('lblSetBizName', '🏢 የንግድ ስም', '🏢 Business Name');
  setTxt('lblSetBizPhone', '📞 ስልክ', '📞 Phone');
  setTxt('btnSaveSettings', '💾 ቅንብር አስቀምጥ', '💾 Save Settings');
  setTxt('lblBranchesTitle', 'ቅርንጫፎች', 'Branches');
  setPh('newBranchName', 'አዲስ ቅርንጫፍ ስም...', 'New branch name...');
  setTxt('btnAddBranch', '➕ ጨምር', '➕ Add');
  setTxt('lblThemeTitle', '🎨 ገጽታ (Theme)', '🎨 Theme');
  setTxt('btnLightMode', '☀️ ብርሃን (Light)', '☀️ Light');
  setTxt('btnDarkMode', '🌙 ጨለማ (Dark)', '🌙 Dark');
  setTxt('lblAccTitle', '🚪 አካውንት', '🚪 Account');
  setTxt('btnSignOut', 'ውጣ (Sign Out)', 'Sign Out');

  // Sync nav labels in DOM if present
  const navMap = {
    panelMobileHome: ['መነሻ', 'Home'],
    panel2: ['ሽያጭ', 'Sell'],
    panelQuickSale: ['ፈጣን ሽያጭ', 'Quick Sale'],
    panel3: ['ታሪክ', 'Sales'],
    panelCustomers: ['ደንበኞች', 'Customers'],
    panelStock: ['ክምችት', 'Stock'],
    panel1: ['ዕቃዎች', 'Items'],
    panel4: ['ወጪ', 'Expenses'],
    panel6: ['ሪፖርት', 'Reports'],
    panel8: ['ተጨማሪ', 'More']
  };
  document.querySelectorAll('#mobileBottomNav .mob-nav-btn, #sidebarNav .tab-btn, #modernMobileMenu .mob-menu-item').forEach(btn => {
    const oc = btn.getAttribute('onclick') || '';
    Object.keys(navMap).forEach(pid => {
      if (oc.includes(pid)) {
        const lblSpan = btn.querySelector('span:last-child') || btn;
        lblSpan.textContent = t(navMap[pid][0], navMap[pid][1]);
      }
    });
  });

  updateUnpaidDisplay();
}

// ═══════════════════════════════════════════
// 📥 DATA LOADING
// ═══════════════════════════════════════════
async function loadAllData(appState) {
  const tenantId = appState?.tenantId || state.tenantId;
  if (!tenantId) return;

  unsubBranches = onSnapshot(query(collection(db, 'branches'), where('tenantId', '==', tenantId)), snap => {
    allBranches = []; snap.forEach(d => allBranches.push({ id: d.id, ...d.data() }));
    renderBranchSettings();
    updateBranchDropdowns();
  });
  unsubItems = onSnapshot(query(collection(db, 'products'), where('tenantId', '==', tenantId)), snap => {
    allItems = []; snap.forEach(d => allItems.push({ id: d.id, ...d.data() }));
    allItems.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    renderItemList(); renderPOSProducts(); renderQuickSaleCategoryView(); renderStockTab(); updateItemCategories();
  });
  unsubSales = onSnapshot(query(collection(db, 'sales'), where('tenantId', '==', tenantId)), snap => {
    allSales = []; snap.forEach(d => allSales.push({ id: d.id, ...d.data() }));
    allSales.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    renderOrders(); renderCustomersList(); renderQuickSaleCategoryView(); renderReports(); updateMobileHome();
  });
  unsubExpenses = onSnapshot(query(collection(db, 'expenses'), where('tenantId', '==', tenantId)), snap => {
    allExpenses = []; snap.forEach(d => allExpenses.push({ id: d.id, ...d.data() }));
    renderExpenses(); renderReports(); updateMobileHome();
  });
  unsubPayments = onSnapshot(query(collection(db, 'payments'), where('tenantId', '==', tenantId)), snap => {
    allPayments = []; snap.forEach(d => allPayments.push({ id: d.id, ...d.data() }));
    renderReports(); updateMobileHome();
  });
  unsubCustomers = onSnapshot(query(collection(db, 'customers'), where('tenantId', '==', tenantId)), snap => {
    allCustomers = []; snap.forEach(d => allCustomers.push({ id: d.id, ...d.data() }));
    renderCustomersList(); updateCustomerDatalist();
  });
}

// ═══════════════════════════════════════════
// 🧠 HELPERS & BRANCHES
// ═══════════════════════════════════════════
function formatItemLabel(item) {
  const parts = [item.name];
  if (item.size) parts.push(`Size: ${item.size}`);
  if (item.color) parts.push(item.color);
  return parts.join(' • ');
}

function getActiveBranchFilter() {
  try {
    if (typeof window.hyGetSelectedBranch === 'function') {
      const b = window.hyGetSelectedBranch();
      if (b) return String(b).trim();
    }
    const stored = localStorage.getItem('hy_selected_branch_v1');
    if (stored) return String(stored).trim();
  } catch (e) {}
  return 'all';
}

function matchesBranchRecord(rec, branchFilter) {
  const sel = (branchFilter || getActiveBranchFilter() || 'all').trim();
  if (!sel || sel.toLowerCase() === 'all') return true;
  const recBranch = String(rec?.branch || '').trim();
  if (!recBranch) return sel.toLowerCase() === 'main';
  return recBranch.toLowerCase() === sel.toLowerCase();
}

function refreshAllBranchFilteredViews() {
  updateMobileHome();
  renderItemList();
  renderPOSProducts();
  renderQuickSaleCategoryView();
  renderStockTab();
  renderOrders();
  renderCustomersList();
  renderExpenses();
  renderReports();
}

function updateMobileHome() {
  const today = todayStr();
  const bFilter = getActiveBranchFilter();
  const orderSales = allSales.filter(s => s.date === today && matchesBranchRecord(s, bFilter)).reduce((s, o) => s + (o.paidAmount || 0), 0);
  const extraPayments = allPayments.filter(p => p.date === today && matchesBranchRecord(p, bFilter)).reduce((s, p) => s + (p.amount || 0), 0);
  const todaySales = orderSales + extraPayments;
  const todayExpenses = allExpenses.filter(e => e.date === today && matchesBranchRecord(e, bFilter)).reduce((s, e) => s + (e.amount || 0), 0);
  const todayProfit = todaySales - todayExpenses;
  const el1 = document.getElementById('mobTodaySales'); if (el1) el1.textContent = money(todaySales);
  const el2 = document.getElementById('mobTodayExpenses'); if (el2) el2.textContent = money(todayExpenses);
  const el3 = document.getElementById('mobTodayProfit'); if (el3) el3.textContent = money(todayProfit);
}

function updateCustomerDatalist() {
  const dl = document.getElementById('customerList');
  if (!dl) return;
  // Only include customers who currently have debt
  const debtCustomers = allCustomers.filter(c => getCustomerStats(c.name).totalDebt > 0.01);
  dl.innerHTML = debtCustomers.map(c => `<option value="${esc(c.name)}">`).join('');
}

function updateItemCategories() {
  const defaultCats = ['Shoes', "Men's Clothes", "Women's Clothes", 'Kids', 'Bags & Accessories'];
  const cats = [...new Set([...defaultCats, ...allItems.map(i => i.category).filter(Boolean)])];
  const dl = document.getElementById('clothesCategoryList');
  if (dl && cats.length > 0) dl.innerHTML = cats.map(c => `<option value="${esc(c)}">`).join('');

  const qsSel = document.getElementById('qsCategorySelect');
  if (qsSel) {
    const prev = qsSel.value;
    qsSel.innerHTML = `<option value="">${esc(t('-- ምድብ ይምረጡ --', '-- Select Category --'))}</option>` +
      cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    if (prev && cats.includes(prev)) qsSel.value = prev;
  }
}

function renderBranchSettings() {
  const card = document.getElementById('branchSettingsCard');
  if (!card) return;
  if (state.plan !== 'pro') { card.style.display = 'none'; return; }
  card.style.display = 'block';
  const list = document.getElementById('branchesList');
  if (!list) return;
  if (allBranches.length === 0) { list.innerHTML = `<p style="color:var(--text-muted); font-size:13px;">${esc(t('ምንም ቅርንጫፍ የለም', 'No branches'))}</p>`; return; }
  list.innerHTML = allBranches.map(b => `
    <div style="display:flex; align-items:center; gap:8px; background:var(--bg); padding:8px 12px; border-radius:8px; border:1px solid var(--border);">
      <span style="font-weight:600; font-size:13px;">🏢 ${esc(b.name)}</span>
      ${b.name === 'Main' ? '' : `<button onclick="window.deleteBranch('${b.id}', '${escJs(b.name)}')" style="background:none; border:none; color:var(--danger); cursor:pointer; font-size:14px; padding:0;">×</button>`}
    </div>
  `).join('');
}

function updateBranchDropdowns() {
  const hasBranches = state.plan === 'pro' && allBranches.length > 0;
  const options = allBranches.map(b => `<option value="${esc(b.name)}">${esc(b.name)}</option>`).join('');
  const sections = ['posBranchSection', 'itemBranchSection', 'expBranchSection', 'reportBranchSection', 'orderBranchFilter', 'customerBranchFilter'];
  sections.forEach(id => { const el = document.getElementById(id); if (el) el.style.display = hasBranches ? 'block' : 'none'; });
  const selects = ['orderBranch', 'itemBranch', 'expBranch', 'reportBranch', 'orderBranchFilter', 'customerBranchFilter'];
  selects.forEach(id => {
    const el = document.getElementById(id);
    if (el && hasBranches) {
      const currentVal = el.value;
      const isAllOption = id === 'reportBranch' || id === 'orderBranchFilter' || id === 'customerBranchFilter';
      el.innerHTML = (isAllOption ? '<option value="all">📊 All Branches</option>' : '') + options;
      if (currentVal) el.value = currentVal;
    }
  });
}

async function addBranch() {
  if (state.plan !== 'pro') return showToast(t('Pro plan ብቻ!', 'Pro plan only!'), 'error');
  const name = document.getElementById('newBranchName').value.trim();
  if (!name) return showToast(t('የቅርንጫፍ ስም ያስፈልጋል', 'Branch name required'), 'error');
  if (allBranches.find(b => b.name.toLowerCase() === name.toLowerCase())) return showToast(t('ይህ ቅርንጫፍ አስቀድሞ አለ', 'Branch already exists'), 'error');
  try {
    await addDoc(collection(db, 'branches'), { tenantId: state.tenantId, name, createdAt: serverTimestamp() });
    document.getElementById('newBranchName').value = '';
    showToast(t('✅ ቅርንጫፍ ተጨምሯል', '✅ Branch added'));
  } catch (e) { showToast('❌ ' + e.message, 'error'); }
}

async function deleteBranch(id, name) {
  if (name === 'Main') return showToast(t('Main ማጥፋት አይቻልም', 'Cannot delete Main'), 'error');
  if (!confirm(t(`"${name}" ቅርንጫፍን ማጥፋት?`, `Delete branch "${name}"?`))) return;
  try { await deleteDoc(doc(db, 'branches', id)); showToast(t('✅ ተጠፍቷል', '✅ Deleted')); } catch (e) { showToast('❌ Error', 'error'); }
}

// ═══════════════════════════════════════════
// 👟 ITEMS (CLOTHES & SHOES)
// ═══════════════════════════════════════════
function openItemModal(id = null) {
  editingItemId = id;
  updateItemCategories();
  if (id) {
    const item = allItems.find(x => x.id === id);
    if (!item) return;
    document.getElementById('itemModalTitle').textContent = t('✏️ ዕቃ ያስተካክሉ', '✏️ Edit Item');
    document.getElementById('itemCategory').value = item.category || '';
    document.getElementById('itemName').value = item.name || '';
    document.getElementById('itemSize').value = item.size || '';
    document.getElementById('itemColor').value = item.color || '';
    document.getElementById('itemPrice').value = item.price || '';
    document.getElementById('itemStock').value = item.stock ?? 0;
    if (state.plan === 'pro' && item.branch && document.getElementById('itemBranch')) {
      document.getElementById('itemBranch').value = item.branch;
    }
    document.getElementById('saveItemBtn').textContent = t('💾 አዘምን', '💾 Update');
  } else {
    document.getElementById('itemModalTitle').textContent = t('➕ አዲስ ዕቃ ጨምር', '➕ Add Item');
    document.getElementById('itemCategory').value = '';
    document.getElementById('itemName').value = '';
    document.getElementById('itemSize').value = '';
    document.getElementById('itemColor').value = '';
    document.getElementById('itemPrice').value = '';
    document.getElementById('itemStock').value = '';
    document.getElementById('saveItemBtn').textContent = t('💾 አስቀምጥ', '💾 Save');
  }
  document.getElementById(ITEM_MODAL_ID)?.classList.add('open');
}

function closeItemModal() {
  document.getElementById(ITEM_MODAL_ID)?.classList.remove('open');
  editingItemId = null;
}

async function saveItem() {
  const category = document.getElementById('itemCategory').value.trim();
  const name = document.getElementById('itemName').value.trim();
  const size = document.getElementById('itemSize').value.trim();
  const color = document.getElementById('itemColor').value.trim();
  const price = parseFloat(document.getElementById('itemPrice').value);
  const stockRaw = parseFloat(document.getElementById('itemStock').value);
  const stock = isNaN(stockRaw) ? 0 : Math.max(0, stockRaw);
  const activeB = getActiveBranchFilter();
  const branch = activeB !== 'all' ? activeB : (state.plan === 'pro' ? (document.getElementById('itemBranch')?.value || 'Main') : 'Main');

  if (!category) return showToast(t('ምድብ ያስፈልጋል', 'Category required'), 'error');
  if (!name) return showToast(t('የምርት ስም ያስፈልጋል', 'Item name required'), 'error');
  if (isNaN(price) || price <= 0) return showToast(t('ትክክል ያለው ዋጋ ያስፈልጋል', 'Valid price required'), 'error');

  try {
    if (editingItemId) {
      await updateDoc(doc(db, 'products', editingItemId), { category, name, size, color, price, stock, branch });
      showToast(t('✅ ተሻሽሏል', '✅ Updated'));
    } else {
      await addDoc(collection(db, 'products'), { tenantId: state.tenantId, category, name, size, color, price, stock, branch, serviceType: 'clothes_shoes', createdAt: serverTimestamp() });
      showToast(t('✅ ተጨምሯል', '✅ Added'));
    }
    closeItemModal();
  } catch (e) { showToast('❌ ' + e.message, 'error'); }
}

async function deleteItem(id) {
  const item = allItems.find(x => x.id === id);
  if (!confirm(t(`"${item?.name}" ን ማጥፋት?`, `Delete "${item?.name}"?`))) return;
  try { await deleteDoc(doc(db, 'products', id)); showToast(t('✅ ተጠፍቷል', '✅ Deleted')); } catch (e) { showToast('❌ Error', 'error'); }
}

function toggleCategory(catName) {
  if (openCategories.has(catName)) openCategories.delete(catName);
  else openCategories.add(catName);
  renderItemList();
}

function renderItemList() {
  const container = document.getElementById('itemListContainer');
  if (!container) return;
  const search = (document.getElementById('searchItemList')?.value || '').toLowerCase();
  const branchFilter = getActiveBranchFilter();
  let filtered = allItems.filter(i => matchesBranchRecord(i, branchFilter));
  if (search) {
    filtered = filtered.filter(i =>
      (i.name || '').toLowerCase().includes(search) ||
      (i.category || '').toLowerCase().includes(search) ||
      (i.size || '').toLowerCase().includes(search) ||
      (i.color || '').toLowerCase().includes(search)
    );
  }

  if (filtered.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text-muted);"><div style="font-size:48px; margin-bottom:12px;">👟</div><div style="font-weight:600;">${esc(t('ምንም ልብስ ወይም ጫማ የለም', 'No items found'))}</div></div>`;
    renderPagination('itemPagination', 0, itemPage, itemPerPage, (p) => { itemPage = p; renderItemList(); }, (pp) => { itemPerPage = pp; itemPage = 1; renderItemList(); });
    return;
  }

  const totalPages = Math.ceil(filtered.length / itemPerPage);
  if (itemPage > totalPages) itemPage = totalPages;
  const start = (itemPage - 1) * itemPerPage;
  const paginated = filtered.slice(start, start + itemPerPage);

  const grouped = {};
  paginated.forEach(i => { const cat = i.category || 'Other'; if (!grouped[cat]) grouped[cat] = []; grouped[cat].push(i); });

  container.innerHTML = Object.keys(grouped).sort().map(cat => {
    const items = grouped[cat].sort((a, b) => a.name.localeCompare(b.name));
    const isOpen = openCategories.has(cat) || (search && search.length > 0);
    return `<div class="category-collapsible ${isOpen ? 'open' : ''}"><div class="category-header" onclick="window.toggleCategory('${escJs(cat)}')"><div class="category-header-left"><span class="category-arrow">▶</span><span class="category-name">📁 ${esc(cat)}</span><span class="category-count">${items.length}</span></div></div><div class="category-body">${items.map(i => `<div class="item-row"><div class="item-row-name">👟 ${esc(i.name)} <small style="font-size:11px; color:var(--text-muted);">${i.size ? `• Size: ${esc(i.size)}` : ''} ${i.color ? `• ${esc(i.color)}` : ''} • Stock: ${i.stock ?? 0}</small></div><div class="item-row-price">${money(i.price)} ETB</div><div style="display:flex; gap:4px;"><button class="action-btn btn-edit" onclick="event.stopPropagation(); window.openItemModal('${i.id}')" style="background:rgba(59,130,246,0.1); color:var(--info); padding:4px 8px; border-radius:6px; border:none; cursor:pointer;">✏️</button><button class="action-btn btn-delete" onclick="event.stopPropagation(); window.deleteItem('${i.id}')" style="background:rgba(239,68,68,0.1); color:var(--danger); padding:4px 8px; border-radius:6px; border:none; cursor:pointer;">🗑️</button></div></div>`).join('')}</div></div>`;
  }).join('');

  renderPagination('itemPagination', filtered.length, itemPage, itemPerPage, (p) => { itemPage = p; renderItemList(); }, (pp) => { itemPerPage = pp; itemPage = 1; renderItemList(); });
}

// ═══════════════════════════════════════════
// 🛒 POS / SELL (Customer optional, no Walk-in, credit fields shown only when customer name entered)
// ═══════════════════════════════════════════
function renderPOSProducts() {
  const listEl = document.getElementById('sellProductList');
  if (!listEl) return;
  const search = (document.getElementById('searchProduct')?.value || '').toLowerCase();
  const branchFilter = getActiveBranchFilter();
  let filtered = allItems.filter(i => matchesBranchRecord(i, branchFilter));
  if (search) {
    filtered = filtered.filter(i =>
      (i.name || '').toLowerCase().includes(search) ||
      (i.category || '').toLowerCase().includes(search) ||
      (i.size || '').toLowerCase().includes(search) ||
      (i.color || '').toLowerCase().includes(search)
    );
  }
  if (filtered.length === 0) {
    listEl.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:20px; color:var(--text-muted);">${esc(t('ምንም ምርት የለም', 'No products found'))}</div>`;
    return;
  }

  listEl.innerHTML = filtered.sort((a, b) => a.name.localeCompare(b.name)).map(i => `
    <div class="product-card" onclick="window.addToCart('${i.id}')">
      <div>
        <div class="p-name">${esc(i.name)}</div>
        <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">${i.size ? `Size: ${esc(i.size)} • ` : ''}${i.color ? `${esc(i.color)} • ` : ''}Stock: ${i.stock ?? 0}</div>
      </div>
      <div class="p-price">${money(i.price)}</div>
    </div>
  `).join('');
}

function addToCart(id) {
  const item = allItems.find(x => x.id === id);
  if (!item) return;
  const existing = cart.find(c => c.id === id);
  if (existing) existing.qty++;
  else cart.push({ id, name: formatItemLabel(item), price: item.price, qty: 1 });
  renderCart();
}

function updateCartQty(i, delta) {
  const item = cart[i]; if (!item) return;
  const newQty = item.qty + delta;
  if (newQty <= 0) { cart.splice(i, 1); renderCart(); return; }
  item.qty = newQty;
  renderCart();
}

function removeFromCart(i) { cart.splice(i, 1); renderCart(); }
function clearCart() { cart = []; renderCart(); }

function onOrderCustomerChange() {
  const custVal = (document.getElementById('orderCustomer')?.value || '').trim();
  const creditBox = document.getElementById('orderCreditFields');
  if (!creditBox) return;
  if (custVal) {
    creditBox.style.display = 'block';
  } else {
    creditBox.style.display = 'none';
    const paidInp = document.getElementById('orderPaid');
    if (paidInp) paidInp.value = '';
  }
  updateUnpaidDisplay();
}

function renderCart() {
  const el = document.getElementById('cartList'); if (!el) return;
  if (cart.length === 0) {
    el.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:40px 0;">🛒 ${esc(t('ጋሪው ባዶ ነው', 'Cart is empty'))}</div>`;
    document.getElementById('cartTotal').textContent = '0.00 ETB';
    updateUnpaidDisplay();
    return;
  }
  let total = 0;
  el.innerHTML = cart.map((c, i) => {
    total += c.price * c.qty;
    return `<div class="cart-item"><div class="ci-info"><div class="ci-name">${esc(c.name)}</div><div class="ci-price">${money(c.price)} /pc</div></div><div class="ci-qty"><button onclick="window.updateCartQty(${i}, -1)">−</button><span>${c.qty}</span><button onclick="window.updateCartQty(${i}, 1)">+</button></div><div class="ci-total">${money(c.price * c.qty)}</div><div class="ci-del" onclick="window.removeFromCart(${i})">✕</div></div>`;
  }).join('');
  document.getElementById('cartTotal').textContent = money(total) + ' ETB';
  updateUnpaidDisplay();
}

function updateUnpaidDisplay() {
  const total = cart.reduce((s, c) => s + (c.price * c.qty), 0);
  const custVal = (document.getElementById('orderCustomer')?.value || '').trim();
  const paid = custVal ? (parseFloat(document.getElementById('orderPaid')?.value) || 0) : total;
  const unpaid = custVal ? Math.max(0, total - paid) : 0;
  const el = document.getElementById('unpaidDisplay');
  if (el) el.textContent = t(`📝 ያልተከፈለ (ዕዳ): ${money(unpaid)} ETB`, `📝 Unpaid: ${money(unpaid)} ETB`);
}

async function completeOrder() {
  const rawCustomer = (document.getElementById('orderCustomer')?.value || '').trim();
  const phone = (document.getElementById('orderPhone')?.value || '').trim();
  const orderDate = document.getElementById('orderDate')?.value;
  const paymentType = document.getElementById('orderPaymentType')?.value || 'cash';
  const activeGlobalBranch = getActiveBranchFilter();
  const branch = activeGlobalBranch !== 'all'
    ? activeGlobalBranch
    : (state.plan === 'pro' ? (document.getElementById('orderBranch')?.value || 'Main') : 'Main');

  if (!orderDate) return showToast(t('ቀን ያስፈልጋል', 'Date required'), 'error');
  if (cart.length === 0) return showToast(t('ጋሪው ባዶ ነው', 'Cart is empty'), 'error');

  const total = cart.reduce((s, c) => s + (c.price * c.qty), 0);

  // If no customer name entered: pass full total amount immediately
  let paid = total;
  let unpaid = 0;
  if (rawCustomer) {
    const rawPaid = parseFloat(document.getElementById('orderPaid')?.value);
    paid = isNaN(rawPaid) ? total : rawPaid;
    if (paid < 0) return showToast(t('የተከፈለ መጠን ትክክል አይደለም', 'Invalid paid amount'), 'error');
    if (paid > total) return showToast(t('የተከፈለው ከጠቅላላ መብለጥ አይችልም', 'Paid amount cannot exceed total'), 'error');
    unpaid = Math.max(0, total - paid);
  }

  try {
    // Only add/save customer record when there is unpaid debt
    if (rawCustomer && unpaid > 0.01) {
      await setDoc(
        doc(db, 'customers', state.tenantId + '_' + rawCustomer),
        { name: rawCustomer, phone, tenantId: state.tenantId, branch, createdAt: serverTimestamp() },
        { merge: true }
      );
    }

    const items = cart.map(c => ({ id: c.id, name: c.name, price: c.price, qty: c.qty, total: c.price * c.qty }));
    await addDoc(collection(db, 'sales'), {
      tenantId: state.tenantId,
      customer: rawCustomer || '',
      customerPhone: phone,
      date: orderDate,
      items,
      total,
      paidAmount: paid,
      unpaidAmount: unpaid,
      paymentType,
      branch,
      status: 'completed',
      createdAt: serverTimestamp()
    });

    for (const c of cart) {
      const prod = allItems.find(x => x.id === c.id);
      if (prod && typeof prod.stock === 'number') {
        await updateDoc(doc(db, 'products', prod.id), { stock: Math.max(0, prod.stock - c.qty) });
      }
    }

    showToast(t('✅ ሽያጭ ተመዝግቧል', '✅ Sale completed'));
    cart = [];
    renderCart();
    document.getElementById('orderCustomer').value = '';
    document.getElementById('orderPhone').value = '';
    document.getElementById('orderPaid').value = '';
    document.getElementById('orderDate').value = todayStr();
    document.getElementById('orderPaymentType').value = 'cash';
    onOrderCustomerChange();
  } catch (e) { showToast('❌ ' + e.message, 'error'); }
}

// ═══════════════════════════════════════════
// ⚡ QUICK SALE BY CATEGORY (End-of-Day Batch)
// ═══════════════════════════════════════════
function onQsCategoryChange() {
  renderQuickSaleCategoryView();
}

function renderQuickSaleCategoryView() {
  const wrap = document.getElementById('qsCategoryCards');
  if (!wrap) return;
  updateItemCategories();

  const bFilter = getActiveBranchFilter();
  const today = document.getElementById('qsDate')?.value || todayStr();
  const branchItems = allItems.filter(i => matchesBranchRecord(i, bFilter));
  const todaySales = allSales.filter(s => s.date === today && matchesBranchRecord(s, bFilter));

  const catMap = new Map();
  branchItems.forEach(item => {
    const cat = item.category || 'Other';
    if (!catMap.has(cat)) catMap.set(cat, { category: cat, stockQty: 0, itemCount: 0, todayAmount: 0 });
    const entry = catMap.get(cat);
    entry.stockQty += (Number(item.stock) || 0);
    entry.itemCount += 1;
  });

  todaySales.forEach(sale => {
    if (sale.quickCategory) {
      const cat = sale.quickCategory;
      if (!catMap.has(cat)) catMap.set(cat, { category: cat, stockQty: 0, itemCount: 0, todayAmount: 0 });
      catMap.get(cat).todayAmount += (Number(sale.paidAmount ?? sale.total) || 0);
    }
  });

  const rows = Array.from(catMap.values());
  if (rows.length === 0) {
    wrap.innerHTML = `<div style="grid-column:1/-1; text-align:center; color:var(--text-muted); padding:16px;">${esc(t('ምንም ምድብ አልተገኘም', 'No categories yet'))}</div>`;
    return;
  }

  wrap.innerHTML = rows.map(r => `
    <div onclick="window.selectQsCategoryCard('${escJs(r.category)}')" style="cursor:pointer; background:var(--card-bg); border:1px solid var(--border); border-left:4px solid #E6B928; border-radius:10px; padding:12px;">
      <div style="font-weight:800; font-size:13.5px; color:var(--text-main);">📁 ${esc(r.category)}</div>
      <div style="font-size:12px; color:var(--text-muted); margin-top:4px;">${esc(t('ክምችት', 'Stock'))}: <b>${r.stockQty}</b> (${r.itemCount} ${esc(t('ዕቃዎች', 'items'))})</div>
      <div style="font-size:13px; font-weight:800; color:var(--success); margin-top:4px;">${esc(t('የዛሬ ምድብ ሽያጭ', 'Today Cat. Sale'))}: ${money(r.todayAmount)} ETB</div>
    </div>
  `).join('');
}

window.selectQsCategoryCard = function(catName) {
  const sel = document.getElementById('qsCategorySelect');
  if (sel) {
    sel.value = catName;
    sel.focus();
  }
};

async function recordEndOfDayCategorySale() {
  const category = (document.getElementById('qsCategorySelect')?.value || '').trim();
  const amount = parseFloat(document.getElementById('qsTotalAmount')?.value);
  const paymentType = document.getElementById('qsPaymentType')?.value || 'cash';
  const saleDate = document.getElementById('qsDate')?.value || todayStr();
  const note = (document.getElementById('qsNote')?.value || '').trim();
  const activeBranch = getActiveBranchFilter();
  const branch = activeBranch !== 'all' ? activeBranch : 'Main';

  if (!category) return showToast(t('ምድብ ይምረጡ', 'Please select a category'), 'error');
  if (isNaN(amount) || amount <= 0) return showToast(t('ትክክል ያለ የገንዘብ መጠን ያስገቡ', 'Enter a valid amount'), 'error');
  if (!saleDate) return showToast(t('ቀን ያስፈልጋል', 'Date required'), 'error');

  try {
    await addDoc(collection(db, 'sales'), {
      tenantId: state.tenantId,
      customer: '',
      customerPhone: '',
      date: saleDate,
      quickCategory: category,
      note,
      items: [{ id: 'cat_' + category, name: `${category} (${t('የቀን ምድብ ሽያጭ', 'Category Summary')})`, price: amount, qty: 1, total: amount }],
      total: amount,
      paidAmount: amount,
      unpaidAmount: 0,
      paymentType,
      branch,
      quickSale: true,
      status: 'completed',
      createdAt: serverTimestamp()
    });

    showToast(t(`⚡ "${category}" የቀን ሽያጭ (${money(amount)} ETB) ተመዝግቧል`, `⚡ Recorded "${category}" (${money(amount)} ETB)`));
    if (document.getElementById('qsTotalAmount')) document.getElementById('qsTotalAmount').value = '';
    if (document.getElementById('qsNote')) document.getElementById('qsNote').value = '';
    renderQuickSaleCategoryView();
  } catch (e) {
    showToast('❌ ' + e.message, 'error');
  }
}

// ═══════════════════════════════════════════
// 📦 STOCK TAB (Low Stock by Category + All Stock by Category)
// ═══════════════════════════════════════════
function renderStockTab() {
  const lowWrap = document.getElementById('lowStockByCategoryContainer');
  const allWrap = document.getElementById('allStockByCategoryContainer');
  if (!lowWrap || !allWrap) return;

  const search = (document.getElementById('searchStock')?.value || '').toLowerCase().trim();
  const thresholdRaw = parseFloat(document.getElementById('lowStockThreshold')?.value);
  const threshold = isNaN(thresholdRaw) || thresholdRaw < 1 ? 5 : thresholdRaw;
  const branchFilter = getActiveBranchFilter();

  let items = allItems.filter(i => matchesBranchRecord(i, branchFilter));
  if (search) {
    items = items.filter(i =>
      (i.name || '').toLowerCase().includes(search) ||
      (i.category || '').toLowerCase().includes(search) ||
      (i.size || '').toLowerCase().includes(search) ||
      (i.color || '').toLowerCase().includes(search)
    );
  }

  const groupByCategory = (arr) => {
    const map = {};
    arr.forEach(item => {
      const cat = item.category || 'Other';
      if (!map[cat]) map[cat] = [];
      map[cat].push(item);
    });
    return map;
  };

  // 1. Low Stock by Category
  const lowItems = items.filter(i => (Number(i.stock) || 0) <= threshold);
  const lowGrouped = groupByCategory(lowItems);
  const lowCats = Object.keys(lowGrouped).sort();

  if (lowCats.length === 0) {
    lowWrap.innerHTML = `<div style="padding:14px; border-radius:10px; background:var(--bg); border:1px solid var(--border); color:var(--success); font-weight:700; font-size:13px;">✅ ${esc(t(`ከ ${threshold} በታች የሆነ Low Stock የለም`, `No low stock items (≤ ${threshold})`))}</div>`;
  } else {
    lowWrap.innerHTML = lowCats.map(cat => {
      const list = lowGrouped[cat].sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0));
      return `
        <div style="margin-bottom:12px; border:1px solid rgba(239,68,68,0.35); border-radius:10px; overflow:hidden; background:var(--card-bg);">
          <div style="padding:9px 12px; background:rgba(239,68,68,0.1); font-weight:800; font-size:13px; color:var(--danger); display:flex; justify-content:space-between;">
            <span>📁 ${esc(cat)}</span>
            <span>${list.length} ${esc(t('ዕቃዎች', 'items'))}</span>
          </div>
          ${list.map(i => `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:9px 12px; border-top:1px solid var(--border); font-size:13px;">
              <div>
                <b>${esc(i.name)}</b>
                <span style="color:var(--text-muted); font-size:11.5px;">${i.size ? ` • ${esc(i.size)}` : ''}${i.color ? ` • ${esc(i.color)}` : ''}</span>
              </div>
              <span style="font-weight:800; color:var(--danger);">${esc(t('ቀሪ', 'Stock'))}: ${Number(i.stock) || 0}</span>
            </div>
          `).join('')}
        </div>
      `;
    }).join('');
  }

  // 2. All Stock by Category
  const allGrouped = groupByCategory(items);
  const allCats = Object.keys(allGrouped).sort();
  if (allCats.length === 0) {
    allWrap.innerHTML = `<div style="padding:16px; text-align:center; color:var(--text-muted);">${esc(t('ምንም ክምችት የለም', 'No stock items'))}</div>`;
  } else {
    allWrap.innerHTML = allCats.map(cat => {
      const list = allGrouped[cat].sort((a, b) => a.name.localeCompare(b.name));
      const catQtySum = list.reduce((s, x) => s + (Number(x.stock) || 0), 0);
      return `
        <div style="margin-bottom:12px; border:1px solid var(--border); border-radius:10px; overflow:hidden; background:var(--card-bg);">
          <div style="padding:9px 12px; background:var(--bg); font-weight:800; font-size:13px; display:flex; justify-content:space-between;">
            <span>📁 ${esc(cat)}</span>
            <span style="color:var(--primary);">${esc(t('ጠቅላላ ክምችት', 'Total Stock'))}: ${catQtySum}</span>
          </div>
          ${list.map(i => {
            const qty = Number(i.stock) || 0;
            const isLow = qty <= threshold;
            return `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:9px 12px; border-top:1px solid var(--border); font-size:13px;">
                <div>
                  <span>${esc(i.name)}</span>
                  <span style="color:var(--text-muted); font-size:11.5px;">${i.size ? ` • ${esc(i.size)}` : ''}${i.color ? ` • ${esc(i.color)}` : ''}</span>
                </div>
                <span style="font-weight:700; color:${isLow ? 'var(--danger)' : 'var(--success)'};">${qty} (${money(i.price)} ETB)</span>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }).join('');
  }
}

// ═══════════════════════════════════════════
// 📜 SALES HISTORY
// ═══════════════════════════════════════════
function setOrderDateFilter(filter, btn) {
  orderDateFilter = filter;
  document.querySelectorAll('#orderDateChips .date-chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  const picker = document.getElementById('orderDatePicker');
  const dateInput = document.getElementById('orderFilterDate');
  const monthInput = document.getElementById('orderFilterMonth');
  if (filter === 'date') { picker.style.display = 'block'; dateInput.style.display = 'block'; monthInput.style.display = 'none'; }
  else if (filter === 'month') { picker.style.display = 'block'; dateInput.style.display = 'none'; monthInput.style.display = 'block'; }
  else { picker.style.display = 'none'; }
  ordersPage = 1;
  renderOrders();
}

function renderOrders() {
  const el = document.getElementById('ordersList');
  if (!el) return;
  const search = (document.getElementById('searchOrders')?.value || '').toLowerCase();
  let filtered = [...allSales];
  const activeB = getActiveBranchFilter();
  const branchFilter = activeB !== 'all' ? activeB : (state.plan === 'pro' ? (document.getElementById('orderBranchFilter')?.value || 'all') : 'all');
  if (branchFilter !== 'all') filtered = filtered.filter(o => matchesBranchRecord(o, branchFilter));
  if (orderDateFilter === 'recent') {
    const today = todayStr();
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];
    filtered = filtered.filter(o => o.date === today || o.date === yesterdayStr);
  } else if (orderDateFilter === 'date') {
    const d = document.getElementById('orderFilterDate').value;
    if (d) filtered = filtered.filter(o => o.date === d);
  } else if (orderDateFilter === 'month') {
    const m = document.getElementById('orderFilterMonth').value;
    if (m) filtered = filtered.filter(o => (o.date || '').startsWith(m));
  }
  if (search) {
    filtered = filtered.filter(o =>
      (o.customer || '').toLowerCase().includes(search) ||
      (o.quickCategory || '').toLowerCase().includes(search) ||
      (o.items || []).some(i => (i.name || '').toLowerCase().includes(search))
    );
  }

  if (filtered.length === 0) {
    el.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text-muted);">📜 ${esc(t('ምንም ሽያጭ የለም', 'No sales found'))}</div>`;
    renderPagination('ordersPagination', 0, ordersPage, ordersPerPage, (p) => { ordersPage = p; renderOrders(); }, (pp) => { ordersPerPage = pp; ordersPage = 1; renderOrders(); });
    return;
  }

  const totalPages = Math.ceil(filtered.length / ordersPerPage);
  if (ordersPage > totalPages) ordersPage = totalPages;
  const start = (ordersPage - 1) * ordersPerPage;
  const paginated = filtered.slice(start, start + ordersPerPage);

  el.innerHTML = paginated.map(o => {
    const itemsList = (o.items || []).map(i => `${esc(i.name)} × ${i.qty} = ${money(i.total)} ETB`).join('<br>');
    const unpaid = (o.unpaidAmount || 0);
    const custLabel = o.customer ? `👤 ${esc(o.customer)}` : (o.quickCategory ? `⚡ ${esc(o.quickCategory)}` : `💵 ${esc(t('ቀጥታ ሽያጭ', 'Direct Sale'))}`);
    return `<div class="order-card" style="border-left: 4px solid var(--primary);">
      <div class="order-card-header">
        <div><div class="order-card-customer">${custLabel}</div>${o.customerPhone ? `<div class="order-card-phone">📞 ${esc(o.customerPhone)}</div>` : ''}${o.branch ? `<div style="font-size:11px; color:var(--text-muted); margin-top:2px;">🏢 ${esc(o.branch)}</div>` : ''}</div>
        <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px;"><div class="order-card-pickup">📅 ${esc(o.date || '-')}</div></div>
      </div>
      <div class="order-card-items">${itemsList}${o.note ? `<br><small style="color:var(--text-muted);">📝 ${esc(o.note)}</small>` : ''}</div>
      <div class="order-card-footer">
        <div><span class="order-card-total">${esc(t('ጠቅላላ', 'Total'))}: ${money(o.total)} ETB</span><div style="margin-top:4px;"><span class="order-card-paid">✅ ${esc(t('የተከፈለ', 'Paid'))}: ${money(o.paidAmount || 0)}</span><span style="font-size:11px; color:var(--text-muted); margin-left:8px;">${o.paymentType === 'transfer' ? '🏦 Transfer' : '💵 Cash'}</span>${unpaid > 0.01 ? `<br><span class="order-card-unpaid">⚠️ ${esc(t('ዕዳ', 'Unpaid'))}: ${money(unpaid)}</span>` : ''}</div></div>
      </div>
    </div>`;
  }).join('');

  renderPagination('ordersPagination', filtered.length, ordersPage, ordersPerPage, (p) => { ordersPage = p; renderOrders(); }, (pp) => { ordersPerPage = pp; ordersPage = 1; renderOrders(); });
}

// ═══════════════════════════════════════════
// 👥 CUSTOMERS (Only customers with unpaid debt)
// ═══════════════════════════════════════════
function getCustomerStats(name) {
  const sales = allSales.filter(s => s.customer === name);
  const totalPaid = sales.reduce((s, x) => s + (x.paidAmount || 0), 0);
  const totalDebt = sales.reduce((s, x) => s + (x.unpaidAmount || 0), 0);
  return { sales, totalPaid, totalDebt, orderCount: sales.length };
}

function renderCustomersList() {
  const el = document.getElementById('customersListContainer');
  if (!el) return;
  updateCustomerDatalist();
  const search = (document.getElementById('searchCustomers')?.value || '').toLowerCase();
  const activeCustB = getActiveBranchFilter();
  const branchFilter = activeCustB !== 'all' ? activeCustB : (state.plan === 'pro' ? (document.getElementById('customerBranchFilter')?.value || 'all') : 'all');

  const map = {};
  allCustomers.forEach(c => { if (c.name) map[c.name] = { name: c.name, phone: c.phone || '', id: c.id }; });
  allSales.forEach(s => { if (s.customer && !map[s.customer]) map[s.customer] = { name: s.customer, phone: s.customerPhone || '', id: null }; });

  // Only customers with debt (> 0.01)
  let list = Object.values(map).filter(c => getCustomerStats(c.name).totalDebt > 0.01);
  if (branchFilter !== 'all') {
    list = list.filter(c => allSales.some(s => s.customer === c.name && matchesBranchRecord(s, branchFilter)));
  }
  if (search) list = list.filter(c => c.name.toLowerCase().includes(search));

  if (list.length === 0) {
    el.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text-muted);">👥 ${esc(t('ዕዳ ያለበት ደንበኛ የለም', 'No customers with debt'))}</div>`;
    renderPagination('customersPagination', 0, customersPage, customersPerPage, (p) => { customersPage = p; renderCustomersList(); }, (pp) => { customersPerPage = pp; customersPage = 1; renderCustomersList(); });
    return;
  }

  list.sort((a, b) => getCustomerStats(b.name).totalDebt - getCustomerStats(a.name).totalDebt);
  const totalPages = Math.ceil(list.length / customersPerPage);
  if (customersPage > totalPages) customersPage = totalPages;
  const start = (customersPage - 1) * customersPerPage;
  const paginated = list.slice(start, start + customersPerPage);

  el.innerHTML = paginated.map(c => {
    const stats = getCustomerStats(c.name);
    return `<div class="customer-card" onclick="window.showCustomerProfile('${escJs(c.name)}')"><div class="customer-row"><div class="customer-info"><div class="customer-name">👤 ${esc(c.name)}</div><div class="customer-meta">📞 ${esc(c.phone || '-')} | 🛒 ${stats.orderCount} ${esc(t('ሽያጭ', 'sales'))} | 💰 ${money(stats.totalPaid)} ${esc(t('የተከፈለ', 'paid'))}</div></div><div class="customer-debt-badge">⚠️ ${money(stats.totalDebt)}</div></div></div>`;
  }).join('');

  renderPagination('customersPagination', list.length, customersPage, customersPerPage, (p) => { customersPage = p; renderCustomersList(); }, (pp) => { customersPerPage = pp; customersPage = 1; renderCustomersList(); });
}

function showCustomerProfile(name) {
  currentCustomerName = name;
  const stats = getCustomerStats(name);
  const custData = allCustomers.find(c => c.name === name) || {};
  const ordersHtml = stats.sales.length === 0
    ? `<p style="text-align:center; color:var(--text-muted); padding:20px;">${esc(t('ምንም ግዢ የለም', 'No purchases'))}</p>`
    : [...stats.sales].sort((a, b) => new Date(b.date) - new Date(a.date)).map(o => {
      const unpaid = (o.unpaidAmount || 0);
      return `<div class="history-item"><div class="history-row"><span class="history-date">📅 ${esc(o.date)}</span><span class="history-amount" style="color:var(--primary);">${money(o.total)} ETB</span></div><div class="history-items">${(o.items || []).map(i => `${esc(i.name)} × ${i.qty}`).join(' • ')}</div><div class="history-badge"><span style="color:var(--success); font-weight:600;">✅ Paid: ${money(o.paidAmount || 0)}</span>${unpaid > 0.01 ? ` | <span style="color:var(--danger); font-weight:600;">⚠️ Debt: ${money(unpaid)}</span>` : ''}</div></div>`;
    }).join('');

  const bodyEl = document.getElementById('customerProfileBody');
  if (bodyEl) {
    bodyEl.innerHTML = `
      <div class="profile-header"><div class="profile-avatar">👤</div><div class="profile-name">${esc(name)}</div><div class="profile-phone">📞 ${esc(custData.phone || '-')}</div></div>
      <div class="profile-stats"><div class="profile-stat"><div class="label">${esc(t('ሽያጭ', 'Sales'))}</div><div class="value">${stats.orderCount}</div></div><div class="profile-stat paid"><div class="label">${esc(t('የተከፈለ', 'Paid'))}</div><div class="value">${money(stats.totalPaid)}</div></div><div class="profile-stat debt"><div class="label">${esc(t('ዕዳ', 'Debt'))}</div><div class="value">${money(stats.totalDebt)}</div></div></div>
      ${stats.totalDebt > 0.01 ? `
        <div class="payment-form">
          <h4>💰 ${esc(t('ክፍያ መዝግብ', 'Record Payment'))}</h4>
          <label class="field-label" style="margin-top:0;">💳 ${esc(t('የክፍያ ዘዴ', 'Payment Type'))}</label>
          <div class="payment-type-selector"><button type="button" class="payment-type-btn active" id="payTypeCash" onclick="window.setPaymentType('cash')">💵 Cash</button><button type="button" class="payment-type-btn" id="payTypeTransfer" onclick="window.setPaymentType('transfer')">🏦 Transfer</button></div>
          <input type="hidden" id="paymentType" value="cash">
          <label class="field-label">${esc(t('መጠን (ETB) *', 'Amount (ETB) *'))}</label>
          <input type="number" id="paymentAmount" placeholder="0.00" step="any" max="${stats.totalDebt}">
          <label class="field-label">${esc(t('ቀን', 'Date'))}</label>
          <input type="date" id="paymentDate" value="${todayStr()}">
          <button class="btn btn-success" onclick="window.recordPayment('${escJs(name)}')" style="margin-top:12px;">💾 ${esc(t('ክፍያ አስቀምጥ', 'Record Payment'))}</button>
        </div>
      ` : ''}
      <div class="history-section"><h4>📜 ${esc(t('የግዢ ታሪክ', 'Purchase History'))}</h4>${ordersHtml}</div>
      <div style="display:flex; gap:8px; margin-top:16px;"><button class="btn btn-outline" onclick="window.editCustomer('${escJs(name)}')" style="margin-top:0;">✏️ ${esc(t('አስተካክል', 'Edit'))}</button><button class="btn btn-danger" onclick="window.deleteCustomer('${escJs(name)}')" style="margin-top:0;">🗑️ ${esc(t('ሰርዝ', 'Delete'))}</button></div>
    `;
  }
  document.getElementById(PROFILE_MODAL_ID)?.classList.add('open');
}

function closeCustomerProfile() {
  document.getElementById(PROFILE_MODAL_ID)?.classList.remove('open');
  currentCustomerName = null;
}

function setPaymentType(type) {
  document.getElementById('paymentType').value = type;
  document.getElementById('payTypeCash').classList.toggle('active', type === 'cash');
  document.getElementById('payTypeTransfer').classList.toggle('active', type === 'transfer');
}

function recordPayment(name) {
  const amount = parseFloat(document.getElementById('paymentAmount').value);
  const date = document.getElementById('paymentDate').value;
  const paymentType = document.getElementById('paymentType').value;
  if (isNaN(amount) || amount <= 0) return showToast(t('ትክክል ያለው ዋጋ ያስፈልጋል', 'Valid amount required'), 'error');
  if (!date) return showToast(t('ቀን ያስፈልጋል', 'Date required'), 'error');
  const stats = getCustomerStats(name);
  if (amount > stats.totalDebt) return showToast(t('ከዕዳ መጠን መብለጥ አይችልም', 'Cannot exceed debt amount'), 'error');

  (async () => {
    try {
      let remaining = amount;
      const unpaidOrders = [...stats.sales].filter(o => (o.unpaidAmount || 0) > 0.01).sort((a, b) => new Date(a.date) - new Date(b.date));
      for (const order of unpaidOrders) {
        if (remaining <= 0) break;
        const toPay = Math.min(remaining, order.unpaidAmount);
        await updateDoc(doc(db, 'sales', order.id), { paidAmount: (order.paidAmount || 0) + toPay, unpaidAmount: order.unpaidAmount - toPay });
        remaining -= toPay;
      }
      await addDoc(collection(db, 'payments'), { tenantId: state.tenantId, customer: name, amount, date, paymentType, createdAt: serverTimestamp() });
      showToast(t(`✅ ${money(amount)} ETB ተከፍሏል`, `✅ Paid ${money(amount)} ETB`));
      closeCustomerProfile();
      setTimeout(() => showCustomerProfile(name), 300);
    } catch (e) { showToast('❌ ' + e.message, 'error'); }
  })();
}

function editCustomer(name) {
  const cust = allCustomers.find(c => c.name === name) || { name, phone: '' };
  editingCustomerName = name;
  document.getElementById('editCustName').value = cust.name;
  document.getElementById('editCustPhone').value = cust.phone || '';
  closeCustomerProfile();
  document.getElementById(EDIT_CUSTOMER_MODAL_ID)?.classList.add('open');
}

function closeEditCustomerModal() {
  document.getElementById(EDIT_CUSTOMER_MODAL_ID)?.classList.remove('open');
  editingCustomerName = null;
}

async function saveEditedCustomer() {
  const name = document.getElementById('editCustName').value.trim();
  const phone = document.getElementById('editCustPhone').value.trim();
  if (!name) return showToast(t('ስም ያስፈልጋል', 'Name required'), 'error');
  try {
    if (editingCustomerName) {
      await setDoc(doc(db, 'customers', state.tenantId + '_' + name), { name, phone, tenantId: state.tenantId, updatedAt: serverTimestamp() }, { merge: true });
      if (editingCustomerName !== name) {
        const orders = allSales.filter(s => s.customer === editingCustomerName);
        for (const o of orders) await updateDoc(doc(db, 'sales', o.id), { customer: name, customerPhone: phone });
      } else {
        const orders = allSales.filter(s => s.customer === name);
        for (const o of orders) if (o.customerPhone !== phone) await updateDoc(doc(db, 'sales', o.id), { customerPhone: phone });
      }
    }
    showToast(t('✅ ተሻሽሏል', '✅ Updated'));
    closeEditCustomerModal();
  } catch (e) { showToast('❌ ' + e.message, 'error'); }
}

async function deleteCustomer(name) {
  if (!confirm(t(`"${name}" ን ማጥፋት? (Sales አይጠፉም)`, `Delete "${name}"? (Sales stay)`))) return;
  try {
    await deleteDoc(doc(db, 'customers', state.tenantId + '_' + name));
    showToast(t('✅ ተጠፍቷል', '✅ Deleted'));
    closeCustomerProfile();
  } catch (e) { showToast('❌ Error', 'error'); }
}

// ═══════════════════════════════════════════
// 💸 EXPENSES & 📊 REPORTS & ⚙️ SETTINGS
// ═══════════════════════════════════════════
async function addExpense() {
  const category = document.getElementById('expCategory').value.trim();
  const amount = parseFloat(document.getElementById('expAmount').value);
  const date = document.getElementById('expDate').value;
  const note = document.getElementById('expNote').value.trim();
  const activeB = getActiveBranchFilter();
  const branch = activeB !== 'all' ? activeB : (state.plan === 'pro' ? (document.getElementById('expBranch')?.value || 'Main') : 'Main');
  if (!category) return showToast(t('ምድብ ያስፈልጋል', 'Category required'), 'error');
  if (isNaN(amount) || amount <= 0) return showToast(t('ትክክል ያለው ዋጋ ያስፈልጋል', 'Valid amount required'), 'error');
  if (!date) return showToast(t('ቀን ያስፈልጋል', 'Date required'), 'error');
  try {
    await addDoc(collection(db, 'expenses'), { tenantId: state.tenantId, category, amount, date, note, branch, createdAt: serverTimestamp() });
    document.getElementById('expCategory').value = '';
    document.getElementById('expAmount').value = '';
    document.getElementById('expNote').value = '';
    document.getElementById('expDate').value = todayStr();
    showToast(t('✅ ወጪ ተመዝግቧል', '✅ Expense saved'));
  } catch (e) { showToast('❌ ' + e.message, 'error'); }
}

function setExpenseDateFilter(filter, btn) {
  expenseDateFilter = filter;
  document.querySelectorAll('#expenseDateChips .date-chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  const picker = document.getElementById('expenseDatePicker');
  const dateInput = document.getElementById('expenseFilterDate');
  const monthInput = document.getElementById('expenseFilterMonth');
  if (filter === 'date') { picker.style.display = 'block'; dateInput.style.display = 'block'; monthInput.style.display = 'none'; }
  else if (filter === 'month') { picker.style.display = 'block'; dateInput.style.display = 'none'; monthInput.style.display = 'block'; }
  else { picker.style.display = 'none'; }
  expensesPage = 1;
  renderExpenses();
}

async function deleteExpense(id) {
  if (!confirm(t('ወጪውን ማጥፋት?', 'Delete expense?'))) return;
  try { await deleteDoc(doc(db, 'expenses', id)); showToast(t('✅ ተጠፍቷል', '✅ Deleted')); } catch (e) { showToast('❌ Error', 'error'); }
}

function renderExpenses() {
  const el = document.getElementById('expenseList');
  if (!el) return;
  const search = (document.getElementById('searchExpense')?.value || '').toLowerCase();
  const bFilter = getActiveBranchFilter();
  let filtered = allExpenses.filter(e => matchesBranchRecord(e, bFilter));
  if (expenseDateFilter === 'recent') {
    const today = todayStr();
    filtered = filtered.filter(e => e.date === today);
  } else if (expenseDateFilter === 'date') {
    const d = document.getElementById('expenseFilterDate').value;
    if (d) filtered = filtered.filter(e => e.date === d);
  } else if (expenseDateFilter === 'month') {
    const m = document.getElementById('expenseFilterMonth').value;
    if (m) filtered = filtered.filter(e => (e.date || '').startsWith(m));
  }
  if (search) filtered = filtered.filter(e => (e.category || '').toLowerCase().includes(search) || (e.note || '').toLowerCase().includes(search));
  filtered.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

  const filteredTotal = filtered.reduce((s, e) => s + (e.amount || 0), 0);
  const allTotal = allExpenses.filter(e => matchesBranchRecord(e, bFilter)).reduce((s, e) => s + (e.amount || 0), 0);
  if (document.getElementById('expMonthTotal')) document.getElementById('expMonthTotal').textContent = money(filteredTotal);
  if (document.getElementById('expAllTotal')) document.getElementById('expAllTotal').textContent = money(allTotal);

  if (filtered.length === 0) {
    el.innerHTML = `<div style="text-align:center; padding:30px; color:var(--text-muted);">💸 ${esc(t('ምንም ወጪ የለም', 'No expenses found'))}</div>`;
    renderPagination('expensesPagination', 0, expensesPage, expensesPerPage, (p) => { expensesPage = p; renderExpenses(); }, (pp) => { expensesPerPage = pp; expensesPage = 1; renderExpenses(); });
    return;
  }

  const totalPages = Math.ceil(filtered.length / expensesPerPage);
  if (expensesPage > totalPages) expensesPage = totalPages;
  const start = (expensesPage - 1) * expensesPerPage;
  const paginated = filtered.slice(start, start + expensesPerPage);

  el.innerHTML = paginated.map(e => `<div style="display:flex; justify-content:space-between; align-items:center; padding:12px; border-bottom:1px solid var(--border); gap:12px;"><div style="flex:1; min-width:0;"><div style="font-weight:600; font-size:13px; color:var(--text-main);">${esc(e.category)}</div><div style="font-size:11.5px; color:var(--text-muted); margin-top:2px;">📅 ${esc(e.date)}${e.note ? ' • 📝 ' + esc(e.note) : ''}${e.branch && state.plan === 'pro' ? ` • 🏢 ${esc(e.branch)}` : ''}</div></div><div style="font-weight:800; font-size:14px; color:var(--danger); white-space:nowrap;">${money(e.amount)} ETB</div><button onclick="window.deleteExpense('${e.id}')" style="background:rgba(239,68,68,0.1); color:var(--danger); padding:4px 8px; border-radius:6px; border:none; cursor:pointer;">🗑️</button></div>`).join('');

  renderPagination('expensesPagination', filtered.length, expensesPage, expensesPerPage, (p) => { expensesPage = p; renderExpenses(); }, (pp) => { expensesPerPage = pp; expensesPage = 1; renderExpenses(); });
}

function setReportType(type, btn) {
  reportType = type;
  document.querySelectorAll('.report-type-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  const dateInput = document.getElementById('reportDate');
  const monthInput = document.getElementById('reportMonth');
  const yearInput = document.getElementById('reportYear');
  if (type === 'daily') { dateInput.style.display = 'block'; monthInput.style.display = 'none'; yearInput.style.display = 'none'; }
  else if (type === 'monthly') { dateInput.style.display = 'none'; monthInput.style.display = 'block'; yearInput.style.display = 'none'; }
  else { dateInput.style.display = 'none'; monthInput.style.display = 'none'; yearInput.style.display = 'block'; }
  renderReports();
}

function renderReports() {
  if (!document.getElementById('repRevenue')) return;
  let prefix = todayStr(); let label = t('ዕለታዊ', 'Daily');
  if (reportType === 'daily') { prefix = document.getElementById('reportDate').value || todayStr(); label = `${t('ዕለታዊ', 'Daily')} (${prefix})`; }
  else if (reportType === 'monthly') { prefix = document.getElementById('reportMonth').value || thisMonthStr(); label = `${t('ወርሃዊ', 'Monthly')} (${prefix})`; }
  else { prefix = document.getElementById('reportYear').value || thisYearStr(); label = `${t('ዓመታዊ', 'Yearly')} (${prefix})`; }

  const activeRepB = getActiveBranchFilter();
  const branchFilter = activeRepB !== 'all' ? activeRepB : (state.plan === 'pro' ? (document.getElementById('reportBranch')?.value || 'all') : 'all');
  let periodSales = allSales.filter(o => (o.date || '').startsWith(prefix));
  let periodExpenses = allExpenses.filter(e => (e.date || '').startsWith(prefix));
  if (branchFilter !== 'all') { periodSales = periodSales.filter(o => matchesBranchRecord(o, branchFilter)); periodExpenses = periodExpenses.filter(e => matchesBranchRecord(e, branchFilter)); }

  const revenue = periodSales.reduce((s, o) => s + (o.paidAmount || 0), 0);
  const expenses = periodExpenses.reduce((s, e) => s + (e.amount || 0), 0);
  const unpaid = periodSales.reduce((s, o) => s + (o.unpaidAmount || 0), 0);
  const profit = revenue - expenses;
  const cashTotal = periodSales.filter(o => (o.paymentType || 'cash') === 'cash').reduce((s, o) => s + (o.paidAmount || 0), 0);
  const transferTotal = periodSales.filter(o => o.paymentType === 'transfer').reduce((s, o) => s + (o.paidAmount || 0), 0);

  document.getElementById('repRevenue').textContent = money(revenue);
  document.getElementById('repExpenses').textContent = money(expenses);
  document.getElementById('repProfit').textContent = money(profit);
  document.getElementById('repUnpaid').textContent = money(unpaid);
  document.getElementById('repCash').textContent = money(cashTotal) + ' ETB';
  document.getElementById('repTransfer').textContent = money(transferTotal) + ' ETB';
  document.getElementById('reportHeader').textContent = label;
}

async function saveSettings() {
  const name = document.getElementById('settingBizName').value.trim();
  const phone = document.getElementById('settingBizPhone').value.trim();
  try {
    await updateDoc(doc(db, 'tenants', state.tenantId), { name, phone });
    const hdr = document.getElementById('hdrBusinessName');
    if (hdr && name) hdr.textContent = name;
    showToast(t('✅ ተቀምጧል', '✅ Saved'));
  } catch (e) { showToast('❌ ' + e.message, 'error'); }
}

// ═══════════════════════════════════════════
// 🔢 PAGINATION
// ═══════════════════════════════════════════
function renderPagination(containerId, totalItems, currentPage, perPage, onPageChange, onPerPageChange) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  el.innerHTML = `<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; justify-content:center; margin-top:12px;"><span style="font-size:12px; color:var(--text-muted);">${esc(t('አሳይ', 'Show'))}</span><select onchange="(${onPerPageChange.toString()})(parseInt(this.value))" style="width:auto; padding:4px 8px; font-size:12px; border-radius:6px;">${[10, 25, 50].map(n => `<option value="${n}" ${n === perPage ? 'selected' : ''}>${n}</option>`).join('')}</select><span style="font-size:12px; color:var(--text-muted);">| ${totalItems} ${esc(t('ጠቅላላ', 'total'))} | ${esc(t('ገጽ', 'Page'))} ${currentPage}/${totalPages}</span><button onclick="(${onPageChange.toString()})(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''} style="padding:4px 10px; font-size:12px; border-radius:6px; border:1px solid var(--border); background:var(--card-bg); color:var(--text-main); cursor:pointer;">← ${esc(t('ቀዳሚ', 'Prev'))}</button><button onclick="(${onPageChange.toString()})(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''} style="padding:4px 10px; font-size:12px; border-radius:6px; border:1px solid var(--border); background:var(--card-bg); color:var(--text-main); cursor:pointer;">${esc(t('ቀጣይ', 'Next'))} →</button></div>`;
}
