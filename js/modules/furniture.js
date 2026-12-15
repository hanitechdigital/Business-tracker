// js/modules/furniture.js
import { db } from '../firebase.js';
import {
  collection,
  addDoc,
  query,
  where,
  serverTimestamp,
  doc,
  updateDoc,
  setDoc,
  deleteDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";
import { state, esc, escJs, money, todayStr, thisMonthStr, thisYearStr, showToast } from '../core.js';

// ═══════════════════════════════════════════
// 🌐 LOCAL STATE (የዚህ ሞጁል ብቻ)
// ═══════════════════════════════════════════
let allItems = [];
let allSales = [];
let allExpenses = [];
let allPayments = [];
let allCustomers = [];
let cart = [];

let editingItemId = null;
let editingCustomerName = null;
let currentCustomerName = null;
let editingSaleId = null;
let saleMode = 'sale'; // 'sale' (ready-made) | 'order'
let furnLang = 'am'; // 'am' | 'en'

let itemPage = 1, ordersPage = 1, customersPage = 1, expensesPage = 1;
let itemPerPage = 10, ordersPerPage = 10, customersPerPage = 10, expensesPerPage = 10;

let openCategories = new Set();
let orderDateFilter = 'recent';
let orderStatusFilter = 'all'; // 'all' | 'ordered' | 'delivered'
let expenseDateFilter = 'recent';
let reportType = 'daily';

let unsubItems = null, unsubSales = null, unsubExpenses = null, unsubPayments = null, unsubCustomers = null;
let langObserver = null;

const ITEM_MODAL_ID = 'furnitureItemModal';
const PROFILE_MODAL_ID = 'customerProfileModal';
const EDIT_CUSTOMER_MODAL_ID = 'editCustomerModal';
const EDIT_SALE_MODAL_ID = 'editSaleModal';

// ═══════════════════════════════════════════
// 🌍 BILINGUAL DICTIONARY (AM / EN)
// ═══════════════════════════════════════════
const I18N = {
  am: {
    moduleName: 'የቤት ዕቃ እና የእንጨት ሥራ',
    navHome: 'መነሻ',
    navSell: 'ሽያጭ',
    navSales: 'ሽያጭ እና ትዕዛዝ',
    navCustomers: 'ደንበኞች',
    navMore: 'ተጨማሪ',
    navFurniture: 'ዕቃ እና ክምችት',
    navExpenses: 'ወጪዎች',
    navReports: 'ሪፖርት',
    todaySummary: '📅 የዛሬ ማጠቃለያ',
    salesLabel: 'ሽያጭ',
    expensesLabel: 'ወጪ',
    profitLabel: 'ትርፍ',
    quickActions: '⚡ ፈጣን እርምጃዎች',
    qaNewSaleOrder: 'አዲስ ሽያጭ / ትዕዛዝ',
    qaFurniture: 'የቤት ዕቃ እና ክምችት',
    qaSalesOrders: 'ሽያጭ እና ትዕዛዞች',
    qaCustomers: 'ደንበኞች',
    qaExpenses: 'ወጪዎች',
    qaReports: 'ሪፖርቶች',
    furnTitle: '🛋️ የቤት ዕቃ እና የእንጨት ሥራ',
    addItemBtn: '➕ ዕቃ ጨምር',
    searchFurnPh: '🔍 የዕቃ ስም፣ ቁሳቁስ፣ ምድብ ፈልግ...',
    noFurnItems: 'ምንም የቤት/የቢሮ ዕቃ ወይም የእንጨት ሥራ የለም',
    stockLbl: 'ክምችት',
    totalQtyLbl: 'ጠቅላላ ብዛት (Total Quantity)',
    stockValueLbl: 'ጠቅላላ የክምችት ዋጋ (Stock Value)',
    modeSale: '🏷️ ሽያጭ (Ready-made)',
    modeOrder: '🛠️ ትዕዛዝ (Order)',
    customerLbl: '👤 ደንበኛ ስም *',
    customerPh: 'የደንበኛ ስም ያስገቡ *',
    phoneLbl: '📞 ስልክ ቁጥር',
    phonePh: '+251...',
    jobNoteLbl: '🪵 የትዕዛዝ / የማድረሻ ማስታወሻ',
    jobNotePh: 'ለምሳሌ፡ ልዩ መጠን፣ ቀለም፣ ዝርዝር...',
    dateLbl: '📅 ቀን *',
    deliveryDateLbl: '🚚 የማስረከቢያ ቀን (Delivery Date) *',
    payTypeLbl: '💳 የክፍያ ዘዴ',
    cashOpt: '💵 ጥሬ ገንዘብ (Cash)',
    transferOpt: '🏦 ባንክ ማስተላለፍ (Transfer)',
    totalLbl: 'ጠቅላላ ድምር:',
    advancePaidLbl: '💰 የተከፈለ / ቅድመ ክፍያ',
    balanceLbl: '📝 ቀሪ ገንዘብ / ዕዳ',
    completeSaleBtn: '💸 ሽያጭ አጠናቅቅ',
    completeOrderBtn: '🛠️ ትዕዛዝ መዝግብ',
    clearBtn: '🗑️ አጽዳ',
    cartEmpty: '🛒 ጋሪው ባዶ ነው',
    searchProductPh: '🔍 ሶፋ፣ አልጋ፣ ጠረጴዛ፣ ቁም ሳጥን ፈልግ...',
    noProducts: 'ምንም ዕቃ የለም',
    ordersTitle: '📜 የሽያጭ እና የትዕዛዝ ታሪክ',
    searchOrdersPh: '🔍 ደንበኛ ወይም ማስታወሻ ፈልግ...',
    recentChip: 'የቅርብ ጊዜ',
    dateChip: 'በቀን',
    monthChip: 'በወር',
    allChip: 'ሁሉም',
    statusAllChip: 'ሁሉም ሁኔታ',
    statusOrderedChip: '⏳ በትዕዛዝ ላይ (Ordered)',
    statusDeliveredChip: '✅ የደረሰ (Delivered)',
    statusOrderedBadge: '⏳ በትዕዛዝ ላይ (Ordered)',
    statusDeliveredBadge: '✅ ተረክቧል (Delivered)',
    markDeliveredBtn: '🚚 ተረክቧል በል (Deliver)',
    markOrderedBtn: '↩️ ወደ Order መልስ',
    orderStatusLbl: '📦 የትዕዛዝ ሁኔታ (Status)',
    noOrders: '📜 ምንም ሽያጭ ወይም ትዕዛዝ የለም',
    paidLbl: 'ተከፍሏል',
    unpaidBadge: 'ቀሪ ዕዳ',
    editSaleTitle: '✏️ ሽያጭ / ትዕዛዝ አስተካክል',
    paidAmountInputLbl: '💰 የተከፈለ ገንዘብ (Paid Amount)',
    customersTitle: '👥 ደንበኞች (ትዕዛዝ እና ዕዳ ያላቸው)',
    totalBalanceLbl: 'ጠቅላላ ቀሪ ዕዳ (Total Balance)',
    searchCustPh: '🔍 ደንበኛ ፈልግ...',
    noCustomers: '👥 ትዕዛዝ ወይም ዕዳ ያለው ደንበኛ የለም',
    salesCountLbl: 'ግዢዎች',
    paidShortLbl: 'ተከፍሏል',
    expensesTitle: '💸 ወጪዎች',
    addExpenseTitle: '➕ ወጪ መዝግብ',
    expCatLbl: '📁 ምድብ *',
    expCatPh: 'ለምሳሌ፡ 🏠 ኪራይ፣ 🪵 እንጨት እና ኤምዲኤፍ',
    expAmtLbl: '💰 መጠን (ETB) *',
    expNoteLbl: '📝 ማስታወሻ',
    expNotePh: 'ተጨማሪ ዝርዝር...',
    saveExpenseBtn: '💾 ወጪ አስቀምጥ',
    recentExpensesTitle: '📋 የቅርብ ጊዜ ወጪዎች',
    searchExpPh: '🔍 ወጪ ፈልግ...',
    noExpenses: '💸 ምንም ወጪ የለም',
    filteredTodayLbl: 'የተመረጠ / ዛሬ',
    allTimeLbl: 'በአጠቃላይ',
    reportsTitle: '📊 ሪፖርቶች',
    dailyTab: '📅 ዕለታዊ',
    monthlyTab: '📆 ወርሃዊ',
    yearlyTab: '📊 ዓመታዊ',
    dailyLbl: 'ዕለታዊ',
    monthlyLbl: 'ወርሃዊ',
    yearlyLbl: 'ዓመታዊ',
    revenueLbl: 'ገቢ',
    profitCardLbl: 'ትርፍ',
    unpaidCardLbl: 'ቀሪ ዕዳ / ባላንስ',
    cashCardLbl: '💵 ጥሬ ገንዘብ',
    transferCardLbl: '🏦 ማስተላለፍ',
    settingsTitle: '⚙️ ቅንብሮች',
    bizNameLbl: '🏢 የድርጅት ስም',
    bizNamePh: 'የድርጅት ስም',
    saveSettingsBtn: '💾 ቅንብር አስቀምጥ',
    langCardTitle: '🌐 ቋንቋ (Language)',
    themeCardTitle: '🎨 ገጽታ (Theme)',
    lightBtn: '☀️ ብርሃን (Light)',
    darkBtn: '🌙 ጨለማ (Dark)',
    accountCardTitle: '🚪 መለያ (Account)',
    signOutBtn: 'ውጣ (Sign Out)',
    modalAddFurn: '➕ የቤት ዕቃ / የእንጨት ሥራ ጨምር',
    modalEditFurn: '✏️ የቤት ዕቃ / የእንጨት ሥራ አስተካክል',
    modalCatLbl: '📁 ምድብ (Category) *',
    modalCatPh: 'ለምሳሌ፡ ሳሎን እና ሶፋ፣ መኝታ ቤት፣ የቢሮ',
    modalNameLbl: '🛋️ የዕቃ / የሥራ ስም *',
    modalNamePh: 'ለምሳሌ፡ ኤል-ሼፕ ሶፋ / አልጋ / የቢሮ ጠረጴዛ',
    modalSpecLbl: '🪵 ቁሳቁስ / ዓይነት',
    modalSpecPh: 'ለምሳሌ፡ ዝግጁ (Ready Stock)፣ ትዕዛዝ (Custom Order)',
    modalPriceLbl: '💰 ዋጋ (ETB) *',
    modalStockLbl: '📦 የክምችት ብዛት',
    saveBtn: '💾 አስቀምጥ',
    updateBtn: '💾 አዘምን',
    profileTitle: '👤 የደንበኛ መገለጫ (Profile)',
    recordPayTitle: '💰 ክፍያ መዝግብ',
    amountLbl: 'መጠን (ETB) *',
    recordPayBtn: '💾 ክፍያ አስቀምጥ',
    purchaseHistTitle: '📜 የግዢ እና የትዕዛዝ ታሪክ',
    noPurchaseHist: 'ምንም ግዢ ወይም ትዕዛዝ የለም',
    editBtn: '✏️ አስተካክል',
    deleteBtn: '🗑️ ሰርዝ',
    editCustTitle: '✏️ ደንበኛ አስተካክል',
    saveChangesBtn: '💾 ለውጦችን አስቀምጥ',
    showLbl: 'አሳይ',
    totalLblShort: 'ጠቅላላ',
    pageLbl: 'ገጽ',
    ofLbl: 'ከ',
    prevBtn: '← ቀዳሚ',
    nextBtn: 'ቀጣይ →'
  },
  en: {
    moduleName: 'Furniture & Woodwork',
    navHome: 'Home',
    navSell: 'Sell',
    navSales: 'Sales',
    navCustomers: 'Customers',
    navMore: 'More',
    navFurniture: 'Furniture',
    navExpenses: 'Expenses',
    navReports: 'Reports',
    todaySummary: "📅 Today's Summary",
    salesLabel: 'Sales',
    expensesLabel: 'Expenses',
    profitLabel: 'Profit',
    quickActions: '⚡ Quick Actions',
    qaNewSaleOrder: 'New Sale / Order',
    qaFurniture: 'Furniture & Stock',
    qaSalesOrders: 'Sales & Orders',
    qaCustomers: 'Customers',
    qaExpenses: 'Expenses',
    qaReports: 'Reports',
    furnTitle: '🛋️ Furniture & Woodwork',
    addItemBtn: '➕ Add Item',
    searchFurnPh: '🔍 Search furniture, material, category...',
    noFurnItems: 'No furniture or woodwork items found',
    stockLbl: 'Stock',
    totalQtyLbl: 'Total Quantity',
    stockValueLbl: 'Stock Value',
    modeSale: '🏷️ Sale (Ready-made)',
    modeOrder: '🛠️ Order',
    customerLbl: '👤 Customer *',
    customerPh: 'Customer name *',
    phoneLbl: '📞 Phone',
    phonePh: '+251...',
    jobNoteLbl: '🪵 Order / Specification Note',
    jobNotePh: 'e.g. Custom size, color, details...',
    dateLbl: '📅 Date *',
    deliveryDateLbl: '🚚 Delivery Date *',
    payTypeLbl: '💳 Payment Type',
    cashOpt: '💵 Cash',
    transferOpt: '🏦 Transfer',
    totalLbl: 'Total:',
    advancePaidLbl: '💰 Advance / Paid Amount',
    balanceLbl: '📝 Balance / Unpaid',
    completeSaleBtn: '💸 Complete Sale',
    completeOrderBtn: '🛠️ Save Order',
    clearBtn: '🗑️ Clear',
    cartEmpty: '🛒 Cart is empty',
    searchProductPh: '🔍 Search sofa, bed, table, cabinet...',
    noProducts: 'No items found',
    ordersTitle: '📜 Sales & Orders',
    searchOrdersPh: '🔍 Search customer or note...',
    recentChip: 'Recent',
    dateChip: 'Date',
    monthChip: 'Month',
    allChip: 'All',
    statusAllChip: 'All Status',
    statusOrderedChip: '⏳ Ordered',
    statusDeliveredChip: '✅ Delivered',
    statusOrderedBadge: '⏳ Ordered',
    statusDeliveredBadge: '✅ Delivered',
    markDeliveredBtn: '🚚 Mark Delivered',
    markOrderedBtn: '↩️ Set Ordered',
    orderStatusLbl: '📦 Order Status',
    noOrders: '📜 No sales or orders found',
    paidLbl: 'Paid',
    unpaidBadge: 'Balance',
    editSaleTitle: '✏️ Edit Sale / Order',
    paidAmountInputLbl: '💰 Paid Amount',
    customersTitle: '👥 Customers (Orders & Balances)',
    totalBalanceLbl: 'Total Balance',
    searchCustPh: '🔍 Search customer...',
    noCustomers: '👥 No customers with orders or balances',
    salesCountLbl: 'orders',
    paidShortLbl: 'paid',
    expensesTitle: '💸 Expenses',
    addExpenseTitle: '➕ Add Expense',
    expCatLbl: '📁 Category *',
    expCatPh: 'e.g. 🏠 Rent, 🪵 Timber & MDF',
    expAmtLbl: '💰 Amount (ETB) *',
    expNoteLbl: '📝 Note',
    expNotePh: 'Additional details...',
    saveExpenseBtn: '💾 Save Expense',
    recentExpensesTitle: '📋 Recent Expenses',
    searchExpPh: '🔍 Search...',
    noExpenses: '💸 No expenses found',
    filteredTodayLbl: 'Filtered / Today',
    allTimeLbl: 'All Time',
    reportsTitle: '📊 Reports',
    dailyTab: '📅 Daily',
    monthlyTab: '📆 Monthly',
    yearlyTab: '📊 Yearly',
    dailyLbl: 'Daily',
    monthlyLbl: 'Monthly',
    yearlyLbl: 'Yearly',
    revenueLbl: 'Revenue',
    profitCardLbl: 'Profit',
    unpaidCardLbl: 'Unpaid / Balance',
    cashCardLbl: '💵 Cash',
    transferCardLbl: '🏦 Transfer',
    settingsTitle: '⚙️ Settings',
    bizNameLbl: '🏢 Business Name',
    bizNamePh: 'Business name',
    saveSettingsBtn: '💾 Save Settings',
    langCardTitle: '🌐 Language',
    themeCardTitle: '🎨 Theme',
    lightBtn: '☀️ Light',
    darkBtn: '🌙 Dark',
    accountCardTitle: '🚪 Account',
    signOutBtn: 'Sign Out',
    modalAddFurn: '➕ Add Furniture / Woodwork',
    modalEditFurn: '✏️ Edit Furniture / Woodwork',
    modalCatLbl: '📁 Category *',
    modalCatPh: 'e.g. Living Room & Sofa, Bedroom, Office',
    modalNameLbl: '🛋️ Item / Woodwork Name *',
    modalNamePh: 'e.g. L-Shape Sofa / Bed / Office Desk',
    modalSpecLbl: '🪵 Material / Type',
    modalSpecPh: 'e.g. Ready Stock, Custom Order, MDF, Wood',
    modalPriceLbl: '💰 Price (ETB) *',
    modalStockLbl: '📦 Stock Quantity',
    saveBtn: '💾 Save',
    updateBtn: '💾 Update',
    profileTitle: '👤 Customer Profile',
    recordPayTitle: '💰 Record Payment',
    amountLbl: 'Amount (ETB) *',
    recordPayBtn: '💾 Record Payment',
    purchaseHistTitle: '📜 Purchase & Order History',
    noPurchaseHist: 'No purchase or order history',
    editBtn: '✏️ Edit',
    deleteBtn: '🗑️ Delete',
    editCustTitle: '✏️ Edit Customer',
    saveChangesBtn: '💾 Save Changes',
    showLbl: 'Show',
    totalLblShort: 'total',
    pageLbl: 'Page',
    ofLbl: 'of',
    prevBtn: '← Prev',
    nextBtn: 'Next →'
  }
};

function t(key) {
  return (I18N[furnLang] && I18N[furnLang][key]) || I18N.am[key] || I18N.en[key] || key;
}

function normalizeDateStr(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.trim().slice(0, 10);
  if (val.toDate && typeof val.toDate === 'function') {
    const d = val.toDate();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  return '';
}

function detectInitialLang() {
  const saved = localStorage.getItem('hanitech_lang') || localStorage.getItem('furn_lang') || state?.lang;
  if (saved === 'en' || saved === 'am') {
    furnLang = saved;
    if (state) state.lang = saved;
  }
}

function applyLanguageToDOM() {
  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  const setPh = (id, val) => { const el = document.getElementById(id); if (el) el.placeholder = val; };

  setText('furnMobSummaryTitle', t('todaySummary'));
  setText('furnMobSalesLbl', t('salesLabel'));
  setText('furnMobExpLbl', t('expensesLabel'));
  setText('furnMobProfitLbl', t('profitLabel'));
  setText('furnQaHeading', t('quickActions'));
  setText('qaNewSaleOrderLbl', t('qaNewSaleOrder'));
  setText('qaFurnitureLbl', t('qaFurniture'));
  setText('qaSalesOrdersLbl', t('qaSalesOrders'));
  setText('qaCustomersLbl', t('qaCustomers'));
  setText('qaExpensesLbl', t('qaExpenses'));
  setText('qaReportsLbl', t('qaReports'));

  setText('furnPanel1Title', t('furnTitle'));
  setText('furnAddItemBtn', t('addItemBtn'));
  setText('stockTotalQtyLbl', t('totalQtyLbl'));
  setText('stockTotalValueLbl', t('stockValueLbl'));
  setPh('searchFurnItem', t('searchFurnPh'));

  setText('modeSaleBtn', t('modeSale'));
  setText('modeOrderBtn', t('modeOrder'));
  setText('posCustLbl', t('customerLbl'));
  setPh('orderCustomer', t('customerPh'));
  setText('posPhoneLbl', t('phoneLbl'));
  setPh('orderPhone', t('phonePh'));
  setText('posJobNoteLbl', t('jobNoteLbl'));
  setPh('orderJobNote', t('jobNotePh'));
  setText('posDateLbl', saleMode === 'order' ? t('deliveryDateLbl') : t('dateLbl'));
  setText('posPayTypeLbl', t('payTypeLbl'));
  const paySel = document.getElementById('orderPaymentType');
  if (paySel && paySel.options.length >= 2) {
    paySel.options[0].text = t('cashOpt');
    paySel.options[1].text = t('transferOpt');
  }
  setText('posTotalLbl', t('totalLbl'));
  setText('posPaidLbl', t('advancePaidLbl'));
  setText('completeOrderBtn', saleMode === 'order' ? t('completeOrderBtn') : t('completeSaleBtn'));
  setText('clearCartBtn', t('clearBtn'));
  setPh('searchProduct', t('searchProductPh'));

  setText('ordersPanelTitle', t('ordersTitle'));
  setPh('searchOrders', t('searchOrdersPh'));
  const chips = document.querySelectorAll('#orderDateChips .date-chip');
  if (chips.length >= 4) {
    chips[0].textContent = t('recentChip');
    chips[1].textContent = t('dateChip');
    chips[2].textContent = t('monthChip');
    chips[3].textContent = t('allChip');
  }
  const statusChips = document.querySelectorAll('#orderStatusChips .date-chip');
  if (statusChips.length >= 3) {
    statusChips[0].textContent = t('statusAllChip');
    statusChips[1].textContent = t('statusOrderedChip');
    statusChips[2].textContent = t('statusDeliveredChip');
  }

  setText('customersPanelTitle', t('customersTitle'));
  setText('custTotalBalanceLbl', t('totalBalanceLbl'));
  setPh('searchCustomers', t('searchCustPh'));

  setText('expensesPanelTitle', t('expensesTitle'));
  setText('addExpenseHeading', t('addExpenseTitle'));
  setText('expCatLbl', t('expCatLbl'));
  setPh('expCategory', t('expCatPh'));
  setText('expAmtLbl', t('expAmtLbl'));
  setText('expDateLbl', t('dateLbl'));
  setText('expNoteLbl', t('expNoteLbl'));
  setPh('expNote', t('expNotePh'));
  setText('saveExpenseBtn', t('saveExpenseBtn'));
  setText('recentExpensesHeading', t('recentExpensesTitle'));
  setPh('searchExpense', t('searchExpPh'));
  const expChips = document.querySelectorAll('#panel4 .date-chip');
  if (expChips.length >= 4) {
    expChips[0].textContent = t('recentChip');
    expChips[1].textContent = t('dateChip');
    expChips[2].textContent = t('monthChip');
    expChips[3].textContent = t('allChip');
  }
  setText('expFilteredLbl', t('filteredTodayLbl'));
  setText('expAllLbl', t('allTimeLbl'));

  setText('reportsPanelTitle', t('reportsTitle'));
  const repTabs = document.querySelectorAll('.report-type-tab');
  if (repTabs.length >= 3) {
    repTabs[0].textContent = t('dailyTab');
    repTabs[1].textContent = t('monthlyTab');
    repTabs[2].textContent = t('yearlyTab');
  }
  setText('repRevLbl', t('revenueLbl'));
  setText('repExpLbl', t('expensesLabel'));
  setText('repProfLbl', t('profitCardLbl'));
  setText('repUnpaidLbl', t('unpaidCardLbl'));
  setText('repCashLbl', t('cashCardLbl'));
  setText('repTransferLbl', t('transferCardLbl'));

  setText('settingsPanelTitle', t('settingsTitle'));
  setText('setBizNameLbl', t('bizNameLbl'));
  setPh('settingBizName', t('bizNamePh'));
  setText('setBizPhoneLbl', t('phoneLbl'));
  setPh('settingBizPhone', t('phonePh'));
  setText('saveSettingsBtn', t('saveSettingsBtn'));
  setText('langCardTitle', t('langCardTitle'));
  setText('themeCardTitle', t('themeCardTitle'));
  setText('themeLightBtn', t('lightBtn'));
  setText('themeDarkBtn', t('darkBtn'));
  setText('accountCardTitle', t('accountCardTitle'));
  setText('signOutBtn', t('signOutBtn'));

  // Modals
  setText('furnItemModalTitle', editingItemId ? t('modalEditFurn') : t('modalAddFurn'));
  setText('modalCatLbl', t('modalCatLbl'));
  setPh('furnItemCategory', t('modalCatPh'));
  setText('modalNameLbl', t('modalNameLbl'));
  setPh('furnItemName', t('modalNamePh'));
  setText('modalSpecLbl', t('modalSpecLbl'));
  setPh('furnItemSpec', t('modalSpecPh'));
  setText('modalPriceLbl', t('modalPriceLbl'));
  setText('modalStockLbl', t('modalStockLbl'));
  setText('saveFurnItemBtn', editingItemId ? t('updateBtn') : t('saveBtn'));

  setText('profileModalTitle', t('profileTitle'));
  setText('editCustModalTitle', t('editCustTitle'));
  setText('editCustNameLbl', t('customerLbl'));
  setText('editCustPhoneLbl', t('phoneLbl'));
  setText('saveEditedCustBtn', t('saveChangesBtn'));

  setText('editSaleModalTitle', t('editSaleTitle'));
  setText('editSaleCustLbl', t('customerLbl'));
  setText('editSalePhoneLbl', t('phoneLbl'));
  setText('editSaleNoteLbl', t('jobNoteLbl'));
  setText('editSaleStatusLbl', t('orderStatusLbl'));
  const statusSel = document.getElementById('editSaleOrderStatus');
  if (statusSel && statusSel.options.length >= 2) {
    statusSel.options[0].text = t('statusOrderedBadge');
    statusSel.options[1].text = t('statusDeliveredBadge');
  }
  setText('editSalePayTypeLbl', t('payTypeLbl'));
  const editPaySel = document.getElementById('editSalePaymentType');
  if (editPaySel && editPaySel.options.length >= 2) {
    editPaySel.options[0].text = t('cashOpt');
    editPaySel.options[1].text = t('transferOpt');
  }
  setText('editSalePaidLbl', t('paidAmountInputLbl'));
  setText('saveEditedSaleBtn', t('saveChangesBtn'));

  document.querySelectorAll('[data-furn-lang]').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-furn-lang') === furnLang);
  });

  const navMap = {
    panelMobileHome: t('navHome'),
    panel2: t('navSell'),
    panel3: t('navSales'),
    panelCustomers: t('navCustomers'),
    panel8: t('navMore'),
    panel1: t('navFurniture'),
    panel4: t('navExpenses'),
    panel6: t('navReports')
  };
  Object.entries(navMap).forEach(([panelId, label]) => {
    document.querySelectorAll(`[data-page="${panelId}"], [onclick*="'${panelId}'"]`).forEach(el => {
      const span = el.querySelector('span:last-child') || el.querySelector('.nav-label');
      if (span) span.textContent = label;
    });
  });
}

