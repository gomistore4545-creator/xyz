  const SUPABASE_URL = 'https://ojoscbkedcfqplrwohmg.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9qb3NjYmtlZGNmcXBscndvaG1nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODczOTQ1NjQsImV4cCI6MjEwMjk3MDU2NH0.7FmLqXcA4FFllKeiPaGLzsmWjjEgqQyYkwJS4c6NODc';
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  // ===== EmailJS Configuration =====
  // 1. Sign up at https://www.emailjs.com
  // 2. Replace the values below with your own IDs from the EmailJS dashboard
  const EMAILJS_PUBLIC_KEY = 'YOUR_PUBLIC_KEY';
  const EMAILJS_SERVICE_ID  = 'YOUR_SERVICE_ID';
  const EMAILJS_TEMPLATE_ID = 'YOUR_TEMPLATE_ID';

  (function() {
    if (window.emailjs && EMAILJS_PUBLIC_KEY !== 'YOUR_PUBLIC_KEY') {
      emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
    }
  })();

  // Sends an order notification email. Falls back silently if EmailJS isn't configured yet.
  function sendOrderEmail(order) {
    if (!window.emailjs || EMAILJS_PUBLIC_KEY === 'YOUR_PUBLIC_KEY') {
      console.warn('EmailJS not configured yet — skipping email notification.');
      return;
    }
    emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
      name: order.name,
      mobile: order.mobile,
      address: order.address,
      city: order.city,
      postal: order.postal,
      product_name: order.productName,
      price: order.price,
      date: order.date
    }).then(function() {
      console.log('Order email sent successfully.');
    }).catch(function(err) {
      console.error('Order email failed:', err);
    });
  }

let currentSlide = 0;
const slides = document.querySelectorAll('.carousel-item');
const dots = document.querySelectorAll('.carousel-dot');

// Master product data. Prices are stored in PKR (Pakistani Rupees).
// Products & orders now live in Supabase (shared database) instead of
// localStorage, so changes made from the admin panel are visible to every
// visitor/browser, not just the one that made the change.
let products = [];
let orders = [];

// Converts a Supabase products row (description) into the shape the rest of
// this file expects (desc).
function dbRowToProduct(row) {
  return {
    id: row.id,
    name: row.name,
    badge: row.badge,
    price: Number(row.price),
    desc: row.description,
    image: row.image,
    featured: row.featured,
    locked: row.locked
  };
}

async function loadProductsFromDB() {
  try {
    const { data, error } = await sb.from('products').select('*').order('id', { ascending: true });
    if (error) {
      console.error('Failed to load products from Supabase: ' + (error.message || JSON.stringify(error)) + ' | code: ' + error.code + ' | details: ' + error.details + ' | hint: ' + error.hint);
      return;
    }
    products = (data || []).map(dbRowToProduct);
  } catch (e) {
    console.error('Exception while loading products from Supabase: ' + (e && e.message ? e.message : String(e)));
  }
}

async function loadOrdersFromDB() {
  try {
    const { data, error } = await sb.from('orders').select('*').order('created_at', { ascending: false });
    if (error) {
      console.error('Failed to load orders from Supabase: ' + (error.message || JSON.stringify(error)) + ' | code: ' + error.code + ' | details: ' + error.details + ' | hint: ' + error.hint);
      return;
    }
    orders = (data || []).map(row => ({
      productId: row.product_id,
      productName: row.product_name,
      price: Number(row.price),
      name: row.name,
      mobile: row.mobile,
      address: row.address,
      city: row.city,
      postal: row.postal,
      status: row.status,
      date: row.created_at ? new Date(row.created_at).toLocaleString() : '',
      dbId: row.id
    }));
  } catch (e) {
    console.error('Exception while loading orders from Supabase: ' + (e && e.message ? e.message : String(e)));
  }
}

// Kicks off the initial data load, then renders everything that depends on
// products/orders once the data has actually arrived.
async function initDataAndRender() {
  await Promise.all([loadProductsFromDB(), loadOrdersFromDB()]);
  renderPrices();
  renderFeatured();
  renderComingSoon();
  if (typeof renderOrdersTable === 'function') renderOrdersTable();
  if (typeof buildAdminTable === 'function') buildAdminTable();
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2200);
}

/* ---------------- Cart ---------------- */
let cart = [];
try {
  cart = JSON.parse(localStorage.getItem('prestigeCart')) || [];
} catch (e) {
  cart = [];
}

function saveCart() {
  try {
    localStorage.setItem('prestigeCart', JSON.stringify(cart));
  } catch (e) { /* ignore storage errors */ }
}

function addToCart(pid) {
  const product = products.find(p => p.id === pid);
  if (!product) return;
  const existing = cart.find(item => item.id === pid);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ id: product.id, name: product.name, price: product.price, qty: 1 });
  }
  saveCart();
  renderCart();
  showToast(product.name + ' added to cart!');
}

function updateCartQty(pid, delta) {
  const item = cart.find(i => i.id === pid);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    cart = cart.filter(i => i.id !== pid);
  }
  saveCart();
  renderCart();
}

function removeFromCart(pid) {
  cart = cart.filter(i => i.id !== pid);
  saveCart();
  renderCart();
}