function setFurnLang(lang) {
  furnLang = lang === 'en' ? 'en' : 'am';
  if (state) state.lang = furnLang;
  localStorage.setItem('hanitech_lang', furnLang);
  localStorage.setItem('furn_lang', furnLang);
  document.documentElement.setAttribute('lang', furnLang);

  applyLanguageToDOM();
  updateSaleModeUI();
  renderCart();
  renderFurnItemList();
  renderPOSProducts();
  renderOrders();
  renderCustomersList();
  renderExpenses();
  renderReports();
  updateMobileHome();
  if (currentCustomerName) showCustomerProfile(currentCustomerName);
}

function toggleFurnLang() {
  setFurnLang(furnLang === 'am' ? 'en' : 'am');
}

const FURNITURE_MODALS_HTML = `
<div class="modal-overlay" id="${ITEM_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3 id="furnItemModalTitle">➕ የቤት ዕቃ / የእንጨት ሥራ ጨምር</h3>
      <button class="modal-close" onclick="window.closeFurnItemModal()">×</button>
    </div>
    <div class="modal-body">
      <label class="field-label" id="modalCatLbl" style="margin-top:0;">📁 ምድብ (Category) *</label>
      <input list="furnCategoryList" id="furnItemCategory" placeholder="ለምሳሌ፡ ሳሎን እና ሶፋ፣ መኝታ ቤት፣ የቢሮ">
      <datalist id="furnCategoryList">
        <option value="Living Room & Sofa">
        <option value="Bedroom">
        <option value="Office Furniture">
        <option value="Dining & Kitchen">
        <option value="Custom Woodwork">
      </datalist>
      <label class="field-label" id="modalNameLbl">🛋️ የዕቃ / የሥራ ስም *</label>
      <input type="text" id="furnItemName" placeholder="ለምሳሌ፡ ኤል-ሼፕ ሶፋ / አልጋ / የቢሮ ጠረጴዛ / ቁም ሳጥን">
      <label class="field-label" id="modalSpecLbl">🪵 ቁሳቁስ / ዓይነት</label>
      <input list="furnSpecList" id="furnItemSpec" placeholder="ለምሳሌ፡ ዝግጁ (Ready Stock)፣ ትዕዛዝ (Custom Order)">
      <datalist id="furnSpecList">
        <option value="Ready Stock">
        <option value="Custom Order">
        <option value="Solid Wood">
        <option value="MDF / Veneer">
        <option value="Fabric / Leather">
      </datalist>
      <label class="field-label" id="modalPriceLbl">💰 ዋጋ (ETB) *</label>
      <input type="number" id="furnItemPrice" placeholder="0.00" step="any">
      <label class="field-label" id="modalStockLbl">📦 የክምችት ብዛት</label>
      <input type="number" id="furnItemStock" placeholder="0" step="any">
      <button class="btn btn-success" onclick="window.saveFurnItem()" id="saveFurnItemBtn">💾 አስቀምጥ</button>
    </div>
  </div>
</div>

<div class="modal-overlay" id="${PROFILE_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3 id="profileModalTitle">👤 የደንበኛ መገለጫ (Profile)</h3>
      <button class="modal-close" onclick="window.closeCustomerProfile()">×</button>
    </div>
    <div class="modal-body" id="customerProfileBody"></div>
  </div>
</div>

<div class="modal-overlay" id="${EDIT_CUSTOMER_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3 id="editCustModalTitle">✏️ ደንበኛ አስተካክል</h3>
      <button class="modal-close" onclick="window.closeEditCustomerModal()">×</button>
    </div>
    <div class="modal-body">
      <label class="field-label" id="editCustNameLbl" style="margin-top:0;">👤 ደንበኛ ስም *</label>
      <input type="text" id="editCustName" placeholder="Customer name">
      <label class="field-label" id="editCustPhoneLbl">📞 ስልክ ቁጥር</label>
      <input type="text" id="editCustPhone" placeholder="+251...">
      <button class="btn btn-success" id="saveEditedCustBtn" onclick="window.saveEditedCustomer()">💾 ለውጦችን አስቀምጥ</button>
    </div>
  </div>
</div>

<div class="modal-overlay" id="${EDIT_SALE_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3 id="editSaleModalTitle">✏️ ሽያጭ / ትዕዛዝ አስተካክል</h3>
      <button class="modal-close" onclick="window.closeEditSaleModal()">×</button>
    </div>
    <div class="modal-body">
      <div id="editSaleTotalPreview" style="font-weight:800; font-size:15px; color:var(--primary); margin-bottom:10px;"></div>
      <label class="field-label" id="editSaleCustLbl" style="margin-top:0;">👤 ደንበኛ ስም</label>
      <input type="text" id="editSaleCustomer" placeholder="Customer name">
      <label class="field-label" id="editSalePhoneLbl">📞 ስልክ ቁጥር</label>
      <input type="text" id="editSalePhone" placeholder="+251...">
      <label class="field-label" id="editSaleNoteLbl">🪵 የትዕዛዝ / የማድረሻ ማስታወሻ</label>
      <input type="text" id="editSaleNote" placeholder="Note...">
      <div id="editSaleStatusWrapper">
        <label class="field-label" id="editSaleStatusLbl">📦 የትዕዛዝ ሁኔታ (Status)</label>
        <select id="editSaleOrderStatus">
          <option value="ordered">⏳ በትዕዛዝ ላይ (Ordered)</option>
          <option value="delivered">✅ ተረክቧል (Delivered)</option>
        </select>
      </div>
      <label class="field-label" id="editSaleDateLbl">📅 ቀን *</label>
      <input type="date" id="editSaleDate">
      <label class="field-label" id="editSalePayTypeLbl">💳 የክፍያ ዘዴ</label>
      <select id="editSalePaymentType">
        <option value="cash">💵 ጥሬ ገንዘብ (Cash)</option>
        <option value="transfer">🏦 ባንክ ማስተላለፍ (Transfer)</option>
      </select>
      <label class="field-label" id="editSalePaidLbl">💰 የተከፈለ ገንዘብ (Paid Amount)</label>
      <input type="number" id="editSalePaid" placeholder="0.00" step="any">
      <button class="btn btn-success" id="saveEditedSaleBtn" onclick="window.saveEditedSale()" style="margin-top:14px;">💾 ለውጦችን አስቀምጥ</button>
    </div>
  </div>
</div>
`;

// ═══════════════════════════════════════════
// 🧩 MODULE DEFINITION
// ═══════════════════════════════════════════
export const FurnitureModule = {
  name: 'Furniture & Woodwork',
  icon: '🛋️',
  navItems: [
    { id: 'panelMobileHome', label: 'መነሻ', icon: '🏠', default: true },
    { id: 'panel2', label: 'ሽያጭ', icon: '🛒' },
    { id: 'panel3', label: 'ሽያጭ እና ትዕዛዝ', icon: '📜' },
    { id: 'panelCustomers', label: 'ደንበኞች', icon: '👥' },
    { id: 'panel8', label: 'ተጨማሪ', icon: '⚙️' },
    // ከዚህ በታች ያሉት በሞባይል ማውጫ ላይ አይታዩም (slice(0, 5))
    { id: 'panel1', label: 'ዕቃ እና ክምችት', icon: '🛋️' },
    { id: 'panel4', label: 'ወጪዎች', icon: '💸' },
    { id: 'panel6', label: 'ሪፖርት', icon: '📊' }
  ],
  panels: [
    { id: 'panelMobileHome', html: `
      <div class="mobile-summary-card">
        <div id="furnMobSummaryTitle" style="font-size: 13px; font-weight: 700; margin-bottom: 16px; opacity: 0.9;">📅 የዛሬ ማጠቃለያ</div>
        <div class="mobile-summary-row">
          <div class="mobile-summary-item"><div class="lbl" id="furnMobSalesLbl">ሽያጭ</div><div class="val green" id="mobTodaySales">0.00</div></div>
          <div class="mobile-summary-item"><div class="lbl" id="furnMobExpLbl">ወጪ</div><div class="val red" id="mobTodayExpenses">0.00</div></div>
          <div class="mobile-summary-item"><div class="lbl" id="furnMobProfitLbl">ትርፍ</div><div class="val blue" id="mobTodayProfit">0.00</div></div>
        </div>
      </div>
      <h3 id="furnQaHeading" style="font-size: 16px; font-weight: 800; color: var(--text-main); margin-bottom: 16px;">⚡ ፈጣን እርምጃዎች</h3>
      <div class="qa-grid">
        <div class="qa-card" onclick="switchPage('panel2', null)"><div class="qa-icon" style="background:rgba(245,158,11,0.1); color:var(--warning);">🛒</div><div class="qa-title" id="qaNewSaleOrderLbl">አዲስ ሽያጭ / ትዕዛዝ</div></div>
        <div class="qa-card" onclick="switchPage('panel1', null)"><div class="qa-icon" style="background:rgba(59,130,246,0.1); color:var(--info);">🛋️</div><div class="qa-title" id="qaFurnitureLbl">የቤት ዕቃ እና ክምችት</div></div>
        <div class="qa-card" onclick="switchPage('panel3', null)"><div class="qa-icon" style="background:rgba(16,185,129,0.1); color:var(--success);">📜</div><div class="qa-title" id="qaSalesOrdersLbl">ሽያጭ እና ትዕዛዞች</div></div>
        <div class="qa-card" onclick="switchPage('panelCustomers', null)"><div class="qa-icon" style="background:rgba(139,92,246,0.1); color:#8b5cf6;">👥</div><div class="qa-title" id="qaCustomersLbl">ደንበኞች</div></div>
        <div class="qa-card" onclick="switchPage('panel4', null)"><div class="qa-icon" style="background:rgba(239,68,68,0.1); color:var(--danger);">💸</div><div class="qa-title" id="qaExpensesLbl">ወጪዎች</div></div>
        <div class="qa-card" onclick="switchPage('panel6', null)"><div class="qa-icon" style="background:rgba(59,130,246,0.1); color:var(--info);">📊</div><div class="qa-title" id="qaReportsLbl">ሪፖርቶች</div></div>
      </div>
    `},
    { id: 'panel1', html: `
      <div class="card">
        <div class="card-title"><span id="furnPanel1Title">🛋️ የቤት ዕቃ እና የእንጨት ሥራ</span><button class="btn btn-primary btn-sm" id="furnAddItemBtn" onclick="window.openFurnItemModal()">➕ ዕቃ ጨምር</button></div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:14px;">
          <div class="summary-box blue" style="margin-bottom:0;"><div class="label" id="stockTotalQtyLbl">ጠቅላላ ብዛት (Total Quantity)</div><div class="value" id="stockTotalQty" style="font-size:20px;">0</div></div>
          <div class="summary-box green" style="margin-bottom:0;"><div class="label" id="stockTotalValueLbl">ጠቅላላ የክምችት ዋጋ (Stock Value)</div><div class="value" id="stockTotalValue" style="font-size:20px;">0.00</div></div>
        </div>
        <div class="filter-bar"><input type="text" id="searchFurnItem" placeholder="🔍 የዕቃ ስም፣ ቁሳቁስ፣ ምድብ ፈልግ..." oninput="window.fnItemSearch()"></div>
        <div id="furnItemListContainer"></div>
        <div class="pagination-controls" id="furnItemPagination"></div>
      </div>
    `},
    { id: 'panel2', html: `
      <div class="pos-layout">
        <div class="pos-cart">
          <div class="pos-cart-header">
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:12px;">
              <button type="button" class="btn btn-primary" id="modeSaleBtn" onclick="window.setSaleMode('sale')" style="margin-top:0; padding:10px 8px; font-size:13px;">🏷️ ሽያጭ (Ready-made)</button>
              <button type="button" class="btn btn-outline" id="modeOrderBtn" onclick="window.setSaleMode('order')" style="margin-top:0; padding:10px 8px; font-size:13px;">🛠️ ትዕዛዝ (Order)</button>
            </div>
            <div id="orderCustomerFields" style="display:none;">
              <label class="field-label" id="posCustLbl" style="margin-top:0;">👤 ደንበኛ ስም *</label>
              <input type="text" id="orderCustomer" placeholder="የደንበኛ ስም ያስገቡ *" list="customerList" style="margin-bottom:8px;"><datalist id="customerList"></datalist>
              <label class="field-label" id="posPhoneLbl">📞 ስልክ ቁጥር</label><input type="text" id="orderPhone" placeholder="+251..." style="margin-bottom:8px;">
              <label class="field-label" id="posJobNoteLbl">🪵 የትዕዛዝ / የማድረሻ ማስታወሻ</label><input type="text" id="orderJobNote" placeholder="ለምሳሌ፡ ልዩ መጠን፣ ቀለም፣ ዝርዝር..." style="margin-bottom:8px;">
            </div>
            <label class="field-label" id="posDateLbl" style="margin-top:0;">📅 ቀን *</label><input type="date" id="orderDate" style="margin-bottom:8px;">
            <label class="field-label" id="posPayTypeLbl">💳 የክፍያ ዘዴ</label><select id="orderPaymentType" style="margin-bottom:8px;"><option value="cash">💵 ጥሬ ገንዘብ (Cash)</option><option value="transfer">🏦 ባንክ ማስተላለፍ (Transfer)</option></select>
          </div>
          <div class="pos-cart-items" id="cartList"></div>
          <div class="pos-cart-footer">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;"><span id="posTotalLbl" style="font-size:14px; font-weight:700;">ጠቅላላ ድምር:</span><span id="cartTotal" style="font-size:20px; font-weight:800; color:var(--primary);">0.00 ETB</span></div>
            <div id="orderPaymentInputs">
              <label class="field-label" id="posPaidLbl" style="margin-top:0;">💰 የተከፈለ / ቅድመ ክፍያ</label><input type="number" id="orderPaid" placeholder="0.00" step="any" oninput="window.updateUnpaidDisplay()" style="margin-bottom:12px;">
              <div style="font-size:13px; color:var(--danger); font-weight:600; margin-bottom:12px;" id="unpaidDisplay">📝 ቀሪ ገንዘብ / ዕዳ: 0.00 ETB</div>
            </div>
            <button class="btn btn-success" id="completeOrderBtn" onclick="window.completeOrder()">💸 ሽያጭ አጠናቅቅ</button>
            <button class="btn btn-outline" id="clearCartBtn" onclick="window.clearCart()">🗑️ አጽዳ</button>
          </div>
        </div>
        <div class="pos-products">
          <div class="pos-products-header"><input type="text" id="searchProduct" placeholder="🔍 ሶፋ፣ አልጋ፣ ጠረጴዛ፣ ቁም ሳጥን ፈልግ..." oninput="window.renderPOSProducts()" style="padding:12px 16px;"></div>
          <div class="pos-products-grid" id="sellProductList"></div>
        </div>
      </div>
    `},
    { id: 'panel3', html: `
      <div class="card">
        <div class="card-title"><span id="ordersPanelTitle">📜 የሽያጭ እና የትዕዛዝ ታሪክ</span></div>
        <div class="filter-bar"><input type="text" id="searchOrders" placeholder="🔍 ደንበኛ ወይም ማስታወሻ ፈልግ..." oninput="window.fnOrdersSearch()"></div>
        <div class="date-filter-chips" id="orderDateChips" style="margin-bottom:8px;">
          <button class="date-chip active" onclick="window.setOrderDateFilter('recent', this)">የቅርብ ጊዜ</button>
          <button class="date-chip" onclick="window.setOrderDateFilter('date', this)">በቀን</button>
          <button class="date-chip" onclick="window.setOrderDateFilter('month', this)">በወር</button>
          <button class="date-chip" onclick="window.setOrderDateFilter('all', this)">ሁሉም</button>
        </div>
        <div class="date-filter-chips" id="orderStatusChips">
          <button class="date-chip active" onclick="window.setOrderStatusFilter('all', this)">ሁሉም ሁኔታ</button>
          <button class="date-chip" onclick="window.setOrderStatusFilter('ordered', this)">⏳ በትዕዛዝ ላይ (Ordered)</button>
          <button class="date-chip" onclick="window.setOrderStatusFilter('delivered', this)">✅ የደረሰ (Delivered)</button>
        </div>
        <div id="orderDatePicker" style="display:none; margin-bottom:12px;"><input type="date" id="orderFilterDate" onchange="window.fnOrdersSearch()"><input type="month" id="orderFilterMonth" onchange="window.fnOrdersSearch()" style="display:none;"></div>
        <div id="ordersList"></div>
        <div class="pagination-controls" id="ordersPagination"></div>
      </div>
    `},
    { id: 'panelCustomers', html: `
      <div class="card">
        <div class="card-title"><span id="customersPanelTitle">👥 ደንበኞች (ትዕዛዝ እና ዕዳ ያላቸው)</span></div>
        <div class="summary-box red" style="margin-bottom:14px;"><div class="label" id="custTotalBalanceLbl">ጠቅላላ ቀሪ ዕዳ (Total Balance)</div><div class="value" id="custTotalBalance" style="font-size:22px;">0.00 ETB</div></div>
        <div class="filter-bar"><input type="text" id="searchCustomers" placeholder="🔍 ደንበኛ ፈልግ..." oninput="window.fnCustomersSearch()"></div>
        <div id="customersListContainer"></div>
        <div class="pagination-controls" id="customersPagination"></div>
      </div>
    `},
    { id: 'panel4', html: `
      <div class="card">
        <div class="card-title"><span id="expensesPanelTitle">💸 ወጪዎች</span></div>
        <div style="background:var(--bg); padding:16px; border-radius:8px; margin-bottom:20px; border:1px solid var(--border);">
          <h4 id="addExpenseHeading" style="font-size:14px; font-weight:700; margin-bottom:12px;">➕ ወጪ መዝግብ</h4>
          <label class="field-label" id="expCatLbl" style="margin-top:0;">📁 ምድብ *</label>
          <input list="expenseCategoryList" id="expCategory" placeholder="ለምሳሌ፡ 🏠 ኪራይ፣ 🪵 እንጨት እና ኤምዲኤፍ">
          <datalist id="expenseCategoryList"><option value="🏠 Rent"><option value="🪵 Timber & MDF"><option value="🧵 Foam & Fabric"><option value="👥 Labor / Salary"><option value="🚚 Transport"></datalist>
          <label class="field-label" id="expAmtLbl">💰 መጠን (ETB) *</label><input type="number" id="expAmount" placeholder="0.00" step="any">
          <label class="field-label" id="expDateLbl">📅 ቀን *</label><input type="date" id="expDate">
          <label class="field-label" id="expNoteLbl">📝 ማስታወሻ</label><input type="text" id="expNote" placeholder="ተጨማሪ ዝርዝር...">
          <button class="btn btn-danger" id="saveExpenseBtn" onclick="window.addExpense()" style="margin-top:16px;">💾 ወጪ አስቀምጥ</button>
        </div>
        <h4 id="recentExpensesHeading" style="font-size:14px; font-weight:700; margin-bottom:12px;">📋 የቅርብ ጊዜ ወጪዎች</h4>
        <div class="filter-bar"><input type="text" id="searchExpense" placeholder="🔍 ወጪ ፈልግ..." oninput="window.fnExpensesSearch()"></div>
        <div class="date-filter-chips">
          <button class="date-chip active" onclick="window.setExpenseDateFilter('recent', this)">የቅርብ ጊዜ</button>
          <button class="date-chip" onclick="window.setExpenseDateFilter('date', this)">በቀን</button>
          <button class="date-chip" onclick="window.setExpenseDateFilter('month', this)">በወር</button>
          <button class="date-chip" onclick="window.setExpenseDateFilter('all', this)">ሁሉም</button>
        </div>
        <div id="expenseDatePicker" style="display:none; margin-bottom:12px;"><input type="date" id="expenseFilterDate" oninput="window.fnExpensesSearch()"><input type="month" id="expenseFilterMonth" oninput="window.fnExpensesSearch()" style="display:none;"></div>
        <div id="expenseList"></div>
        <div class="pagination-controls" id="expensesPagination"></div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:20px;">
          <div class="summary-box red" style="margin-bottom:0;"><div class="label" id="expFilteredLbl">የተመረጠ / ዛሬ</div><div class="value" id="expMonthTotal" style="font-size:20px;">0.00</div></div>
          <div class="summary-box red" style="margin-bottom:0;"><div class="label" id="expAllLbl">በአጠቃላይ</div><div class="value" id="expAllTotal" style="font-size:20px;">0.00</div></div>
        </div>
      </div>
    `},
    { id: 'panel6', html: `
      <div class="card">
        <div class="card-title"><span id="reportsPanelTitle">📊 ሪፖርቶች</span></div>
        <div class="report-type-tabs">
          <button class="report-type-tab active" onclick="window.setReportType('daily', this)">📅 ዕለታዊ</button>
          <button class="report-type-tab" onclick="window.setReportType('monthly', this)">📆 ወርሃዊ</button>
          <button class="report-type-tab" onclick="window.setReportType('yearly', this)">📊 ዓመታዊ</button>
        </div>
        <div id="reportHeader" style="text-align:center; font-size:13px; font-weight:700; color:var(--text-muted); margin-bottom:8px;">ዕለታዊ</div>
        <div id="reportDateContainer" style="margin-bottom:16px;"><input type="date" id="reportDate" oninput="window.renderReports()"><input type="month" id="reportMonth" oninput="window.renderReports()" style="display:none;"><input type="number" id="reportYear" placeholder="2026" min="2000" max="2100" oninput="if(this.value.length >= 4) window.renderReports()" style="display:none;"></div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:12px;">
          <div class="summary-box green" style="margin-bottom:0;"><div class="label" id="repRevLbl">ገቢ</div><div class="value" id="repRevenue" style="font-size:20px;">0.00</div></div>
          <div class="summary-box red" style="margin-bottom:0;"><div class="label" id="repExpLbl">ወጪ</div><div class="value" id="repExpenses" style="font-size:20px;">0.00</div></div>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:16px;">
          <div class="summary-box blue" style="margin-bottom:0;"><div class="label" id="repProfLbl">ትርፍ</div><div class="value" id="repProfit" style="font-size:20px;">0.00</div></div>
          <div class="summary-box red" style="margin-bottom:0;"><div class="label" id="repUnpaidLbl">ቀሪ ዕዳ / ባላንስ</div><div class="value" id="repUnpaid" style="font-size:20px;">0.00</div></div>
        </div>
        <div class="payment-breakdown">
          <div class="payment-breakdown-item cash"><div class="label" id="repCashLbl">💵 ጥሬ ገንዘብ</div><div class="value" id="repCash">0.00</div></div>
          <div class="payment-breakdown-item transfer"><div class="label" id="repTransferLbl">🏦 ማስተላለፍ</div><div class="value" id="repTransfer">0.00</div></div>
        </div>
      </div>
    `},
    { id: 'panel8', html: `
      <div class="card">
        <div class="card-title"><span id="settingsPanelTitle">⚙️ ቅንብሮች</span></div>
        <label class="field-label" id="setBizNameLbl" style="margin-top:0;">🏢 የድርጅት ስም</label><input type="text" id="settingBizName" placeholder="የድርጅት ስም">
        <label class="field-label" id="setBizPhoneLbl">📞 ስልክ ቁጥር</label><input type="text" id="settingBizPhone" placeholder="+251...">
        <button class="btn btn-primary" id="saveSettingsBtn" onclick="window.saveSettings()">💾 ቅንብር አስቀምጥ</button>
      </div>
      <div class="card">
        <div class="card-title"><span id="langCardTitle">🌐 ቋንቋ (Language)</span></div>
        <div style="display:flex; gap:10px;">
          <button class="btn btn-outline active" data-furn-lang="am" onclick="window.setFurnLang('am')" style="margin-top:0;">🇪🇹 አማርኛ</button>
          <button class="btn btn-outline" data-furn-lang="en" onclick="window.setFurnLang('en')" style="margin-top:0;">🇬🇧 English</button>
        </div>
      </div>
      <div class="card">
        <div class="card-title"><span id="themeCardTitle">🎨 ገጽታ (Theme)</span></div>
        <div style="display:flex; gap:10px;"><button class="btn btn-outline" id="themeLightBtn" onclick="window.toggleDarkMode(false)" style="margin-top:0;">☀️ ብርሃን (Light)</button><button class="btn btn-outline" id="themeDarkBtn" onclick="window.toggleDarkMode(true)" style="margin-top:0;">🌙 ጨለማ (Dark)</button></div>
      </div>
      <div class="card">
        <div class="card-title"><span id="accountCardTitle">🚪 መለያ (Account)</span></div>
        <button class="btn btn-danger" id="signOutBtn" onclick="window.logout()">ውጣ (Sign Out)</button>
      </div>
    `}
  ],

  // ═══════════════════════════════════════════
  // 🚀 INIT
  // ═══════════════════════════════════════════
  init: async (appState) => {
    detectInitialLang();

    const modalHost = document.getElementById('globalModalContainer');
    if (modalHost) {
      if (
        !document.getElementById(ITEM_MODAL_ID) ||
        !document.getElementById(PROFILE_MODAL_ID) ||
        !document.getElementById(EDIT_CUSTOMER_MODAL_ID) ||
        !document.getElementById(EDIT_SALE_MODAL_ID)
      ) {
        modalHost.insertAdjacentHTML('beforeend', FURNITURE_MODALS_HTML);
      }
    }

    window.setFurnLang = setFurnLang;
    window.toggleFurnLang = toggleFurnLang;
    window.setSaleMode = setSaleMode;

    window.openFurnItemModal = openFurnItemModal;
    window.closeFurnItemModal = closeFurnItemModal;
    window.saveFurnItem = saveFurnItem;
    window.deleteFurnItem = deleteFurnItem;
    window.toggleCategory = toggleCategory;
    window.renderFurnItemList = renderFurnItemList;

    window.renderPOSProducts = renderPOSProducts;
    window.addToCart = addToCart;
    window.updateCartQty = updateCartQty;
    window.removeFromCart = removeFromCart;
    window.clearCart = clearCart;
    window.updateUnpaidDisplay = updateUnpaidDisplay;
    window.completeOrder = completeOrder;

    window.setOrderDateFilter = setOrderDateFilter;
    window.setOrderStatusFilter = setOrderStatusFilter;
    window.toggleOrderDeliveryStatus = toggleOrderDeliveryStatus;
    window.renderOrders = renderOrders;
    window.openEditSaleModal = openEditSaleModal;
    window.closeEditSaleModal = closeEditSaleModal;
    window.saveEditedSale = saveEditedSale;
    window.deleteSaleOrder = deleteSaleOrder;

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

    window.fnItemSearch = () => { itemPage = 1; renderFurnItemList(); };
    window.fnOrdersSearch = () => { ordersPage = 1; renderOrders(); };
    window.fnCustomersSearch = () => { customersPage = 1; renderCustomersList(); };
    window.fnExpensesSearch = () => { expensesPage = 1; renderExpenses(); };

    const today = todayStr();
    if (document.getElementById('orderDate')) document.getElementById('orderDate').value = today;
    if (document.getElementById('expDate')) document.getElementById('expDate').value = today;
    if (document.getElementById('reportDate')) document.getElementById('reportDate').value = today;
    if (document.getElementById('reportMonth')) document.getElementById('reportMonth').value = thisMonthStr();
    if (document.getElementById('reportYear')) document.getElementById('reportYear').value = thisYearStr();
    if (document.getElementById('orderFilterDate')) document.getElementById('orderFilterDate').value = today;
    if (document.getElementById('orderFilterMonth')) document.getElementById('orderFilterMonth').value = thisMonthStr();
    if (document.getElementById('expenseFilterDate')) document.getElementById('expenseFilterDate').value = today;
    if (document.getElementById('expenseFilterMonth')) document.getElementById('expenseFilterMonth').value = thisMonthStr();

    setSaleMode('sale');
    applyLanguageToDOM();

    langObserver = new MutationObserver(() => {
      const extLang = document.documentElement.getAttribute('lang') || localStorage.getItem('hanitech_lang') || state?.lang;
      if ((extLang === 'en' || extLang === 'am') && extLang !== furnLang) {
        setFurnLang(extLang);
      }
    });
    langObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

    await loadAllData(appState);
  },

  onPageChange: (panelId) => {
    detectInitialLang();
    applyLanguageToDOM();
    if (panelId === 'panel1') renderFurnItemList();
    if (panelId === 'panel2') { updateSaleModeUI(); renderPOSProducts(); renderCart(); }
    if (panelId === 'panel3') renderOrders();
    if (panelId === 'panelCustomers') renderCustomersList();
    if (panelId === 'panel4') renderExpenses();
    if (panelId === 'panel6') renderReports();
    if (panelId === 'panelMobileHome') updateMobileHome();
  },

  cleanup: () => {
    if (unsubItems) unsubItems();
    if (unsubSales) unsubSales();
    if (unsubExpenses) unsubExpenses();
    if (unsubPayments) unsubPayments();
    if (unsubCustomers) unsubCustomers();
    if (langObserver) langObserver.disconnect();
    unsubItems = unsubSales = unsubExpenses = unsubPayments = unsubCustomers = langObserver = null;

    document.getElementById(ITEM_MODAL_ID)?.remove();
    document.getElementById(PROFILE_MODAL_ID)?.remove();
    document.getElementById(EDIT_CUSTOMER_MODAL_ID)?.remove();
    document.getElementById(EDIT_SALE_MODAL_ID)?.remove();

    allItems = []; allSales = []; allExpenses = []; allPayments = []; allCustomers = []; cart = [];
    editingItemId = null; editingCustomerName = null; currentCustomerName = null; editingSaleId = null;
    saleMode = 'sale';
    itemPage = 1; ordersPage = 1; customersPage = 1; expensesPage = 1;
    openCategories = new Set(); orderDateFilter = 'recent'; orderStatusFilter = 'all'; expenseDateFilter = 'recent'; reportType = 'daily';

    const fnNames = [
      'setFurnLang', 'toggleFurnLang', 'setSaleMode',
      'openFurnItemModal', 'closeFurnItemModal', 'saveFurnItem', 'deleteFurnItem',
      'toggleCategory', 'renderFurnItemList', 'renderPOSProducts', 'addToCart', 'updateCartQty',
      'removeFromCart', 'clearCart', 'updateUnpaidDisplay', 'completeOrder',
      'setOrderDateFilter', 'setOrderStatusFilter', 'toggleOrderDeliveryStatus',
      'renderOrders', 'openEditSaleModal', 'closeEditSaleModal', 'saveEditedSale', 'deleteSaleOrder',
      'renderCustomersList', 'showCustomerProfile', 'closeCustomerProfile',
      'setPaymentType', 'recordPayment', 'editCustomer', 'closeEditCustomerModal',
      'saveEditedCustomer', 'deleteCustomer', 'addExpense', 'setExpenseDateFilter',
      'renderExpenses', 'deleteExpense', 'setReportType', 'renderReports', 'saveSettings',
      'fnItemSearch', 'fnOrdersSearch', 'fnCustomersSearch', 'fnExpensesSearch'
    ];
    fnNames.forEach(fn => delete window[fn]);
  }
};