function renderCart() {
  const cartItemsEl = document.getElementById('cartItems');
  const cartCountEl = document.getElementById('cartCount');
  const cartTotalEl = document.getElementById('cartTotal');

  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  cartCountEl.textContent = totalQty;
  cartCountEl.classList.toggle('show', totalQty > 0);

  if (cart.length === 0) {
    cartItemsEl.innerHTML = '<div class="cart-empty">Your cart is empty.</div>';
  } else {
    cartItemsEl.innerHTML = '';
    cart.forEach(item => {
      const row = document.createElement('div');
      row.className = 'cart-row';

      const priceEl = document.getElementById('cardPrice' + item.id);
      const cardImg = priceEl ? priceEl.closest('.product-card').querySelector('.product-image img') : null;

      row.innerHTML = `
        <img src="${cardImg ? cardImg.src : ''}" alt="${item.name}">
        <div>
          <div class="cart-item-name">${item.name}</div>
          <div class="cart-item-price">${formatPKR(item.price)}</div>
        </div>
        <div class="cart-qty-controls">
          <button class="cart-qty-btn" data-pid="${item.id}" data-delta="-1">−</button>
          <span class="cart-qty-value">${item.qty}</span>
          <button class="cart-qty-btn" data-pid="${item.id}" data-delta="1">+</button>
        </div>
        <button class="cart-remove-btn" data-pid="${item.id}">Remove</button>
      `;
      cartItemsEl.appendChild(row);
    });

    cartItemsEl.querySelectorAll('.cart-qty-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        updateCartQty(Number(btn.dataset.pid), Number(btn.dataset.delta));
      });
    });
    cartItemsEl.querySelectorAll('.cart-remove-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        removeFromCart(Number(btn.dataset.pid));
      });
    });
  }

  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  cartTotalEl.textContent = formatPKR(total);
}

function openCart() {
  renderCart();
  document.getElementById('cartOverlay').classList.add('open');
}

function closeCart() {
  document.getElementById('cartOverlay').classList.remove('open');
}

// Called from the product-details tab when the customer submits the order form
async function saveOrder(order) {
  const { data, error } = await sb.from('orders').insert({
    product_id: order.productId,
    product_name: order.productName,
    price: order.price,
    name: order.name,
    mobile: order.mobile,
    address: order.address,
    city: order.city,
    postal: order.postal,
    status: 'pending'
  }).select().single();

  if (error) {
    console.error('Failed to save order to Supabase:', error);
    showToast('❌ Could not save order — please try again.');
    return;
  }

  orders.unshift({
    productId: data.product_id,
    productName: data.product_name,
    price: Number(data.price),
    name: data.name,
    mobile: data.mobile,
    address: data.address,
    city: data.city,
    postal: data.postal,
    status: data.status,
    date: new Date(data.created_at).toLocaleString(),
    dbId: data.id
  });
  renderOrdersTable();
  showToast('New order received: ' + order.productName);
}

function openProductDetails() {
  document.getElementById('productOverlay').classList.add('open');
}

function closeProductDetails() {
  document.getElementById('productOverlay').classList.remove('open');
}