// ═══════════════════════════════════════════
// 📥 DATA LOADING
// ═══════════════════════════════════════════
async function loadAllData(appState) {
  const tenantId = appState?.tenantId || state.tenantId;
  if (!tenantId) return;

  unsubItems = onSnapshot(query(collection(db, 'products'), where('tenantId', '==', tenantId)), snap => {
    allItems = []; snap.forEach(d => allItems.push({ id: d.id, ...d.data() }));
    allItems.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    renderFurnItemList(); renderPOSProducts(); updateFurnCategories();
  });
  unsubSales = onSnapshot(query(collection(db, 'sales'), where('tenantId', '==', tenantId)), snap => {
    allSales = []; snap.forEach(d => allSales.push({ id: d.id, ...d.data() }));
    allSales.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    renderOrders(); renderCustomersList(); renderReports(); updateMobileHome();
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
// 🧠 HELPERS
// ═══════════════════════════════════════════
function getPaymentEffectiveDate(sale) {
  // ለ Order፡ የገንዘብ መግቢያ/ሪፖርት ቀን ትዕዛዙ የተመዘገበበት ቀን (orderDate) ሲሆን፣ date ግን የማስረከቢያ ቀን (delivery date) ነው
  if (sale.entryType === 'order') {
    return normalizeDateStr(sale.orderDate) || normalizeDateStr(sale.createdAt) || normalizeDateStr(sale.date);
  }
  return normalizeDateStr(sale.date);
}

function getOrderStatus(sale) {
  if (sale.entryType !== 'order') return 'delivered';
  if (sale.orderStatus === 'delivered' || sale.status === 'delivered') return 'delivered';
  return 'ordered';
}

function updateMobileHome() {
  const today = todayStr();
  const orderSales = allSales
    .filter(s => getPaymentEffectiveDate(s) === today)
    .reduce((s, o) => s + (parseFloat(o.paidAmount) || 0), 0);
  const extraPayments = allPayments
    .filter(p => normalizeDateStr(p.date) === today)
    .reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);
  const todaySales = orderSales + extraPayments;
  const todayExpenses = allExpenses
    .filter(e => normalizeDateStr(e.date) === today)
    .reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
  const todayProfit = todaySales - todayExpenses;
  const el1 = document.getElementById('mobTodaySales'); if (el1) el1.textContent = money(todaySales);
  const el2 = document.getElementById('mobTodayExpenses'); if (el2) el2.textContent = money(todayExpenses);
  const el3 = document.getElementById('mobTodayProfit'); if (el3) el3.textContent = money(todayProfit);
}

function updateCustomerDatalist() {
  const dl = document.getElementById('customerList');
  if (dl) dl.innerHTML = allCustomers.map(c => `<option value="${esc(c.name)}">`).join('');
}

function updateFurnCategories() {
  const cats = [...new Set(allItems.map(i => i.category).filter(Boolean))];
  const dl = document.getElementById('furnCategoryList');
  if (dl && cats.length > 0) dl.innerHTML = cats.map(c => `<option value="${esc(c)}">`).join('');
}

function updateStockSummary(filteredItems) {
  const totalQty = filteredItems.reduce((s, i) => s + (parseFloat(i.stock) || 0), 0);
  const totalValue = filteredItems.reduce((s, i) => s + ((parseFloat(i.stock) || 0) * (parseFloat(i.price) || 0)), 0);
  const qtyEl = document.getElementById('stockTotalQty');
  const valEl = document.getElementById('stockTotalValue');
  if (qtyEl) qtyEl.textContent = Number.isInteger(totalQty) ? String(totalQty) : money(totalQty);
  if (valEl) valEl.textContent = money(totalValue) + ' ETB';
}

// ═══════════════════════════════════════════
// 🛋️ FURNITURE & WOODWORK ITEMS
// ═══════════════════════════════════════════
function openFurnItemModal(id = null) {
  editingItemId = id;
  updateFurnCategories();
  if (id) {
    const item = allItems.find(x => x.id === id);
    if (!item) return;
    document.getElementById('furnItemModalTitle').textContent = t('modalEditFurn');
    document.getElementById('furnItemCategory').value = item.category || '';
    document.getElementById('furnItemName').value = item.name || '';
    document.getElementById('furnItemSpec').value = item.spec || '';
    document.getElementById('furnItemPrice').value = item.price || '';
    document.getElementById('furnItemStock').value = item.stock ?? 0;
    document.getElementById('saveFurnItemBtn').textContent = t('updateBtn');
  } else {
    document.getElementById('furnItemModalTitle').textContent = t('modalAddFurn');
    document.getElementById('furnItemCategory').value = '';
    document.getElementById('furnItemName').value = '';
    document.getElementById('furnItemSpec').value = '';
    document.getElementById('furnItemPrice').value = '';
    document.getElementById('furnItemStock').value = '';
    document.getElementById('saveFurnItemBtn').textContent = t('saveBtn');
  }
  document.getElementById(ITEM_MODAL_ID)?.classList.add('open');
}

function closeFurnItemModal() {
  document.getElementById(ITEM_MODAL_ID)?.classList.remove('open');
  editingItemId = null;
}

async function saveFurnItem() {
  const category = document.getElementById('furnItemCategory').value.trim();
  const name = document.getElementById('furnItemName').value.trim();
  const spec = document.getElementById('furnItemSpec').value.trim() || 'Ready Stock';
  const price = parseFloat(document.getElementById('furnItemPrice').value);
  const stockRaw = parseFloat(document.getElementById('furnItemStock').value);
  const stock = isNaN(stockRaw) ? 0 : Math.max(0, stockRaw);

  if (!category) return showToast(furnLang === 'am' ? 'ምድብ (Category) ያስፈልጋል' : 'Category is required', 'error');
  if (!name) return showToast(furnLang === 'am' ? 'የዕቃ ስም ያስፈልጋል' : 'Item name is required', 'error');
  if (isNaN(price) || price <= 0) return showToast(furnLang === 'am' ? 'ትክክል ያለው ዋጋ ያስፈልጋል' : 'Valid price is required', 'error');

  try {
    if (editingItemId) {
      await updateDoc(doc(db, 'products', editingItemId), { category, name, spec, price, stock });
      showToast(furnLang === 'am' ? '✅ ተሻሽሏል' : '✅ Updated');
    } else {
      await addDoc(collection(db, 'products'), { tenantId: state.tenantId, category, name, spec, price, stock, serviceType: 'furniture_woodwork', createdAt: serverTimestamp() });
      showToast(furnLang === 'am' ? '✅ ተጨምሯል' : '✅ Added');
    }
    closeFurnItemModal();
  } catch (e) { showToast('❌ ' + e.message, 'error'); }
}

async function deleteFurnItem(id) {
  const item = allItems.find(x => x.id === id);
  const msg = furnLang === 'am' ? `"${item?.name}" ን ማጥፋት?` : `Delete "${item?.name}"?`;
  if (!confirm(msg)) return;
  try { await deleteDoc(doc(db, 'products', id)); showToast(furnLang === 'am' ? '✅ ተጠፍቷል' : '✅ Deleted'); } catch (e) { showToast('❌ Error', 'error'); }
}

function toggleCategory(catName) {
  if (openCategories.has(catName)) openCategories.delete(catName);
  else openCategories.add(catName);
  renderFurnItemList();
}

function renderFurnItemList() {
  const container = document.getElementById('furnItemListContainer');
  if (!container) return;
  const search = (document.getElementById('searchFurnItem')?.value || '').toLowerCase();
  let filtered = allItems;
  if (search) {
    filtered = filtered.filter(i =>
      (i.name || '').toLowerCase().includes(search) ||
      (i.category || '').toLowerCase().includes(search) ||
      (i.spec || '').toLowerCase().includes(search)
    );
  }

  updateStockSummary(filtered);

  if (filtered.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text-muted);"><div style="font-size:48px; margin-bottom:12px;">🛋️</div><div style="font-weight:600;">${t('noFurnItems')}</div></div>`;
    renderPagination('furnItemPagination', 0, itemPage, itemPerPage, (p) => { itemPage = p; renderFurnItemList(); }, (pp) => { itemPerPage = pp; itemPage = 1; renderFurnItemList(); });
    return;
  }

  const totalPages = Math.ceil(filtered.length / itemPerPage);
  if (itemPage > totalPages) itemPage = totalPages;
  const start = (itemPage - 1) * itemPerPage;
  const paginated = filtered.slice(start, start + itemPerPage);

  const grouped = {};
  paginated.forEach(i => { const cat = i.category || (furnLang === 'am' ? 'ሌላ' : 'Other'); if (!grouped[cat]) grouped[cat] = []; grouped[cat].push(i); });

  container.innerHTML = Object.keys(grouped).sort().map(cat => {
    const items = grouped[cat].sort((a, b) => a.name.localeCompare(b.name));
    const isOpen = openCategories.has(cat) || (search && search.length > 0);
    return `<div class="category-collapsible ${isOpen ? 'open' : ''}"><div class="category-header" onclick="window.toggleCategory('${escJs(cat)}')"><div class="category-header-left"><span class="category-arrow">▶</span><span class="category-name">📁 ${esc(cat)}</span><span class="category-count">${items.length}</span></div></div><div class="category-body">${items.map(i => `<div class="item-row"><div class="item-row-name">🛋️ ${esc(i.name)} <small style="font-size:11px; color:var(--text-muted);">(${esc(i.spec || 'Ready Stock')} • ${t('stockLbl')}: ${i.stock ?? 0})</small></div><div class="item-row-price">${money(i.price)} ETB</div><div style="display:flex; gap:4px;"><button class="action-btn btn-edit" onclick="event.stopPropagation(); window.openFurnItemModal('${i.id}')" style="background:rgba(59,130,246,0.1); color:var(--info); padding:4px 8px; border-radius:6px; border:none; cursor:pointer;">✏️</button><button class="action-btn btn-delete" onclick="event.stopPropagation(); window.deleteFurnItem('${i.id}')" style="background:rgba(239,68,68,0.1); color:var(--danger); padding:4px 8px; border-radius:6px; border:none; cursor:pointer;">🗑️</button></div></div>`).join('')}</div></div>`;
  }).join('');

  renderPagination('furnItemPagination', filtered.length, itemPage, itemPerPage, (p) => { itemPage = p; renderFurnItemList(); }, (pp) => { itemPerPage = pp; itemPage = 1; renderFurnItemList(); });
}

// ═══════════════════════════════════════════
// 🛒 POS / SELL (SALE vs ORDER)
// ═══════════════════════════════════════════
function setSaleMode(mode) {
  saleMode = mode === 'order' ? 'order' : 'sale';
  updateSaleModeUI();
  updateUnpaidDisplay();
}

function updateSaleModeUI() {
  const isOrder = saleMode === 'order';
  const saleBtn = document.getElementById('modeSaleBtn');
  const orderBtn = document.getElementById('modeOrderBtn');
  const custFields = document.getElementById('orderCustomerFields');
  const payInputs = document.getElementById('orderPaymentInputs');
  const submitBtn = document.getElementById('completeOrderBtn');
  const dateLbl = document.getElementById('posDateLbl');

  if (saleBtn) {
    saleBtn.classList.toggle('btn-primary', !isOrder);
    saleBtn.classList.toggle('btn-outline', isOrder);
  }
  if (orderBtn) {
    orderBtn.classList.toggle('btn-primary', isOrder);
    orderBtn.classList.toggle('btn-outline', !isOrder);
  }
  if (custFields) custFields.style.display = isOrder ? 'block' : 'none';
  if (payInputs) payInputs.style.display = isOrder ? 'block' : 'none';
  if (dateLbl) dateLbl.textContent = isOrder ? t('deliveryDateLbl') : t('dateLbl');
  if (submitBtn) submitBtn.textContent = isOrder ? t('completeOrderBtn') : t('completeSaleBtn');
}

function renderPOSProducts() {
  const listEl = document.getElementById('sellProductList');
  if (!listEl) return;
  const search = (document.getElementById('searchProduct')?.value || '').toLowerCase();
  let filtered = allItems;
  if (search) {
    filtered = filtered.filter(i =>
      (i.name || '').toLowerCase().includes(search) ||
      (i.category || '').toLowerCase().includes(search) ||
      (i.spec || '').toLowerCase().includes(search)
    );
  }
  if (filtered.length === 0) { listEl.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:20px; color:var(--text-muted);">${t('noProducts')}</div>`; return; }

  listEl.innerHTML = filtered.sort((a, b) => a.name.localeCompare(b.name)).map(i => `
    <div class="product-card" onclick="window.addToCart('${i.id}')">
      <div><div class="p-name">${esc(i.name)}</div><div style="font-size:11px; color:var(--text-muted); margin-top:2px;">${esc(i.spec || 'Ready Stock')} • ${t('stockLbl')}: ${i.stock ?? 0}</div></div>
      <div class="p-price">${money(i.price)} <small style="font-size:10px;">ETB</small></div>
    </div>
  `).join('');
}

function addToCart(id) {
  const item = allItems.find(x => x.id === id);
  if (!item) return;
  const existing = cart.find(c => c.id === id);
  if (existing) existing.qty++;
  else cart.push({ id, name: item.name, spec: item.spec || 'Ready Stock', price: item.price, qty: 1 });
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

function renderCart() {
  const el = document.getElementById('cartList'); if (!el) return;
  if (cart.length === 0) {
    el.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:40px 0;">${t('cartEmpty')}</div>`;
    const totEl = document.getElementById('cartTotal');
    if (totEl) totEl.textContent = '0.00 ETB';
    updateUnpaidDisplay();
    return;
  }
  let total = 0;
  el.innerHTML = cart.map((c, i) => {
    total += c.price * c.qty;
    return `<div class="cart-item"><div class="ci-info"><div class="ci-name">${esc(c.name)}</div><div class="ci-price">${money(c.price)} • ${esc(c.spec || '')}</div></div><div class="ci-qty"><button onclick="window.updateCartQty(${i}, -1)">−</button><span>${c.qty}</span><button onclick="window.updateCartQty(${i}, 1)">+</button></div><div class="ci-total">${money(c.price * c.qty)}</div><div class="ci-del" onclick="window.removeFromCart(${i})">✕</div></div>`;
  }).join('');
  const totEl = document.getElementById('cartTotal');
  if (totEl) totEl.textContent = money(total) + ' ETB';
  updateUnpaidDisplay();
}

function updateUnpaidDisplay() {
  const total = cart.reduce((s, c) => s + (c.price * c.qty), 0);
  const paid = saleMode === 'order' ? (parseFloat(document.getElementById('orderPaid')?.value) || 0) : total;
  const unpaid = Math.max(0, total - paid);
  const el = document.getElementById('unpaidDisplay');
  if (el) el.textContent = `${t('balanceLbl')}: ${money(unpaid)} ETB`;
}

async function completeOrder() {
  const isOrder = saleMode === 'order';
  const customer = isOrder ? (document.getElementById('orderCustomer')?.value.trim() || '') : '';
  const phone = isOrder ? (document.getElementById('orderPhone')?.value.trim() || '') : '';
  const jobNote = isOrder ? (document.getElementById('orderJobNote')?.value.trim() || '') : '';
  const selectedDate = normalizeDateStr(document.getElementById('orderDate')?.value) || todayStr();
  const paymentType = document.getElementById('orderPaymentType')?.value || 'cash';

  if (isOrder && !customer) {
    return showToast(furnLang === 'am' ? 'ለትዕዛዝ የደንበኛ ስም ያስፈልጋል' : 'Customer name is required for orders', 'error');
  }
  if (!selectedDate) {
    return showToast(
      furnLang === 'am'
        ? (isOrder ? 'የማስረከቢያ ቀን ያስፈልጋል' : 'ቀን ያስፈልጋል')
        : (isOrder ? 'Delivery date is required' : 'Date is required'),
      'error'
    );
  }
  if (cart.length === 0) {
    return showToast(furnLang === 'am' ? 'ጋሪው ባዶ ነው' : 'Cart is empty', 'error');
  }

  const total = cart.reduce((s, c) => s + ((parseFloat(c.price) || 0) * (parseFloat(c.qty) || 0)), 0);
  const rawPaid = isOrder ? parseFloat(document.getElementById('orderPaid')?.value) : total;
  const paid = isNaN(rawPaid) ? 0 : Math.max(0, rawPaid);

  if (paid > total + 0.0001) {
    return showToast(furnLang === 'am' ? 'የተከፈለው ከጠቅላላ መብለጥ አይችልም' : 'Paid amount cannot exceed total', 'error');
  }

  const unpaid = Math.max(0, total - paid);

  try {
    const items = cart.map(c => ({
      id: c.id,
      name: c.name,
      spec: c.spec || 'Ready Stock',
      price: parseFloat(c.price) || 0,
      qty: parseFloat(c.qty) || 1,
      total: (parseFloat(c.price) || 0) * (parseFloat(c.qty) || 1)
    }));

    // ለ Order: `date` የማስረከቢያ ቀን (Delivery Date) ብቻ ነው፤ `orderDate` ደግሞ ትዕዛዙ የተመዘገበበት (እና ቅድመ ክፍያ የገባበት) የዛሬ ቀን ነው
    const salePayload = {
      tenantId: state.tenantId,
      entryType: isOrder ? 'order' : 'sale',
      customer,
      customerPhone: phone,
      jobNote,
      date: selectedDate,
      items,
      total,
      paidAmount: paid,
      unpaidAmount: unpaid,
      paymentType,
      status: isOrder ? 'ordered' : 'completed',
      createdAt: serverTimestamp()
    };

    if (isOrder) {
      salePayload.deliveryDate = selectedDate;
      salePayload.orderDate = todayStr();
      salePayload.orderStatus = 'ordered';
    }

    await addDoc(collection(db, 'sales'), salePayload);

    if (customer && (isOrder || unpaid > 0.01)) {
      try {
        await setDoc(
          doc(db, 'customers', state.tenantId + '_' + customer),
          { name: customer, phone, tenantId: state.tenantId, hasOrderOrDebt: true, createdAt: serverTimestamp() },
          { merge: true }
        );
      } catch (custErr) {
        console.warn('Customer doc sync warning:', custErr);
      }
    }

    for (const c of cart) {
      const prod = allItems.find(x => x.id === c.id);
      if (prod && typeof prod.stock === 'number' && prod.stock > 0) {
        try {
          await updateDoc(doc(db, 'products', prod.id), { stock: Math.max(0, prod.stock - c.qty) });
        } catch (stockErr) {
          console.warn('Stock update warning:', stockErr);
        }
      }
    }

    showToast(
      furnLang === 'am'
        ? (isOrder ? '✅ ትዕዛዝ ተመዝግቧል' : '✅ ሽያጭ ተመዝግቧል')
        : (isOrder ? '✅ Order saved' : '✅ Sale completed')
    );

    cart = [];
    renderCart();
    if (document.getElementById('orderCustomer')) document.getElementById('orderCustomer').value = '';
    if (document.getElementById('orderPhone')) document.getElementById('orderPhone').value = '';
    if (document.getElementById('orderJobNote')) document.getElementById('orderJobNote').value = '';
    if (document.getElementById('orderPaid')) document.getElementById('orderPaid').value = '';
    if (document.getElementById('orderDate')) document.getElementById('orderDate').value = todayStr();
    if (document.getElementById('orderPaymentType')) document.getElementById('orderPaymentType').value = 'cash';
  } catch (e) {
    showToast('❌ ' + e.message, 'error');
  }
}

// ═══════════════════════════════════════════
// 📜 SALES & ORDERS HISTORY (STATUS, EDIT & DELETE)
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

function setOrderStatusFilter(status, btn) {
  orderStatusFilter = status;
  document.querySelectorAll('#orderStatusChips .date-chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  ordersPage = 1;
  renderOrders();
}

async function toggleOrderDeliveryStatus(id) {
  const sale = allSales.find(s => s.id === id);
  if (!sale || sale.entryType !== 'order') return;
  const currentStatus = getOrderStatus(sale);
  const nextStatus = currentStatus === 'delivered' ? 'ordered' : 'delivered';
  try {
    const payload = {
      orderStatus: nextStatus,
      status: nextStatus,
      updatedAt: serverTimestamp()
    };
    if (nextStatus === 'delivered') {
      payload.deliveredAt = todayStr();
    }
    await updateDoc(doc(db, 'sales', id), payload);
    showToast(
      furnLang === 'am'
        ? (nextStatus === 'delivered' ? '✅ ትዕዛዙ ተረክቧል (Delivered)' : '⏳ ወደ በትዕዛዝ ላይ (Ordered) ተመልሷል')
        : (nextStatus === 'delivered' ? '✅ Marked as Delivered' : '⏳ Marked as Ordered')
    );
  } catch (e) {
    showToast('❌ ' + e.message, 'error');
  }
}

function renderOrders() {
  const el = document.getElementById('ordersList');
  if (!el) return;
  const search = (document.getElementById('searchOrders')?.value || '').toLowerCase();
  let filtered = [...allSales];

  if (orderDateFilter === 'recent') {
    const today = todayStr();
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
    filtered = filtered.filter(o => {
      const d = normalizeDateStr(o.date);
      const od = getPaymentEffectiveDate(o);
      return d === today || d === yesterdayStr || od === today || od === yesterdayStr || o.entryType === 'order';
    });
  } else if (orderDateFilter === 'date') {
    const d = document.getElementById('orderFilterDate').value;
    if (d) filtered = filtered.filter(o => normalizeDateStr(o.date) === d);
  } else if (orderDateFilter === 'month') {
    const m = document.getElementById('orderFilterMonth').value;
    if (m) filtered = filtered.filter(o => normalizeDateStr(o.date).startsWith(m));
  }

  if (orderStatusFilter === 'ordered') {
    filtered = filtered.filter(o => o.entryType === 'order' && getOrderStatus(o) === 'ordered');
  } else if (orderStatusFilter === 'delivered') {
    filtered = filtered.filter(o => o.entryType === 'order' && getOrderStatus(o) === 'delivered');
  }

  if (search) {
    filtered = filtered.filter(o =>
      (o.customer || '').toLowerCase().includes(search) ||
      (o.jobNote || '').toLowerCase().includes(search) ||
      (o.items || []).some(i => (i.name || '').toLowerCase().includes(search))
    );
  }

  if (filtered.length === 0) {
    el.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text-muted);">${t('noOrders')}</div>`;
    renderPagination('ordersPagination', 0, ordersPage, ordersPerPage, (p) => { ordersPage = p; renderOrders(); }, (pp) => { ordersPerPage = pp; ordersPage = 1; renderOrders(); });
    return;
  }

  const totalPages = Math.ceil(filtered.length / ordersPerPage);
  if (ordersPage > totalPages) ordersPage = totalPages;
  const start = (ordersPage - 1) * ordersPerPage;
  const paginated = filtered.slice(start, start + ordersPerPage);

  el.innerHTML = paginated.map(o => {
    const isOrder = o.entryType === 'order';
    const itemsList = (o.items || []).map(i => `${esc(i.name)} × ${i.qty} = ${money(i.total)} ETB`).join('<br>');
    const unpaid = (parseFloat(o.unpaidAmount) || 0);
    const status = getOrderStatus(o);

    const modeBadge = isOrder
      ? `<span style="font-size:11px; padding:2px 8px; border-radius:999px; background:rgba(245,158,11,0.15); color:var(--warning); font-weight:700;">${t('modeOrder')}</span>`
      : `<span style="font-size:11px; padding:2px 8px; border-radius:999px; background:rgba(16,185,129,0.15); color:var(--success); font-weight:700;">${t('modeSale')}</span>`;

    const statusBadge = isOrder
      ? (status === 'delivered'
          ? `<span style="font-size:11px; padding:2px 8px; border-radius:999px; background:rgba(16,185,129,0.16); color:var(--success); font-weight:700;">${t('statusDeliveredBadge')}</span>`
          : `<span style="font-size:11px; padding:2px 8px; border-radius:999px; background:rgba(59,130,246,0.16); color:var(--info); font-weight:700;">${t('statusOrderedBadge')}</span>`)
      : '';

    const deliverActionBtn = isOrder
      ? (status === 'delivered'
          ? `<button type="button" onclick="window.toggleOrderDeliveryStatus('${o.id}')" style="background:rgba(245,158,11,0.14); color:var(--warning); padding:6px 10px; border-radius:8px; border:none; cursor:pointer; font-size:12px; font-weight:600;">${t('markOrderedBtn')}</button>`
          : `<button type="button" onclick="window.toggleOrderDeliveryStatus('${o.id}')" style="background:rgba(16,185,129,0.16); color:var(--success); padding:6px 10px; border-radius:8px; border:none; cursor:pointer; font-size:12px; font-weight:700;">${t('markDeliveredBtn')}</button>`)
      : '';

    const dateBadgeLabel = isOrder
      ? `🚚 ${furnLang === 'am' ? 'ማስረከቢያ' : 'Delivery'}: ${esc(normalizeDateStr(o.date) || '-')}`
      : `📅 ${esc(normalizeDateStr(o.date) || '-')}`;

    const customerDisplay = o.customer
      ? `<button type="button" onclick="window.showCustomerProfile('${escJs(o.customer)}')" style="background:none; border:none; padding:0; color:var(--primary); font-weight:700; font-size:14px; cursor:pointer; text-decoration:underline;">👤 ${esc(o.customer)}</button>`
      : `<span class="order-card-customer">${furnLang === 'am' ? '🏷️ ዝግጁ ሽያጭ (Walk-in)' : '🏷️ Ready Sale (Walk-in)'}</span>`;

    return `<div class="order-card" style="border-left: 4px solid ${isOrder ? (status === 'delivered' ? 'var(--success)' : 'var(--warning)') : 'var(--primary)'};">
      <div class="order-card-header">
        <div>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">${customerDisplay}${modeBadge}${statusBadge}</div>
          <div class="order-card-phone">${o.customerPhone ? `📞 ${esc(o.customerPhone)}` : ''}${o.jobNote ? `${o.customerPhone ? ' • ' : ''}📝 ${esc(o.jobNote)}` : ''}</div>
        </div>
        <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px;"><div class="order-card-pickup">${dateBadgeLabel}</div></div>
      </div>
      <div class="order-card-items">${itemsList}</div>
      <div class="order-card-footer">
        <div><span class="order-card-total">${t('totalLbl')} ${money(o.total)} ETB</span><div style="margin-top:4px;"><span class="order-card-paid">✅ ${t('paidLbl')}: ${money(o.paidAmount || 0)}</span><span style="font-size:11px; color:var(--text-muted); margin-left:8px;">${o.paymentType === 'transfer' ? t('transferOpt') : t('cashOpt')}</span>${unpaid > 0.01 ? `<br><span class="order-card-unpaid">⚠️ ${t('unpaidBadge')}: ${money(unpaid)}</span>` : ''}</div></div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; justify-content:flex-end;">
          ${deliverActionBtn}
          <button type="button" onclick="window.openEditSaleModal('${o.id}')" style="background:rgba(59,130,246,0.12); color:var(--info); padding:6px 10px; border-radius:8px; border:none; cursor:pointer; font-size:12px; font-weight:600;">${t('editBtn')}</button>
          <button type="button" onclick="window.deleteSaleOrder('${o.id}')" style="background:rgba(239,68,68,0.12); color:var(--danger); padding:6px 10px; border-radius:8px; border:none; cursor:pointer; font-size:12px; font-weight:600;">${t('deleteBtn')}</button>
        </div>
      </div>
    </div>`;
  }).join('');

  renderPagination('ordersPagination', filtered.length, ordersPage, ordersPerPage, (p) => { ordersPage = p; renderOrders(); }, (pp) => { ordersPerPage = pp; ordersPage = 1; renderOrders(); });
}

function openEditSaleModal(id) {
  const sale = allSales.find(s => s.id === id);
  if (!sale) return;
  editingSaleId = id;
  const isOrder = sale.entryType === 'order';
  document.getElementById('editSaleModalTitle').textContent = t('editSaleTitle');
  document.getElementById('editSaleTotalPreview').textContent = `${t('totalLbl')} ${money(sale.total || 0)} ETB`;
  document.getElementById('editSaleCustomer').value = sale.customer || '';
  document.getElementById('editSalePhone').value = sale.customerPhone || '';
  document.getElementById('editSaleNote').value = sale.jobNote || '';
  document.getElementById('editSaleDateLbl').textContent = isOrder ? t('deliveryDateLbl') : t('dateLbl');
  document.getElementById('editSaleDate').value = normalizeDateStr(sale.date) || todayStr();

  const statusWrap = document.getElementById('editSaleStatusWrapper');
  if (statusWrap) statusWrap.style.display = isOrder ? 'block' : 'none';
  if (document.getElementById('editSaleOrderStatus')) {
    document.getElementById('editSaleOrderStatus').value = getOrderStatus(sale);
  }

  document.getElementById('editSalePaymentType').value = sale.paymentType || 'cash';
  document.getElementById('editSalePaid').value = sale.paidAmount ?? (sale.total || 0);
  document.getElementById('saveEditedSaleBtn').textContent = t('saveChangesBtn');
  document.getElementById(EDIT_SALE_MODAL_ID)?.classList.add('open');
}

function closeEditSaleModal() {
  document.getElementById(EDIT_SALE_MODAL_ID)?.classList.remove('open');
  editingSaleId = null;
}

async function saveEditedSale() {
  if (!editingSaleId) return;
  const sale = allSales.find(s => s.id === editingSaleId);
  if (!sale) return;

  const isOrder = sale.entryType === 'order';
  const customer = document.getElementById('editSaleCustomer').value.trim();
  const customerPhone = document.getElementById('editSalePhone').value.trim();
  const jobNote = document.getElementById('editSaleNote').value.trim();
  const date = normalizeDateStr(document.getElementById('editSaleDate').value);
  const paymentType = document.getElementById('editSalePaymentType').value || 'cash';
  const orderStatus = isOrder ? (document.getElementById('editSaleOrderStatus')?.value || 'ordered') : 'completed';
  const total = parseFloat(sale.total) || 0;
  let paidAmount = parseFloat(document.getElementById('editSalePaid').value);
  if (isNaN(paidAmount) || paidAmount < 0) paidAmount = 0;

  if (!date) return showToast(furnLang === 'am' ? 'ቀን ያስፈልጋል' : 'Date is required', 'error');
  if (paidAmount > total + 0.0001) return showToast(furnLang === 'am' ? 'የተከፈለው ከጠቅላላ መብለጥ አይችልም' : 'Paid amount cannot exceed total', 'error');

  const unpaidAmount = Math.max(0, total - paidAmount);

  try {
    const updatePayload = {
      customer,
      customerPhone,
      jobNote,
      date,
      paymentType,
      paidAmount,
      unpaidAmount,
      updatedAt: serverTimestamp()
    };

    if (isOrder) {
      updatePayload.deliveryDate = date;
      updatePayload.orderStatus = orderStatus;
      updatePayload.status = orderStatus;
      if (!sale.orderDate) {
        updatePayload.orderDate = normalizeDateStr(sale.createdAt) || todayStr();
      }
    }

    await updateDoc(doc(db, 'sales', editingSaleId), updatePayload);

    if (customer && (isOrder || unpaidAmount > 0.01)) {
      await setDoc(
        doc(db, 'customers', state.tenantId + '_' + customer),
        { name: customer, phone: customerPhone, tenantId: state.tenantId, hasOrderOrDebt: true, updatedAt: serverTimestamp() },
        { merge: true }
      );
    }

    showToast(furnLang === 'am' ? '✅ ተሻሽሏል' : '✅ Updated');
    closeEditSaleModal();
  } catch (e) { showToast('❌ ' + e.message, 'error'); }
}

async function deleteSaleOrder(id) {
  const sale = allSales.find(s => s.id === id);
  const label = sale?.customer ? `${sale.customer} (${money(sale.total || 0)} ETB)` : `${money(sale?.total || 0)} ETB`;
  const msg = furnLang === 'am' ? `"${label}" ሽያጭ/ትዕዛዝን ማጥፋት?` : `Delete sale/order "${label}"?`;
  if (!confirm(msg)) return;
  try {
    await deleteDoc(doc(db, 'sales', id));
    showToast(furnLang === 'am' ? '✅ ተጠፍቷል' : '✅ Deleted');
  } catch (e) { showToast('❌ Error', 'error'); }
}

// ═══════════════════════════════════════════
// 👥 CUSTOMERS (ORDER ወይም ዕዳ ያላቸው ብቻ)
// ═══════════════════════════════════════════
function getCustomerStats(name) {
  const sales = allSales.filter(s => s.customer === name);
  const totalPaid = sales.reduce((s, x) => s + (parseFloat(x.paidAmount) || 0), 0);
  const totalDebt = sales.reduce((s, x) => s + (parseFloat(x.unpaidAmount) || 0), 0);
  const hasOrder = sales.some(s => s.entryType === 'order');
  return { sales, totalPaid, totalDebt, orderCount: sales.length, hasOrder };
}

function isEligibleCustomer(name) {
  if (!name) return false;
  const stats = getCustomerStats(name);
  return stats.hasOrder || stats.totalDebt > 0.01;
}

function renderCustomersList() {
  const el = document.getElementById('customersListContainer');
  if (!el) return;
  const search = (document.getElementById('searchCustomers')?.value || '').toLowerCase();
  const map = {};

  allSales.forEach(s => {
    if (!s.customer) return;
    if (!isEligibleCustomer(s.customer)) return;
    if (!map[s.customer]) {
      const saved = allCustomers.find(c => c.name === s.customer);
      map[s.customer] = { name: s.customer, phone: saved?.phone || s.customerPhone || '', id: saved?.id || null };
    }
  });

  let list = Object.values(map);
  if (search) list = list.filter(c => c.name.toLowerCase().includes(search));

  const totalBalance = list.reduce((sum, c) => sum + getCustomerStats(c.name).totalDebt, 0);
  const balEl = document.getElementById('custTotalBalance');
  if (balEl) balEl.textContent = money(totalBalance) + ' ETB';

  if (list.length === 0) {
    el.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text-muted);">${t('noCustomers')}</div>`;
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
    return `<div class="customer-card" onclick="window.showCustomerProfile('${escJs(c.name)}')"><div class="customer-row"><div class="customer-info"><div class="customer-name">👤 ${esc(c.name)}</div><div class="customer-meta">📞 ${esc(c.phone || '-')} | 🛒 ${stats.orderCount} ${t('salesCountLbl')} | 💰 ${money(stats.totalPaid)} ${t('paidShortLbl')}</div></div>${stats.totalDebt > 0.01 ? `<div class="customer-debt-badge">⚠️ ${money(stats.totalDebt)}</div>` : '<div style="color:var(--success); font-size:20px;">✓</div>'}</div></div>`;
  }).join('');

  renderPagination('customersPagination', list.length, customersPage, customersPerPage, (p) => { customersPage = p; renderCustomersList(); }, (pp) => { customersPerPage = pp; customersPage = 1; renderCustomersList(); });
}

function showCustomerProfile(name) {
  currentCustomerName = name;
  const stats = getCustomerStats(name);
  const custData = allCustomers.find(c => c.name === name) || {};
  const ordersHtml = stats.sales.length === 0
    ? `<p style="text-align:center; color:var(--text-muted); padding:20px;">${t('noPurchaseHist')}</p>`
    : [...stats.sales].sort((a, b) => new Date(b.date) - new Date(a.date)).map(o => {
      const unpaid = (parseFloat(o.unpaidAmount) || 0);
      const isOrder = o.entryType === 'order';
      const status = getOrderStatus(o);
      const kindTag = isOrder
        ? `[${t('modeOrder')} • ${status === 'delivered' ? t('statusDeliveredBadge') : t('statusOrderedBadge')}]`
        : `[${t('modeSale')}]`;
      const dateText = isOrder
        ? `🚚 ${furnLang === 'am' ? 'ማስረከቢያ' : 'Delivery'}: ${esc(normalizeDateStr(o.date))}`
        : `📅 ${esc(normalizeDateStr(o.date))}`;
      return `<div class="history-item"><div class="history-row"><span class="history-date">${dateText} <small style="color:var(--text-muted);">${kindTag}</small></span><span class="history-amount" style="color:var(--primary);">${money(o.total)} ETB</span></div><div class="history-items">${(o.items || []).map(i => `${esc(i.name)} × ${i.qty}`).join(' • ')}${o.jobNote ? ` • 📝 ${esc(o.jobNote)}` : ''}</div><div class="history-badge"><span style="color:var(--success); font-weight:600;">✅ ${t('paidLbl')}: ${money(o.paidAmount || 0)}</span>${unpaid > 0.01 ? ` | <span style="color:var(--danger); font-weight:600;">⚠️ ${t('unpaidBadge')}: ${money(unpaid)}</span>` : ''}</div></div>`;
    }).join('');

  const bodyEl = document.getElementById('customerProfileBody');
  if (bodyEl) {
    bodyEl.innerHTML = `
      <div class="profile-header"><div class="profile-avatar">👤</div><div class="profile-name">${esc(name)}</div><div class="profile-phone">📞 ${esc(custData.phone || stats.sales[0]?.customerPhone || '-')}</div></div>
      <div class="profile-stats"><div class="profile-stat"><div class="label">${t('salesLabel')}</div><div class="value">${stats.orderCount}</div></div><div class="profile-stat paid"><div class="label">${t('paidLbl')}</div><div class="value">${money(stats.totalPaid)}</div></div><div class="profile-stat debt"><div class="label">${t('unpaidBadge')}</div><div class="value">${money(stats.totalDebt)}</div></div></div>
      ${stats.totalDebt > 0.01 ? `
        <div class="payment-form">
          <h4>${t('recordPayTitle')}</h4>
          <label class="field-label" style="margin-top:0;">${t('payTypeLbl')}</label>
          <div class="payment-type-selector"><button type="button" class="payment-type-btn active" id="payTypeCash" onclick="window.setPaymentType('cash')">${t('cashOpt')}</button><button type="button" class="payment-type-btn" id="payTypeTransfer" onclick="window.setPaymentType('transfer')">${t('transferOpt')}</button></div>
          <input type="hidden" id="paymentType" value="cash">
          <label class="field-label">${t('amountLbl')}</label>
          <input type="number" id="paymentAmount" placeholder="0.00" step="any" max="${stats.totalDebt}">
          <label class="field-label">${t('dateLbl').replace(' *', '')}</label>
          <input type="date" id="paymentDate" value="${todayStr()}">
          <button class="btn btn-success" onclick="window.recordPayment('${escJs(name)}')" style="margin-top:12px;">${t('recordPayBtn')}</button>
        </div>
      ` : ''}
      <div class="history-section"><h4>${t('purchaseHistTitle')}</h4>${ordersHtml}</div>
      <div style="display:flex; gap:8px; margin-top:16px;"><button class="btn btn-outline" onclick="window.editCustomer('${escJs(name)}')" style="margin-top:0;">${t('editBtn')}</button><button class="btn btn-danger" onclick="window.deleteCustomer('${escJs(name)}')" style="margin-top:0;">${t('deleteBtn')}</button></div>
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
  const date = normalizeDateStr(document.getElementById('paymentDate').value);
  const paymentType = document.getElementById('paymentType').value;
  if (isNaN(amount) || amount <= 0) return showToast(furnLang === 'am' ? 'ትክክል ያለው መጠን ያስፈልጋል' : 'Valid amount is required', 'error');
  if (!date) return showToast(furnLang === 'am' ? 'ቀን ያስፈልጋል' : 'Date is required', 'error');
  const stats = getCustomerStats(name);
  if (amount > stats.totalDebt + 0.0001) return showToast(furnLang === 'am' ? 'ከቀሪ ክፍያ መብለጥ አይችልም' : 'Cannot exceed remaining balance', 'error');

  (async () => {
    try {
      let remaining = amount;
      const unpaidOrders = [...stats.sales].filter(o => (parseFloat(o.unpaidAmount) || 0) > 0.01).sort((a, b) => new Date(a.date) - new Date(b.date));
      for (const order of unpaidOrders) {
        if (remaining <= 0) break;
        const toPay = Math.min(remaining, parseFloat(order.unpaidAmount) || 0);
        await updateDoc(doc(db, 'sales', order.id), {
          paidAmount: (parseFloat(order.paidAmount) || 0) + toPay,
          unpaidAmount: Math.max(0, (parseFloat(order.unpaidAmount) || 0) - toPay)
        });
        remaining -= toPay;
      }
      await addDoc(collection(db, 'payments'), { tenantId: state.tenantId, customer: name, amount, date, paymentType, createdAt: serverTimestamp() });
      showToast(furnLang === 'am' ? `✅ ${money(amount)} ETB ተከፍሏል` : `✅ ${money(amount)} ETB recorded`);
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
  if (!name) return showToast(furnLang === 'am' ? 'ስም ያስፈልጋል' : 'Name is required', 'error');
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
    showToast(furnLang === 'am' ? '✅ ተሻሽሏል' : '✅ Updated');
    closeEditCustomerModal();
  } catch (e) { showToast('❌ ' + e.message, 'error'); }
}

async function deleteCustomer(name) {
  const msg = furnLang === 'am' ? `"${name}" ን ከደንበኞች ዝርዝር ማጥፋት? (የሽያጭ ታሪክ አይጠፋም)` : `Remove "${name}" from customers? (Sales history stays)`;
  if (!confirm(msg)) return;
  try {
    await deleteDoc(doc(db, 'customers', state.tenantId + '_' + name));
    showToast(furnLang === 'am' ? '✅ ተጠፍቷል' : '✅ Deleted');
    closeCustomerProfile();
  } catch (e) { showToast('❌ Error', 'error'); }
}

// ═══════════════════════════════════════════
// 💸 EXPENSES & 📊 REPORTS & ⚙️ SETTINGS
// ═══════════════════════════════════════════
async function addExpense() {
  const category = document.getElementById('expCategory').value.trim();
  const amount = parseFloat(document.getElementById('expAmount').value);
  const date = normalizeDateStr(document.getElementById('expDate').value);
  const note = document.getElementById('expNote').value.trim();
  if (!category) return showToast(furnLang === 'am' ? 'ምድብ ያስፈልጋል' : 'Category is required', 'error');
  if (isNaN(amount) || amount <= 0) return showToast(furnLang === 'am' ? 'ትክክል ያለው መጠን ያስፈልጋል' : 'Valid amount is required', 'error');
  if (!date) return showToast(furnLang === 'am' ? 'ቀን ያስፈልጋል' : 'Date is required', 'error');
  try {
    await addDoc(collection(db, 'expenses'), { tenantId: state.tenantId, category, amount, date, note, createdAt: serverTimestamp() });
    document.getElementById('expCategory').value = '';
    document.getElementById('expAmount').value = '';
    document.getElementById('expNote').value = '';
    document.getElementById('expDate').value = todayStr();
    showToast(furnLang === 'am' ? '✅ ወጪ ተመዝግቧል' : '✅ Expense saved');
  } catch (e) { showToast('❌ ' + e.message, 'error'); }
}

function setExpenseDateFilter(filter, btn) {
  expenseDateFilter = filter;
  document.querySelectorAll('#panel4 .date-chip').forEach(c => c.classList.remove('active'));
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
  const msg = furnLang === 'am' ? 'ወጪውን ማጥፋት?' : 'Delete this expense?';
  if (!confirm(msg)) return;
  try { await deleteDoc(doc(db, 'expenses', id)); showToast(furnLang === 'am' ? '✅ ተጠፍቷል' : '✅ Deleted'); } catch (e) { showToast('❌ Error', 'error'); }
}

function renderExpenses() {
  const el = document.getElementById('expenseList');
  if (!el) return;
  const search = (document.getElementById('searchExpense')?.value || '').toLowerCase();
  let filtered = [...allExpenses];
  if (expenseDateFilter === 'recent') {
    const today = todayStr();
    filtered = filtered.filter(e => normalizeDateStr(e.date) === today);
  } else if (expenseDateFilter === 'date') {
    const d = document.getElementById('expenseFilterDate').value;
    if (d) filtered = filtered.filter(e => normalizeDateStr(e.date) === d);
  } else if (expenseDateFilter === 'month') {
    const m = document.getElementById('expenseFilterMonth').value;
    if (m) filtered = filtered.filter(e => normalizeDateStr(e.date).startsWith(m));
  }
  if (search) filtered = filtered.filter(e => (e.category || '').toLowerCase().includes(search) || (e.note || '').toLowerCase().includes(search));
  filtered.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

  const filteredTotal = filtered.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
  const allTotal = allExpenses.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
  if (document.getElementById('expMonthTotal')) document.getElementById('expMonthTotal').textContent = money(filteredTotal);
  if (document.getElementById('expAllTotal')) document.getElementById('expAllTotal').textContent = money(allTotal);

  if (filtered.length === 0) {
    el.innerHTML = `<div style="text-align:center; padding:30px; color:var(--text-muted);">${t('noExpenses')}</div>`;
    renderPagination('expensesPagination', 0, expensesPage, expensesPerPage, (p) => { expensesPage = p; renderExpenses(); }, (pp) => { expensesPerPage = pp; expensesPage = 1; renderExpenses(); });
    return;
  }

  const totalPages = Math.ceil(filtered.length / expensesPerPage);
  if (expensesPage > totalPages) expensesPage = totalPages;
  const start = (expensesPage - 1) * expensesPerPage;
  const paginated = filtered.slice(start, start + expensesPerPage);

  el.innerHTML = paginated.map(e => `<div style="display:flex; justify-content:space-between; align-items:center; padding:12px; border-bottom:1px solid var(--border); gap:12px;"><div style="flex:1; min-width:0;"><div style="font-weight:600; font-size:13px; color:var(--text-main);">${esc(e.category)}</div><div style="font-size:11.5px; color:var(--text-muted); margin-top:2px;">📅 ${esc(normalizeDateStr(e.date))}${e.note ? ' • 📝 ' + esc(e.note) : ''}</div></div><div style="font-weight:800; font-size:14px; color:var(--danger); white-space:nowrap;">${money(e.amount)} ETB</div><button onclick="window.deleteExpense('${e.id}')" style="background:rgba(239,68,68,0.1); color:var(--danger); padding:4px 8px; border-radius:6px; border:none; cursor:pointer;">🗑️</button></div>`).join('');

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
  let prefix = todayStr(); let label = t('dailyLbl');
  if (reportType === 'daily') { prefix = document.getElementById('reportDate').value || todayStr(); label = `${t('dailyLbl')} (${prefix})`; }
  else if (reportType === 'monthly') { prefix = document.getElementById('reportMonth').value || thisMonthStr(); label = `${t('monthlyLbl')} (${prefix})`; }
  else { prefix = document.getElementById('reportYear').value || thisYearStr(); label = `${t('yearlyLbl')} (${prefix})`; }

  const periodSales = allSales.filter(o => getPaymentEffectiveDate(o).startsWith(prefix));
  const periodExpenses = allExpenses.filter(e => normalizeDateStr(e.date).startsWith(prefix));
  const periodPayments = allPayments.filter(p => normalizeDateStr(p.date).startsWith(prefix));

  const salesRevenue = periodSales.reduce((s, o) => s + (parseFloat(o.paidAmount) || 0), 0);
  const extraPaymentsRevenue = periodPayments.reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);
  const revenue = salesRevenue + extraPaymentsRevenue;
  const expenses = periodExpenses.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
  const unpaid = periodSales.reduce((s, o) => s + (parseFloat(o.unpaidAmount) || 0), 0);
  const profit = revenue - expenses;

  const cashSales = periodSales.filter(o => (o.paymentType || 'cash') === 'cash').reduce((s, o) => s + (parseFloat(o.paidAmount) || 0), 0);
  const cashPayments = periodPayments.filter(p => (p.paymentType || 'cash') === 'cash').reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);
  const cashTotal = cashSales + cashPayments;

  const transferSales = periodSales.filter(o => o.paymentType === 'transfer').reduce((s, o) => s + (parseFloat(o.paidAmount) || 0), 0);
  const transferPayments = periodPayments.filter(p => p.paymentType === 'transfer').reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);
  const transferTotal = transferSales + transferPayments;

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
    showToast(furnLang === 'am' ? '✅ ተቀምጧል' : '✅ Saved');
  } catch (e) { showToast('❌ ' + e.message, 'error'); }
}

// ═══════════════════════════════════════════
// 🔢 PAGINATION
// ═══════════════════════════════════════════
function renderPagination(containerId, totalItems, currentPage, perPage, onPageChange, onPerPageChange) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  el.innerHTML = `<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; justify-content:center; margin-top:12px;"><span style="font-size:12px; color:var(--text-muted);">${t('showLbl')}</span><select onchange="(${onPerPageChange.toString()})(parseInt(this.value))" style="width:auto; padding:4px 8px; font-size:12px; border-radius:6px;">${[10, 25, 50].map(n => `<option value="${n}" ${n === perPage ? 'selected' : ''}>${n}</option>`).join('')}</select><span style="font-size:12px; color:var(--text-muted);">| ${totalItems} ${t('totalLblShort')} | ${t('pageLbl')} ${currentPage} ${t('ofLbl')} ${totalPages}</span><button onclick="(${onPageChange.toString()})(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''} style="padding:4px 10px; font-size:12px; border-radius:6px; border:1px solid var(--border); background:var(--card-bg); color:var(--text-main); cursor:pointer;">${t('prevBtn')}</button><button onclick="(${onPageChange.toString()})(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''} style="padding:4px 10px; font-size:12px; border-radius:6px; border:1px solid var(--border); background:var(--card-bg); color:var(--text-main); cursor:pointer;">${t('nextBtn')}</button></div>`;
}