function buildProductPageHTML(product) {
  const priceStr = formatPKR(product.price);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${product.name} - Prestige Wear</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background:#0a0e27; color:#fff; padding:40px 20px; }
  .wrap { max-width:700px; margin:0 auto; background:rgba(0,217,255,0.06); border:1px solid rgba(0,217,255,0.2); border-radius:20px; padding:40px; }
  .product-image { text-align:center; margin-bottom:30px; }
  .product-image img { max-width:100%; height:auto; max-height:350px; border-radius:15px; }
  h1 { font-size:32px; margin-bottom:10px; background:linear-gradient(135deg,#fff,#b0e0ff); -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text; line-height:1.3; }
  .badge { color:#00d9ff; text-transform:uppercase; letter-spacing:2px; font-size:13px; margin-bottom:15px; display:inline-block; background:rgba(0,217,255,0.1); padding:6px 12px; border-radius:20px; }
  .price { font-size:32px; color:#00d9ff; font-weight:700; margin-bottom:25px; }
  .desc { color:#cfe9f5; line-height:1.8; margin-bottom:30px; font-size:15px; }
  .buy-btn { background:linear-gradient(135deg,#00d9ff,#0066ff); color:#0a0e27; border:none; padding:14px 30px; border-radius:12px; font-weight:700; font-size:15px; cursor:pointer; text-transform:uppercase; letter-spacing:1px; }
  .buy-btn:hover { filter:brightness(1.1); }
  .order-form { display:none; margin-top:30px; border-top:1px solid rgba(0,217,255,0.2); padding-top:30px; }
  .order-form.show { display:block; }
  .order-form h3 { margin-bottom:16px; color:#00d9ff; }
  .order-form input { width:100%; padding:12px 14px; margin-bottom:14px; border-radius:10px; border:1px solid rgba(0,217,255,0.3); background:rgba(0,217,255,0.05); color:#fff; font-size:14px; }
  .order-form input::placeholder { color:#7f93a8; }
  .order-form .row { display:flex; gap:14px; }
  .order-form .row input { flex:1; }
  .submit-btn { background:linear-gradient(135deg,#00d9ff,#0066ff); color:#0a0e27; border:none; padding:14px 30px; border-radius:12px; font-weight:700; font-size:15px; cursor:pointer; width:100%; }
  .submit-btn:hover { filter:brightness(1.1); }
  .confirm { display:none; text-align:center; padding:30px 0; color:#00d9ff; font-size:16px; }
  .confirm.show { display:block; }
</style>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"><\/script>
</head>
<body>
  <div class="wrap">
    <div class="product-image">
      <img src="${product.image || ''}" alt="${product.name}" onerror="this.style.display='none'">
    </div>
    <div class="badge">${product.badge}</div>
    <h1>${product.name}</h1>
    <div class="price">${priceStr}</div>
    <div class="desc">${product.desc}</div>
    <button class="buy-btn" id="openFormBtn">Buy Now</button>

    <div class="order-form" id="orderForm">
      <h3>Complete Your Order</h3>
      <input type="text" id="fName" placeholder="Full Name" />
      <input type="text" id="fMobile" placeholder="Mobile Number" />
      <input type="text" id="fAddress" placeholder="Address" />
      <div class="row">
        <input type="text" id="fCity" placeholder="City" />
        <input type="text" id="fPostal" placeholder="Postal Code" />
      </div>
      <button class="submit-btn" id="submitOrderBtn">Place Order</button>
    </div>

    <div class="confirm" id="confirmMsg">✓ Your order has been placed successfully! We will contact you soon.</div>
  </div>

<script>
  document.getElementById('openFormBtn').addEventListener('click', function() {
    document.getElementById('orderForm').classList.add('show');
    this.style.display = 'none';
  });

  const SUPABASE_URL = 'https://ojoscbkedcfqplrwohmg.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9qb3NjYmtlZGNmcXBscndvaG1nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODczOTQ1NjQsImV4cCI6MjEwMjk3MDU2NH0.7FmLqXcA4FFllKeiPaGLzsmWjjEgqQyYkwJS4c6NODc';
  const popupSb = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

  document.getElementById('submitOrderBtn').addEventListener('click', async function() {
    const name = document.getElementById('fName').value.trim();
    const mobile = document.getElementById('fMobile').value.trim();
    const address = document.getElementById('fAddress').value.trim();
    const city = document.getElementById('fCity').value.trim();
    const postal = document.getElementById('fPostal').value.trim();

    if (!name || !mobile || !address || !city || !postal) {
      alert('Please fill in all fields.');
      return;
    }

    const order = {
      productId: ${product.id},
      productName: ${JSON.stringify(product.name)},
      price: ${product.price},
      name: name,
      mobile: mobile,
      address: address,
      city: city,
      postal: postal,
      date: new Date().toLocaleString()
    };

    if (window.opener && window.opener.saveOrder) {
      window.opener.saveOrder(order);
      if (window.opener.sendOrderEmail) {
        window.opener.sendOrderEmail(order);
      }
    } else if (popupSb) {
      const { error } = await popupSb.from('orders').insert({
        product_id: order.productId,
        product_name: order.productName,
        price: order.price,
        name: order.name,
        mobile: order.mobile,
        address: order.address,
        city: order.city,
        postal: order.postal,
        status: 'pending'
      });
      if (error) console.error('Failed to save order to Supabase:', error);
    }

    document.getElementById('orderForm').classList.remove('show');
    document.getElementById('confirmMsg').classList.add('show');
  });
<\/script>
</body>
</html>`;
}

function buyNow(pid) {
  window.isCartCheckout = false;
  const product = products.find(p => p.id === pid);
  if (!product) return;
  
  // Display product in overlay panel
  document.getElementById('productPanelName').textContent = product.name;
  document.getElementById('productPanelBadge').textContent = product.badge;
  document.getElementById('productPanelPrice').textContent = formatPKR(product.price);
  document.getElementById('productPanelDesc').textContent = product.desc;
  
  // Set image if available
  const img = document.getElementById('productPanelImage');
  if (product.image) {
    img.src = product.image;
    img.style.display = 'block';
  } else {
    img.style.display = 'none';
  }
  
  // Store current product ID for order submission
  window.currentProductId = pid;
  
  // Reset form
  document.getElementById('productOrderForm').classList.remove('show');
  document.getElementById('productConfirmMsg').classList.remove('show');
  document.getElementById('productPanelBuyBtn').style.display = 'block';
  
  // Open overlay
  document.getElementById('productOverlay').classList.add('open');
}

function openCartCheckout() {
  if (cart.length === 0) {
    showToast('Your cart is empty.');
    return;
  }

  window.isCartCheckout = true;

  const itemsSummary = cart.map(item => `${item.name} × ${item.qty} — ${formatPKR(item.price * item.qty)}`).join('<br>');
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  document.getElementById('productPanelName').textContent = 'Your Cart Order';
  document.getElementById('productPanelBadge').textContent = `${cart.reduce((s, i) => s + i.qty, 0)} item(s)`;
  document.getElementById('productPanelPrice').textContent = formatPKR(total);
  document.getElementById('productPanelDesc').innerHTML = itemsSummary;

  const img = document.getElementById('productPanelImage');
  img.style.display = 'none';

  // Reset form
  document.getElementById('productOrderForm').classList.remove('show');
  document.getElementById('productConfirmMsg').classList.remove('show');
  document.getElementById('productPanelBuyBtn').style.display = 'block';

  // Close cart, open buy/order overlay
  closeCart();
  document.getElementById('productOverlay').classList.add('open');
}

function addActionButtons() {
  document.querySelectorAll('.product-card').forEach(card => {
    if (card.querySelector('.product-actions')) return;
    const priceEl = card.querySelector('.product-price');
    if (!priceEl) return;
    const pid = Number(priceEl.dataset.pid);

    const actions = document.createElement('div');
    actions.className = 'product-actions';

    const cartBtn = document.createElement('button');
    cartBtn.className = 'btn-cart';
    cartBtn.textContent = 'Add to Cart';
    cartBtn.addEventListener('click', (e) => { e.stopPropagation(); addToCart(pid); });

    const buyBtn = document.createElement('button');
    buyBtn.className = 'btn-buy';
    buyBtn.textContent = 'Buy Now';
    buyBtn.addEventListener('click', (e) => { e.stopPropagation(); buyNow(pid); });

    actions.appendChild(cartBtn);
    actions.appendChild(buyBtn);
    card.appendChild(actions);
  });
}

function formatPKR(amount) {
  return 'Rs ' + Number(amount).toLocaleString('en-PK');
}

function renderPrices() {
  // Products may not have finished loading from Supabase yet — bail out
  // quietly rather than crashing (this gets called again once they load).
  if (!products || products.length === 0) return;

  // Update the floating hero watch card for whichever slide is active
  const current = products[currentSlide];
  if (!current) return;
  document.getElementById('badgeText').textContent = current.badge;
  document.getElementById('priceTag').textContent = formatPKR(current.price);
  document.getElementById('heroTitle').textContent = current.name;
  document.getElementById('heroDesc').textContent = current.desc;

  // Update every card in the "Our Collection" strip
  products.forEach(p => {
    const el = document.getElementById('cardPrice' + p.id);
    if (el) el.textContent = formatPKR(p.price);
  });
}

function renderFeatured() {
  const container = document.getElementById('featuredCarousel');
  if (!container) return;
  container.innerHTML = '';

  const featuredProducts = products.filter(p => p.featured);

  if (featuredProducts.length === 0) {
    container.innerHTML = '<div style="color:#888; padding:20px; text-align:center; width:100%;">No featured products yet. Add one from the Admin Panel.</div>';
    return;
  }

  featuredProducts.forEach(p => {
    const card = document.createElement('div');
    card.className = 'product-card';

    const imageWrap = document.createElement('div');
    imageWrap.className = 'product-image';
    imageWrap.style.position = 'relative';

    if (p.image) {
      const img = document.createElement('img');
      img.src = p.image;
      img.alt = p.name;
      imageWrap.appendChild(img);
    } else {
      imageWrap.style.height = 'auto';
      imageWrap.style.paddingTop = '24px';
      imageWrap.style.paddingBottom = '8px';
      imageWrap.style.display = 'flex';
      imageWrap.style.alignItems = 'center';
      imageWrap.style.justifyContent = 'center';
      imageWrap.innerHTML += '<div style="width:76px; height:76px; border-radius:50%; background: rgba(0,217,255,0.15); border:1px solid rgba(0,217,255,0.4); display:flex; align-items:center; justify-content:center; font-size:34px;">⌚</div>';
    }

    const featuredTag = document.createElement('div');
    featuredTag.textContent = '⭐ FEATURED';
    featuredTag.style.cssText = 'position:absolute; top:8px; left:8px; background:#00d9ff; color:#0a0a0a; font-size:11px; font-weight:700; padding:3px 10px; border-radius:20px; letter-spacing:0.5px; z-index:3;';
    imageWrap.appendChild(featuredTag);

    const nameEl = document.createElement('div');
    nameEl.className = 'product-name';
    nameEl.textContent = p.name;

    const priceEl = document.createElement('div');
    priceEl.className = 'product-price';
    priceEl.textContent = formatPKR(p.price);
    priceEl.dataset.pid = p.id;

    card.appendChild(imageWrap);
    card.appendChild(nameEl);
    card.appendChild(priceEl);
    container.appendChild(card);
  });

  addActionButtons();
}

function renderComingSoon() {
  const section = document.getElementById('comingSoon');
  const container = document.getElementById('comingSoonCarousel');
  if (!container || !section) return;
  container.innerHTML = '';

  const lockedProducts = products.filter(p => p.locked);

  // Keep the whole section hidden when there's nothing to show
  section.style.display = lockedProducts.length === 0 ? 'none' : 'block';
  if (lockedProducts.length === 0) return;

  lockedProducts.forEach(p => {
    const card = document.createElement('div');
    card.className = 'product-card locked-card';
    card.style.cursor = 'default';

    const imageWrap = document.createElement('div');
    imageWrap.className = 'product-image';
    imageWrap.style.position = 'relative';

    if (p.image) {
      const img = document.createElement('img');
      img.src = p.image;
      img.alt = p.name;
      imageWrap.appendChild(img);
    } else {
      imageWrap.style.height = 'auto';
      imageWrap.style.paddingTop = '24px';
      imageWrap.style.paddingBottom = '8px';
      imageWrap.style.display = 'flex';
      imageWrap.style.alignItems = 'center';
      imageWrap.style.justifyContent = 'center';
      imageWrap.innerHTML += '<div style="width:76px; height:76px; border-radius:50%; background: rgba(0,217,255,0.15); border:1px solid rgba(0,217,255,0.4); display:flex; align-items:center; justify-content:center; font-size:34px;">⌚</div>';
    }

    // Lock icon overlay — purely visual, not clickable
    const lockBadge = document.createElement('div');
    lockBadge.className = 'lock-badge';
    lockBadge.textContent = '🔒';
    imageWrap.appendChild(lockBadge);

    const nameEl = document.createElement('div');
    nameEl.className = 'product-name';
    nameEl.textContent = p.name;

    // No price is rendered for locked / Coming Soon products
    const tagEl = document.createElement('div');
    tagEl.className = 'coming-soon-tag';
    tagEl.textContent = '🔒 Coming Soon';

    card.appendChild(imageWrap);
    card.appendChild(nameEl);
    card.appendChild(tagEl);
    // Intentionally: no .product-price element, so addActionButtons()
    // never attaches Add to Cart / Buy Now buttons to this card, and no
    // click handler is ever wired up — the card is not clickable.
    container.appendChild(card);
  });
}

function showSlide(n) {
  slides[currentSlide].classList.remove('active');
  dots[currentSlide].classList.remove('active');

  slides[n].classList.add('active');
  dots[n].classList.add('active');

  currentSlide = n;
  renderPrices();
}

function goToSlide(n) {
  clearInterval(autoSlide);
  showSlide(n);
  autoSlide = setInterval(() => {
    showSlide((currentSlide + 1) % slides.length);
  }, 5000);
}

// Auto-rotate every 5 seconds
let autoSlide = setInterval(() => {
  showSlide((currentSlide + 1) % slides.length);
}, 5000);

addActionButtons();
renderCart();
initDataAndRender();

/* ---------------- Cart Panel wiring ---------------- */
const cartOverlay = document.getElementById('cartOverlay');
const cartOpenBtn = document.getElementById('cartOpenBtn');
const cartCloseBtn = document.getElementById('cartCloseBtn');

cartOpenBtn.addEventListener('click', openCart);
cartCloseBtn.addEventListener('click', closeCart);
document.getElementById('cartCheckoutBtn').addEventListener('click', openCartCheckout);
cartOverlay.addEventListener('click', (e) => {
  if (e.target === cartOverlay) closeCart();
});

/* ---------------- Product Details Panel ---------------- */
const productOverlay = document.getElementById('productOverlay');
const productCloseBtn = document.getElementById('productCloseBtn');
const productPanelBuyBtn = document.getElementById('productPanelBuyBtn');
const productOrderForm = document.getElementById('productOrderForm');
const productSubmitBtn = document.getElementById('productSubmitBtn');

productCloseBtn.addEventListener('click', closeProductDetails);
productOverlay.addEventListener('click', (e) => {
  if (e.target === productOverlay) closeProductDetails();
});

productPanelBuyBtn.addEventListener('click', function() {
  productOrderForm.classList.add('show');
  this.style.display = 'none';
});

productSubmitBtn.addEventListener('click', async function() {
  const name = document.getElementById('productFName').value.trim();
  const mobile = document.getElementById('productFMobile').value.trim();
  const address = document.getElementById('productFAddress').value.trim();
  const city = document.getElementById('productFCity').value.trim();
  const postal = document.getElementById('productFPostal').value.trim();

  if (!name || !mobile || !address || !city || !postal) {
    alert('Please fill in all fields.');
    return;
  }

  if (window.isCartCheckout) {
    // Create one order row per cart item in Supabase
    const rows = cart.map(item => ({
      product_id: item.id,
      product_name: `${item.name} (x${item.qty})`,
      price: item.price * item.qty,
      name: name,
      mobile: mobile,
      address: address,
      city: city,
      postal: postal,
      status: 'pending'
    }));

    const { data, error } = await sb.from('orders').insert(rows).select();
    if (error) {
      console.error('Failed to save cart orders to Supabase:', error);
      showToast('❌ Could not save order — please try again.');
      return;
    }

    const cartOrders = data.map(row => ({
      productId: row.product_id,
      productName: row.product_name,
      price: Number(row.price),
      name: row.name,
      mobile: row.mobile,
      address: row.address,
      city: row.city,
      postal: row.postal,
      date: new Date(row.created_at).toLocaleString(),
      status: row.status,
      dbId: row.id
    }));
    orders.unshift(...cartOrders);

    // Send one email summarizing the whole cart order
    if (cartOrders.length) {
      const combined = Object.assign({}, cartOrders[0], {
        productName: cartOrders.map(o => o.productName).join(', '),
        price: cartOrders.reduce((sum, o) => sum + o.price, 0)
      });
      sendOrderEmail(combined);
    }

    // Clear the cart after successful checkout
    cart = [];
    saveCart();
    renderCart();

    window.isCartCheckout = false;
  } else {
    const product = products.find(p => p.id === window.currentProductId);
    const { data, error } = await sb.from('orders').insert({
      product_id: product.id,
      product_name: product.name,
      price: product.price,
      name: name,
      mobile: mobile,
      address: address,
      city: city,
      postal: postal,
      status: 'pending'
    }).select().single();

    if (error) {
      console.error('Failed to save order to Supabase:', error);
      showToast('❌ Could not save order — please try again.');
      return;
    }

    const order = {
      productId: data.product_id,
      productName: data.product_name,
      price: Number(data.price),
      name: data.name,
      mobile: data.mobile,
      address: data.address,
      city: data.city,
      postal: data.postal,
      date: new Date(data.created_at).toLocaleString(),
      status: data.status,
      dbId: data.id
    };
    orders.unshift(order);

    sendOrderEmail(order);
  }

  if (typeof renderOrdersTable === 'function') renderOrdersTable();
  productOrderForm.classList.remove('show');
  document.getElementById('productConfirmMsg').classList.add('show');
  showToast('✓ Order placed successfully!');
});

/* ---------------- Admin Panel ---------------- */
const adminOverlay = document.getElementById('adminOverlay');
const adminOpenBtn = document.getElementById('adminOpenBtn');
const adminCloseBtn = document.getElementById('adminCloseBtn');
const adminTable = document.getElementById('adminTable');
const ordersTable = document.getElementById('ordersTable');
const tabProductsBtn = document.getElementById('tabProductsBtn');
const tabAddProductBtn = document.getElementById('tabAddProductBtn');
const tabOrdersBtn = document.getElementById('tabOrdersBtn');
const productsTabContent = document.getElementById('productsTabContent');
const addProductTabContent = document.getElementById('addProductTabContent');
const ordersTabContent = document.getElementById('ordersTabContent');

function renderOrdersTable() {
  ordersTable.innerHTML = '';
  if (orders.length === 0) {
    ordersTable.innerHTML = '<div class="order-empty">No orders yet.</div>';
    return;
  }
  orders.forEach((order, idx) => {
    const row = document.createElement('div');
    row.className = 'order-row';
    
    // Get status color
    const statusClass = `status-${order.status || 'pending'}`;
    
    row.innerHTML = `
      <div class="order-product">${order.productName}<br><span class="order-price">${formatPKR(order.price)}</span></div>
      <div>${order.name}</div>
      <div>${order.mobile}</div>
      <div>${order.address}, ${order.city} (${order.postal})</div>
      <div>${order.date}</div>
      <div>
        <select class="order-status-dropdown" data-idx="${idx}">
          <option value="pending" ${order.status === 'pending' ? 'selected' : ''}>Pending</option>
          <option value="processing" ${order.status === 'processing' ? 'selected' : ''}>Processing</option>
          <option value="dispatched" ${order.status === 'dispatched' ? 'selected' : ''}>Dispatched</option>
          <option value="completed" ${order.status === 'completed' ? 'selected' : ''}>Completed</option>
        </select>
      </div>
      <button class="order-delete-btn" data-idx="${idx}">Remove</button>
    `;
    ordersTable.appendChild(row);
  });

  // Add event listeners for status dropdowns
  ordersTable.querySelectorAll('.order-status-dropdown').forEach(select => {
    select.addEventListener('change', async (e) => {
      const idx = Number(select.dataset.idx);
      const newStatus = e.target.value;
      const order = orders[idx];
      order.status = newStatus;
      if (order.dbId != null) {
        const { error } = await sb.from('orders').update({ status: newStatus }).eq('id', order.dbId);
        if (error) console.error('Failed to update order status in Supabase:', error);
      }
      renderOrdersTable();
    });
  });

  ordersTable.querySelectorAll('.order-delete-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const idx = Number(btn.dataset.idx);
      const order = orders[idx];
      if (order.dbId != null) {
        const { error } = await sb.from('orders').delete().eq('id', order.dbId);
        if (error) {
          console.error('Failed to delete order in Supabase:', error);
          showToast('❌ Could not remove order.');
          return;
        }
      }
      orders.splice(idx, 1);
      renderOrdersTable();
    });
  });
}

tabProductsBtn.addEventListener('click', () => {
  tabProductsBtn.classList.add('active');
  tabAddProductBtn.classList.remove('active');
  tabOrdersBtn.classList.remove('active');
  productsTabContent.style.display = 'block';
  addProductTabContent.style.display = 'none';
  ordersTabContent.style.display = 'none';
});

tabAddProductBtn.addEventListener('click', () => {
  tabAddProductBtn.classList.add('active');
  tabProductsBtn.classList.remove('active');
  tabOrdersBtn.classList.remove('active');
  addProductTabContent.style.display = 'block';
  productsTabContent.style.display = 'none';
  ordersTabContent.style.display = 'none';
});

tabOrdersBtn.addEventListener('click', () => {
  tabOrdersBtn.classList.add('active');
  tabProductsBtn.classList.remove('active');
  tabAddProductBtn.classList.remove('active');
  ordersTabContent.style.display = 'block';
  productsTabContent.style.display = 'none';
  addProductTabContent.style.display = 'none';
  renderOrdersTable();
});

// ===== Add Product Functionality =====
const imageUploadBtn = document.getElementById('imageUploadBtn');
const imageUploadInput = document.getElementById('addProductImage');
const imagePreview = document.getElementById('imagePreview');
const previewImg = document.getElementById('previewImg');
const previewName = document.getElementById('previewName');
const submitAddProductBtn = document.getElementById('submitAddProductBtn');

let selectedImageData = null;
let selectedFileName = '';

imageUploadBtn.addEventListener('click', () => {
  imageUploadInput.click();
});

imageUploadInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  selectedFileName = file.name;
  const reader = new FileReader();
  
  reader.onload = (event) => {
    selectedImageData = event.target.result;
    previewImg.src = selectedImageData;
    previewName.textContent = selectedFileName;
    imagePreview.style.display = 'block';
  };
  
  reader.readAsDataURL(file);
});

// Drag and drop support
imageUploadBtn.addEventListener('dragover', (e) => {
  e.preventDefault();
  imageUploadBtn.style.background = 'rgba(0, 217, 255, 0.35)';
  imageUploadBtn.style.borderColor = '#00d9ff';
});

imageUploadBtn.addEventListener('dragleave', () => {
  imageUploadBtn.style.background = 'rgba(0, 217, 255, 0.15)';
  imageUploadBtn.style.borderColor = 'rgba(0, 217, 255, 0.5)';
});

imageUploadBtn.addEventListener('drop', (e) => {
  e.preventDefault();
  imageUploadBtn.style.background = 'rgba(0, 217, 255, 0.15)';
  imageUploadBtn.style.borderColor = 'rgba(0, 217, 255, 0.5)';
  
  const files = e.dataTransfer.files;
  if (files.length > 0) {
    imageUploadInput.files = files;
    imageUploadInput.dispatchEvent(new Event('change', { bubbles: true }));
  }
});

const addProductLockedCheckbox = document.getElementById('addProductLocked');
const addProductPriceInput = document.getElementById('addProductPrice');

// When "Coming Soon" is checked, price becomes optional and gets disabled
// since it will be hidden on the site anyway.
addProductLockedCheckbox.addEventListener('change', () => {
  if (addProductLockedCheckbox.checked) {
    addProductPriceInput.disabled = true;
    addProductPriceInput.placeholder = 'Hidden while locked';
  } else {
    addProductPriceInput.disabled = false;
    addProductPriceInput.placeholder = 'e.g., 2500000';
  }
});

submitAddProductBtn.addEventListener('click', async () => {
  const name = document.getElementById('addProductName').value.trim();
  const priceRaw = document.getElementById('addProductPrice').value;
  const price = parseInt(priceRaw, 10);
  const badge = document.getElementById('addProductBadge').value.trim();
  const desc = document.getElementById('addProductDesc').value.trim();
  const featured = document.getElementById('addProductFeatured').checked;
  const locked = addProductLockedCheckbox.checked;

  // Price is only required for regular (non-locked) products, since a
  // locked / "Coming Soon" product's price is hidden on the site.
  if (!name || !badge || !desc || (!locked && !price)) {
    alert('❌ Please fill in all fields!');
    return;
  }

  if (!selectedImageData) {
    alert('❌ Please upload a product image!');
    return;
  }

  const { data, error } = await sb.from('products').insert({
    name: name,
    badge: badge,
    price: locked ? (price || 0) : price,
    description: desc,
    image: selectedImageData,
    featured: locked ? false : featured,
    locked: locked
  }).select().single();

  if (error) {
    console.error('Failed to save product to Supabase:', error);
    alert('❌ Could not save product — please try again.');
    return;
  }

  // Add to in-memory products array
  products.push(dbRowToProduct(data));

  // Clear form
  document.getElementById('addProductName').value = '';
  document.getElementById('addProductPrice').value = '';
  document.getElementById('addProductBadge').value = '';
  document.getElementById('addProductDesc').value = '';
  document.getElementById('addProductFeatured').checked = false;
  addProductLockedCheckbox.checked = false;
  addProductPriceInput.disabled = false;
  addProductPriceInput.placeholder = 'e.g., 2500000';
  imageUploadInput.value = '';
  imagePreview.style.display = 'none';
  selectedImageData = null;
  selectedFileName = '';

  showToast(locked ? '🔒 Coming Soon product added!' : '✓ Product added successfully!');

  // Switch back to products tab
  tabProductsBtn.click();
  buildAdminTable();
  renderFeatured();
  renderComingSoon();
});

function buildAdminTable() {
  adminTable.innerHTML = '';
  products.forEach(p => {
    const priceEl = document.getElementById('cardPrice' + p.id);
    const cardImg = priceEl ? priceEl.closest('.product-card').querySelector('.product-image img') : null;

    const row = document.createElement('div');
    row.className = 'admin-row';
    row.innerHTML = `
      <img src="${p.image || (cardImg ? cardImg.src : '')}" alt="${p.name}" style="max-width:60px; max-height:60px;">
      <div>
        <div class="admin-current-price">Name:</div>
        <input type="text" class="admin-name-input" value="${p.name}" data-pid="${p.id}" style="width:100%; padding:6px; border-radius:6px; border:1px solid rgba(0,217,255,0.3); background:rgba(0,217,255,0.05); color:#fff; font-size:13px;">
      </div>
      <div>
        <div class="admin-current-price">Price:</div>
        <div class="admin-price-wrap">
          <span>Rs</span>
          <input type="number" class="admin-price-input" min="0" step="1000" value="${p.price}" data-pid="${p.id}">
        </div>
      </div>
      <div>
        <div class="admin-current-price">Badge:</div>
        <input type="text" class="admin-badge-input" value="${p.badge}" data-pid="${p.id}" style="width:100%; padding:6px; border-radius:6px; border:1px solid rgba(0,217,255,0.3); background:rgba(0,217,255,0.05); color:#fff; font-size:13px;">
      </div>
      <button class="admin-save-btn" data-pid="${p.id}">Save</button>
    `;
    adminTable.appendChild(row);
  });

  adminTable.querySelectorAll('.admin-save-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const pid = Number(btn.dataset.pid);
      const nameInput = adminTable.querySelector(`.admin-name-input[data-pid="${pid}"]`);
      const priceInput = adminTable.querySelector(`.admin-price-input[data-pid="${pid}"]`);
      const badgeInput = adminTable.querySelector(`.admin-badge-input[data-pid="${pid}"]`);
      
      const newName = nameInput.value.trim();
      const newPrice = parseInt(priceInput.value, 10);
      const newBadge = badgeInput.value.trim();
      
      if (!newName || !newBadge) {
        alert('❌ Name and Badge cannot be empty!');
        return;
      }
      
      if (isNaN(newPrice) || newPrice < 0) {
        alert('❌ Please enter a valid PKR price.');
        return;
      }

      const { error } = await sb.from('products')
        .update({ name: newName, price: newPrice, badge: newBadge })
        .eq('id', pid);

      if (error) {
        console.error('Failed to update product in Supabase:', error);
        alert('❌ Could not save changes — please try again.');
        return;
      }

      const product = products.find(p => p.id === pid);
      product.name = newName;
      product.price = newPrice;
      product.badge = newBadge;

      renderPrices();
      btn.classList.add('saved');
      btn.textContent = 'Saved ✓';
      showToast('✓ Product updated successfully!');
      
      setTimeout(() => {
        btn.classList.remove('saved');
        btn.textContent = 'Save';
      }, 1200);
    });
  });
}

const ADMIN_PASSWORD = 'prestige123';
const adminLoginOverlay = document.getElementById('adminLoginOverlay');
const adminPasswordInput = document.getElementById('adminPasswordInput');
const adminLoginError = document.getElementById('adminLoginError');
const adminLoginSubmitBtn = document.getElementById('adminLoginSubmitBtn');
const adminLoginCloseBtn = document.getElementById('adminLoginCloseBtn');

function openAdmin() {
  adminPasswordInput.value = '';
  adminLoginError.style.display = 'none';
  adminLoginOverlay.classList.add('open');
  setTimeout(() => adminPasswordInput.focus(), 100);
}

function closeAdminLogin() {
  adminLoginOverlay.classList.remove('open');
}

function attemptAdminLogin() {
  if (adminPasswordInput.value === ADMIN_PASSWORD) {
    closeAdminLogin();
    buildAdminTable();
    adminOverlay.classList.add('open');
  } else {
    adminLoginError.style.display = 'block';
  }
}

adminLoginSubmitBtn.addEventListener('click', attemptAdminLogin);
adminLoginCloseBtn.addEventListener('click', closeAdminLogin);
adminPasswordInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') attemptAdminLogin();
});
adminLoginOverlay.addEventListener('click', (e) => {
  if (e.target === adminLoginOverlay) closeAdminLogin();
});

function closeAdmin() {
  adminOverlay.classList.remove('open');
}

adminOpenBtn.addEventListener('click', openAdmin);
adminCloseBtn.addEventListener('click', closeAdmin);
adminOverlay.addEventListener('click', (e) => {
  if (e.target === adminOverlay) closeAdmin();
});
// ===== Chatbot (rule-based) =====
const chatFabBtn = document.getElementById('chatFabBtn');
const chatWindow = document.getElementById('chatWindow');
const chatCloseBtn = document.getElementById('chatCloseBtn');
const chatBody = document.getElementById('chatBody');
const chatInput = document.getElementById('chatInput');
const chatSendBtn = document.getElementById('chatSendBtn');
const chatQuickReplies = document.getElementById('chatQuickReplies');

function addChatMsg(text, sender) {
  const msg = document.createElement('div');
  msg.className = `chat-msg ${sender}`;
  msg.innerHTML = text;
  chatBody.appendChild(msg);
  chatBody.scrollTop = chatBody.scrollHeight;
}

function setQuickReplies(options) {
  chatQuickReplies.innerHTML = '';
  options.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'chat-quick-btn';
    btn.textContent = opt;
    btn.addEventListener('click', () => handleChatInput(opt));
    chatQuickReplies.appendChild(btn);
  });
}

function getProductListText() {
  return products.map(p => `• ${p.name} — ${formatPKR(p.price)}`).join('<br>');
}

function findProductByName(text) {
  const lower = text.toLowerCase();
  return products.find(p => lower.includes(p.name.toLowerCase()));
}

function botReplyTo(text) {
  const lower = text.toLowerCase();

  const matchedProduct = findProductByName(lower);
  if (matchedProduct) {
    return `<b>${matchedProduct.name}</b> — ${formatPKR(matchedProduct.price)}<br>${matchedProduct.desc}`;
  }

  if (/(hi|hello|hey|salam|assalam)/.test(lower)) {
    return 'Hello! 👋 Welcome to Prestige Wear. How can I help you today?';
  }
  if (/(price|cost|kitne|kitna|rate)/.test(lower)) {
    return `Here are our current prices:<br><br>${getProductListText()}`;
  }
  if (/(product|watch|collection|kya kya|available)/.test(lower)) {
    return `We currently have these watches available:<br><br>${getProductListText()}`;
  }
  if (/(delivery|shipping|kab|deliver)/.test(lower)) {
    return 'We deliver across Pakistan! Orders are typically delivered within 3–5 business days.';
  }
  if (/(cod|cash on delivery|payment|pay)/.test(lower)) {
    return 'Yes, we offer Cash on Delivery (COD) across Pakistan — you pay when your order arrives at your doorstep.';
  }
  if (/(return|refund|exchange)/.test(lower)) {
    return 'If there\'s any issue with your order, please contact our support team and we\'ll be happy to help with a return or exchange.';
  }
  if (/(contact|number|email|support)/.test(lower)) {
    return 'You can reach us through the Contact link in our menu, or place your order directly and our team will contact you.';
  }
  if (/(order|buy|purchase)/.test(lower)) {
    return 'You can order any watch directly from the product page — just click on a product and fill in your delivery details. We support Cash on Delivery!';
  }
  if (/(thank|shukriya|thanks)/.test(lower)) {
    return 'You\'re welcome! 😊 Let me know if you need anything else.';
  }

  return 'I\'m not sure about that, but I can help with product prices, delivery, payment (COD), or returns. What would you like to know?';
}

function handleChatInput(text) {
  if (!text.trim()) return;
  addChatMsg(text, 'user');
  chatInput.value = '';
  setTimeout(() => {
    addChatMsg(botReplyTo(text), 'bot');
  }, 400);
}

function openChat() {
  chatWindow.classList.add('open');
  if (chatBody.children.length === 0) {
    addChatMsg('Hi there! 👋 I\'m the Prestige Wear Assistant. Ask me about our watches, prices, delivery, or payment options.', 'bot');
    setQuickReplies(['Show me products', 'Prices?', 'Delivery info', 'Do you offer COD?']);
  }
  setTimeout(() => chatInput.focus(), 100);
}

chatFabBtn.addEventListener('click', () => {
  if (chatWindow.classList.contains('open')) {
    chatWindow.classList.remove('open');
  } else {
    openChat();
  }
});

chatCloseBtn.addEventListener('click', () => chatWindow.classList.remove('open'));

chatSendBtn.addEventListener('click', () => handleChatInput(chatInput.value));
chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleChatInput(chatInput.value);
});
// ===== Nav smooth scroll (JS-based, avoids anchor navigation issues) =====
document.querySelectorAll('[data-scroll-target]').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    const targetEl = document.getElementById(link.dataset.scrollTarget);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});
// ===== WhatsApp button (robust open, works even if click is intercepted) =====
const whatsappFabBtn = document.getElementById('whatsappFabBtn');
if (whatsappFabBtn) {
  whatsappFabBtn.addEventListener('click', function(e) {
    e.preventDefault();
    const url = whatsappFabBtn.getAttribute('href');
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      // Popup blocked - navigate current tab as fallback
      window.location.href = url;
    }
  });
}

// ===== Search bar =====
const searchWrap = document.getElementById('searchWrap');
const searchInput = document.getElementById('searchInput');
const searchOpenBtn = document.getElementById('searchOpenBtn');

function performSearch() {
  const query = searchInput.value.trim().toLowerCase();
  if (!query) return;

  const cards = document.querySelectorAll('#shop .product-card');
  let matchFound = false;
  let firstMatch = null;

  cards.forEach(card => {
    const nameEl = card.querySelector('.product-name');
    if (!nameEl) return;
    const isMatch = nameEl.textContent.toLowerCase().includes(query);
    card.style.display = isMatch ? '' : 'none';
    if (isMatch) {
      matchFound = true;
      if (!firstMatch) firstMatch = card;
    }
  });

  document.getElementById('shop').scrollIntoView({ behavior: 'smooth', block: 'start' });

  if (!matchFound) {
    showToast('No watches found for "' + searchInput.value.trim() + '"');
  }
}

searchOpenBtn.addEventListener('click', () => {
  if (!searchWrap.classList.contains('open')) {
    searchWrap.classList.add('open');
    setTimeout(() => searchInput.focus(), 150);
  } else if (searchInput.value.trim()) {
    performSearch();
  } else {
    searchWrap.classList.remove('open');
  }
});

searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') performSearch();
  if (e.key === 'Escape') {
    searchInput.value = '';
    searchWrap.classList.remove('open');
  }
});

document.addEventListener('click', (e) => {
  if (!searchWrap.contains(e.target) && searchWrap.classList.contains('open') && !searchInput.value.trim()) {
    searchWrap.classList.remove('open');
  }
});