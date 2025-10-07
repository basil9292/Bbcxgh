/* ==========================================
   البيانات الأساسية
   ========================================== */
const API_BASE_URL = "."; // Base URL for the Flask API

let products = [];
let users = [];
let currentUser = JSON.parse(sessionStorage.getItem("currentUser")) || null;
let cart = JSON.parse(localStorage.getItem("cart")) || [];
let orders = [];

/* ==========================================
   وظائف مساعدة
   ========================================== */
async function fetchData(url, method = "GET", data = null) {
    const options = {
        method,
        headers: {
            "Content-Type": "application/json",
        },
    };
    if (data) {
        options.body = JSON.stringify(data);
    }
    try {
        const response = await fetch(`${API_BASE_URL}${url}`, options);
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.message || "حدث خطأ ما");
        }
        return result;
    } catch (error) {
        console.error("API Error:", error);
        showNotification(error.message || "حدث خطأ في الاتصال بالخادم", "error");
        throw error;
    }
}

function showNotification(msg, type = "success") {
    const notification = document.createElement("div");
    notification.style.cssText = `
        position:fixed;
        top:100px;
        right:20px;
        background:${type === "error" ? "var(--accent)" : "var(--success)"};
        color:#fff;
        padding:15px 25px;
        border-radius:50px;
        box-shadow:0 5px 20px rgba(0,0,0,.2);
        z-index:10001;
        font-weight:600;
        animation:slideIn .3s ease;
    `;
    notification.textContent = msg;
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 3000);
}

function generateStars(rating) {
    let stars = "";
    for (let i = 1; i <= 5; i++) {
        if (i <= Math.floor(rating)) {
            stars += '<i class="fas fa-star"></i>';
        } else if (i === Math.ceil(rating) && rating % 1 !== 0) {
            stars += '<i class="fas fa-star-half-alt"></i>';
        } else {
            stars += '<i class="far fa-star"></i>';
        }
    }
    return stars;
}

function getStatusText(status) {
    const statusMap = {
        pending: "قيد المعالجة",
        shipped: "قيد التوصيل",
        delivered: "تم التوصيل",
        cancelled: "ملغي"
    };
    return statusMap[status] || status;
}

/* ==========================================
   التنقل بين الصفحات
   ========================================== */
function showPage(pageId) {
    document.querySelectorAll(".page-section").forEach(p => p.classList.remove("active"));
    const page = document.getElementById(pageId);
    if (page) {
        page.classList.add("active");
        window.scrollTo(0, 0);
    }
    
    if (pageId === "account") {
        if (!currentUser) {
            showNotification("يرجى تسجيل الدخول أولاً", "error");
            showAuth();
            return;
        }
        loadAccountData();
    }
    if (pageId === "orders") {
        if (!currentUser) {
            showNotification("يرجى تسجيل الدخول أولاً", "error");
            showAuth();
            return;
        }
        renderOrders();
    }
    if (pageId === "cart") {
        renderCart();
    }
}

window.addEventListener("hashchange", () => {
    const page = location.hash.slice(1);
    if (page) showPage(page);
});

window.addEventListener("load", () => {
    const page = location.hash.slice(1);
    if (page) {
        showPage(page);
    } else {
        showPage("home");
    }
    loadInitialData();
});

async function loadInitialData() {
    try {
        const productsData = await fetchData("/api/products");
        products = productsData;
        renderProducts();
        renderDeals();
        renderFAQ();
        updateCartBadge();
        updateUserUI();
    } catch (error) {
        console.error("Failed to load initial data:", error);
    }
}

/* ==========================================
   نظام المصادقة (Authentication)
   ========================================== */
let authMode = "login";

function showAuth(mode = "login") {
    authMode = mode;
    const modal = document.getElementById("auth-modal");
    const title = document.getElementById("auth-title");
    const submitBtn = document.getElementById("auth-submit-btn");
    const switchText = document.getElementById("auth-switch-text");
    const switchLink = document.getElementById("auth-switch-link");
    
    if (mode === "login") {
        title.textContent = "تسجيل الدخول";
        submitBtn.textContent = "تسجيل الدخول";
        switchText.textContent = "ليس لديك حساب؟";
        switchLink.textContent = "إنشاء حساب";
    } else {
        title.textContent = "إنشاء حساب جديد";
        submitBtn.textContent = "إنشاء حساب";
        switchText.textContent = "لديك حساب بالفعل؟";
        switchLink.textContent = "تسجيل الدخول";
    }
    
    modal.classList.add("active");
    document.getElementById("auth-form").reset();
}

function closeAuth() {
    document.getElementById("auth-modal").classList.remove("active");
}

document.getElementById("auth-switch-link").addEventListener("click", (e) => {
    e.preventDefault();
    showAuth(authMode === "login" ? "register" : "login");
});

document.getElementById("auth-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("auth-email").value.trim();
    const password = document.getElementById("auth-password").value;
    
    if (authMode === "login") {
        try {
            const result = await fetchData("/api/login", "POST", { email, password });
            currentUser = result.user;
            sessionStorage.setItem("currentUser", JSON.stringify(currentUser));
            closeAuth();
            updateUserUI();
            showNotification(`مرحباً ${currentUser.name}! تم تسجيل الدخول بنجاح`);
            
            if (currentUser.role === "admin" && location.pathname.includes("admin")) {
                location.reload();
            }
        } catch (error) {
            console.error("Login failed:", error);
        }
    } else {
        try {
            const name = email.split("@")[0];
            await fetchData("/api/register", "POST", { name, email, password });
            // After successful registration, log in the user
            const result = await fetchData("/api/login", "POST", { email, password });
            currentUser = result.user;
            sessionStorage.setItem("currentUser", JSON.stringify(currentUser));
            closeAuth();
            updateUserUI();
            showNotification("تم إنشاء الحساب بنجاح! مرحباً بك");
        } catch (error) {
            console.error("Registration failed:", error);
        }
    }
});

function logout() {
    currentUser = null;
    sessionStorage.removeItem("currentUser");
    updateUserUI();
    showNotification("تم تسجيل الخروج بنجاح");
    if (location.pathname.includes("admin")) {
        location.href = "/";
    }
    showPage("home");
}

/* ==========================================
   إدارة الحساب
   ========================================== */
async function loadAccountData() {
    if (!currentUser) return;
    
    // Fetch fresh user data from API if needed, or rely on currentUser from session
    // For now, we use the session stored data
    document.getElementById("acc-name").value = currentUser.name;
    document.getElementById("acc-email").value = currentUser.email;
    document.getElementById("acc-phone").value = currentUser.phone || "";
    document.getElementById("acc-address").value = currentUser.address || "";
}

document.getElementById("account-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    
    if (!currentUser) return;

    const updatedData = {
        name: document.getElementById("acc-name").value,
        phone: document.getElementById("acc-phone").value,
        address: document.getElementById("acc-address").value,
    };

    try {
        const result = await fetchData(`/api/user/${currentUser.id}`, "PUT", updatedData);
        currentUser = result.user; // Update current user with fresh data
        sessionStorage.setItem("currentUser", JSON.stringify(currentUser));
        updateUserUI();
        showNotification("تم حفظ التغييرات بنجاح");
    } catch (error) {
        console.error("Failed to update account:", error);
    }
});

document.getElementById("password-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    
    if (!currentUser) return;

    const oldPassword = document.getElementById("old-password").value;
    const newPassword = document.getElementById("new-password").value;
    const confirmPassword = document.getElementById("confirm-password").value;
    
    if (newPassword !== confirmPassword) {
        showNotification("كلمة المرور الجديدة غير متطابقة", "error");
        return;
    }
    
    if (newPassword.length < 6) {
        showNotification("كلمة المرور يجب أن تكون 6 أحرف على الأقل", "error");
        return;
    }

    try {
        await fetchData(`/api/user/${currentUser.id}/password`, "PUT", { old_password: oldPassword, new_password: newPassword });
        showNotification("تم تحديث كلمة المرور بنجاح");
        document.getElementById("password-form").reset();
    } catch (error) {
        console.error("Failed to update password:", error);
    }
});

/* ==========================================
   عرض الطلبات
   ========================================== */
async function renderOrders() {
    const container = document.getElementById("orders-list");
    if (!currentUser) return; // Should be handled by showPage, but for safety

    try {
        const allOrders = await fetchData("/api/orders");
        const userOrders = allOrders.filter(o => o.email === currentUser.email);
        orders = userOrders; // Update local orders array

        if (userOrders.length === 0) {
            container.innerHTML = `
                <div class="empty-cart">
                    <i class="fas fa-box-open"></i>
                    <h3>لا يوجد طلبات سابقة</h3>
                    <p>ابدأ التسوق الآن واستمتع بأفضل العروض</p>
                    <button class="btn btn-primary" onclick="showPage('home')">تصفح المنتجات</button>
                </div>
            `;
            return;
        }
        
        container.innerHTML = `
            <table class="orders-table">
                <thead>
                    <tr>
                        <th>رقم الطلب</th>
                        <th>التاريخ</th>
                        <th>عدد المنتجات</th>
                        <th>الإجمالي</th>
                        <th>الحالة</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>
                    ${userOrders.map(o => `
                        <tr>
                            <td>#${o.id.slice(-6)}</td>
                            <td>${o.date}</td>
                            <td>${o.items.length} منتج</td>
                            <td>${o.total.toLocaleString()} ل.س</td>
                            <td><span class="status ${o.status}">${getStatusText(o.status)}</span></td>
                            <td>
                                <button onclick="viewOrderDetails('${o.id}')" style="padding:8px 15px;background:var(--primary);color:#fff;border-radius:50px;margin-left:5px;">عرض</button>
                                <button onclick="reorder('${o.id}')" style="padding:8px 15px;background:var(--success);color:#fff;border-radius:50px;">إعادة الطلب</button>
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        `;
    } catch (error) {
        console.error("Failed to fetch orders:", error);
    }
}

function viewOrderDetails(orderId) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    
    const itemsList = order.items.map(item => 
        `• ${item.name} - الكمية: ${item.qt} - السعر: ${(item.price * item.qt).toLocaleString()} ل.س`
    ).join('\n');
    
    alert(`تفاصيل الطلب #${order.id.slice(-6)}

التاريخ: ${order.date}
الحالة: ${getStatusText(order.status)}

المنتجات:
${itemsList}

الإجمالي: ${order.total.toLocaleString()} ل.س

معلومات التوصيل:
الهاتف: ${order.phone || 'غير محدد'}
العنوان: ${order.address || 'غير محدد'}`);
}

function reorder(orderId) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    
    order.items.forEach(item => {
        const existingItem = cart.find(c => c.id === item.id);
        if (existingItem) {
            existingItem.qt += item.qt;
        } else {
            cart.push({...item});
        }
    });
    
    localStorage.setItem("cart", JSON.stringify(cart));
    updateCartBadge();
    showNotification("تمت إضافة المنتجات إلى السلة");
    location.hash = "cart";
}

/* ==========================================
   السلة المتقدمة
   ========================================== */
function addToCart(id, name, price, img) {
    if (!currentUser) {
        showNotification("يرجى تسجيل الدخول أولاً", "error");
        showAuth();
        return;
    }
    
    const existingItem = cart.find(item => item.id === id);
    if (existingItem) {
        existingItem.qt++;
    } else {
        cart.push({id, name, price, img, qt: 1});
    }
    
    localStorage.setItem("cart", JSON.stringify(cart));
    updateCartBadge();
    showNotification(`تمت إضافة "${name}" إلى السلة`);
}

function updateCartBadge() {
    const totalItems = cart.reduce((sum, item) => sum + item.qt, 0);
    document.getElementById("cart-count").textContent = totalItems;
}

function renderCart() {
    const container = document.getElementById("cart-page");
    
    if (cart.length === 0) {
        container.innerHTML = `
            <div class="empty-cart">
                <i class="fas fa-shopping-cart"></i>
                <h3>السلة فارغة</h3>
                <p>لم تقم بإضافة أي منتجات بعد</p>
                <button class="btn btn-primary" onclick="showPage('home')">ابدأ التسوق</button>
            </div>
        `;
        return;
    }
    
    const total = cart.reduce((sum, item) => sum + (item.price * item.qt), 0);
    const shipping = total > 200000 ? 0 : 15000;
    const finalTotal = total + shipping;
    
    container.innerHTML = `
        <div class="cart-container">
            <h2 style="margin-bottom:30px;">سلة التسوق (${cart.length} منتج)</h2>
            <div style="display:grid;grid-template-columns:2fr 1fr;gap:30px;">
                <div class="cart-items">
                    ${cart.map(item => `
                        <div class="cart-item">
                            <img src="${item.img}" alt="${item.name}" class="cart-item-image">
                            <div class="cart-item-info">
                                <div class="cart-item-name">${item.name}</div>
                                <div class="cart-item-price">${item.price.toLocaleString()} ل.س</div>
                            </div>
                            <div class="cart-item-controls">
                                <div class="quantity-control">
                                    <div class="quantity-btn" onclick="decreaseQuantity('${item.id}')">
                                        <i class="fas fa-minus"></i>
                                    </div>
                                    <div class="quantity-value">${item.qt}</div>
                                    <div class="quantity-btn" onclick="increaseQuantity('${item.id}')">
                                        <i class="fas fa-plus"></i>
                                    </div>
                                </div>
                                <div class="remove-btn" onclick="removeFromCart('${item.id}')">
                                    <i class="fas fa-trash"></i> حذف
                                </div>
                            </div>
                        </div>
                    `).join("")}
                </div>
                <div class="cart-summary">
                    <h3>ملخص الطلب</h3>
                    <div class="summary-row">
                        <span>المجموع الفرعي:</span>
                        <span>${total.toLocaleString()} ل.س</span>
                    </div>
                    <div class="summary-row">
                        <span>رسوم التوصيل:</span>
                        <span>${shipping === 0 ? 'مجاني' : shipping.toLocaleString() + ' ل.س'}</span>
                    </div>
                    <div class="summary-row total">
                        <span>الإجمالي:</span>
                        <span>${finalTotal.toLocaleString()} ل.س</span>
                    </div>
                    <button class="checkout-btn" onclick="proceedToCheckout()">
                        <i class="fas fa-credit-card"></i> إتمام الطلب
                    </button>
                </div>
            </div>
        </div>
    `;
}

function increaseQuantity(id) {
    const item = cart.find(i => i.id === id);
    if (item) {
        item.qt++;
        localStorage.setItem("cart", JSON.stringify(cart));
        updateCartBadge();
        renderCart();
    }
}

function decreaseQuantity(id) {
    const item = cart.find(i => i.id === id);
    if (item && item.qt > 1) {
        item.qt--;
        localStorage.setItem("cart", JSON.stringify(cart));
        updateCartBadge();
        renderCart();
    }
}

function removeFromCart(id) {
    cart = cart.filter(item => item.id !== id);
    localStorage.setItem("cart", JSON.stringify(cart));
    updateCartBadge();
    renderCart();
    showNotification("تم حذف المنتج من السلة");
}

async function proceedToCheckout() {
    if (!currentUser) {
        showNotification("يرجى تسجيل الدخول أولاً", "error");
        showAuth();
        return;
    }
    
    if (cart.length === 0) {
        showNotification("السلة فارغة، لا يمكن إتمام الطلب", "error");
        return;
    }

    const total = cart.reduce((sum, item) => sum + (item.price * item.qt), 0);
    const shipping = total > 200000 ? 0 : 15000;
    const finalTotal = total + shipping;
    
    const confirmMsg = `تأكيد الطلب\n\nعدد المنتجات: ${cart.length}\nالمجموع: ${finalTotal.toLocaleString()} ل.س\n\nهل تريد إتمام الطلب؟`;
    
    if (confirm(confirmMsg)) {
        const orderData = {
            id: Date.now().toString(),
            email: currentUser.email,
            date: new Date().toLocaleDateString("ar-SY"),
            items: cart.map(item => ({id: item.id, name: item.name, price: item.price, qt: item.qt})), // Simplified items for backend
            total: finalTotal,
            status: "pending",
            phone: currentUser.phone || "",
            address: currentUser.address || ""
        };
        
        try {
            await fetchData("/api/orders", "POST", orderData);
            cart = [];
            localStorage.setItem("cart", JSON.stringify(cart));
            updateCartBadge();
            showNotification("تم تأكيد الطلب بنجاح! سيتم التواصل معك قريباً");
            location.hash = "orders";
        } catch (error) {
            console.error("Failed to place order:", error);
        }
    }
}

document.getElementById("cart-icon").addEventListener("click", () => {
    location.hash = "cart";
});

/* ==========================================
   عرض المنتجات
   ========================================== */
function renderProducts() {
    const grid = document.getElementById("products-grid");
    grid.innerHTML = products.map(p => `
        <div class="product-card">
            ${p.badge ? `<div style="position:absolute;top:15px;left:15px;background:#2ecc71;color:#fff;padding:4px 10px;border-radius:50px;font-size:.75rem;font-weight:600;z-index:2;">${p.badge}</div>` : ""}
            ${p.old ? `<div style="position:absolute;top:15px;right:15px;background:var(--accent);color:#fff;padding:4px 10px;border-radius:50px;font-size:.75rem;font-weight:600;z-index:2;">-${Math.round((1-p.price/p.old)*100)}%</div>` : ""}
            <div class="product-image">
                <img src="${p.img}" alt="${p.name}">
            </div>
            <div class="product-info">
                <h3 class="product-title">${p.name}</h3>
                <div class="product-rating">
                    ${generateStars(p.rating)}
                    <span style="color:#666;margin-right:5px;">(${p.reviews})</span>
                </div>
                <p class="product-price">
                    ${p.old ? `<span class="old-price">${p.old.toLocaleString()} ل.س</span>` : ""}
                    ${p.price.toLocaleString()} ل.س
                </p>
                <button class="btn add-to-cart-btn" onclick="addToCart('${p.id}','${p.name}',${p.price},'${p.img}')">
                    <i class="fas fa-shopping-cart"></i> أضف إلى السلة
                </button>
            </div>
        </div>
    `).join("");
}

const deals = [
    {icon:"💸",title:"استرجاع نقدي",desc:"استرجع 10% من قيمة طلبك عند الدفع الإلكتروني"},
    {icon:"🚚",title:"توصيل سريع",desc:"توصيل خلال 24 ساعة في دمشق و 72 ساعة للمحافظات"},
    {icon:"🎁",title:"هدايا مجانية",desc:"هدية مع كل طلب تزيد قيمته عن 500,000 ل.س"}
];

const faqs = [
    {q:"ما هي طرق الدفع المتاحة؟",a:"يمكن الدفع عند الاستلام أو عبر خدمة فواتير أو بيمو أو بطاقات الائتمان."},
    {q:"كم تستغرق مدة التوصيل؟",a:"التوصيل يستغرق من 24 إلى 72 ساعة حسب المحافظة. دمشق وريفها خلال 24 ساعة."},
    {q:"هل يمكنني إرجاع المنتج؟",a:"نعم، يمكن إرجاع المنتجات خلال 7 أيام من الاستلام بشرط عدم استخدامها والاحتفاظ بالفاتورة."},
    {q:"هل التوصيل مجاني؟",a:"نعم، التوصيل مجاني لجميع الطلبات التي تزيد قيمتها عن 200,000 ل.س"},
    {q:"كيف يمكنني تتبع طلبي؟",a:"يمكنك تتبع طلبك من خلال صفحة 'طلباتي' بعد تسجيل الدخول إلى حسابك."}
];

function renderDeals() {
    const grid = document.getElementById("deals-grid");
    grid.innerHTML = deals.map(d => `
        <div class="product-card" style="background:rgba(255,255,255,.1);backdrop-filter:blur(10px);border:2px solid rgba(255,255,255,.2);color:#fff;">
            <div style="font-size:3rem;margin-bottom:15px;">${d.icon}</div>
            <h3>${d.title}</h3>
            <p style="opacity:.9;">${d.desc}</p>
        </div>
    `).join("");
}

function renderFAQ() {
    const container = document.getElementById("faq-container");
    container.innerHTML = faqs.map((f, i) => `
        <div class="faq-item" style="background:#fff;border-radius:var(--radius);margin-bottom:15px;box-shadow:var(--shadow);overflow:hidden;">
            <div class="faq-question" style="padding:18px 25px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;font-weight:600;" onclick="toggleFaq(${i})">
                <span>${f.q}</span>
                <i class="fas fa-chevron-down" id="faq-icon-${i}" style="transition:var(--transition);"></i>
            </div>
            <div class="faq-answer" id="faq-ans-${i}" style="max-height:0;overflow:hidden;padding:0 25px;color:#666;transition:max-height .3s ease;">
                <p style="padding-bottom:18px;">${f.a}</p>
            </div>
        </div>
    `).join("");
}

function toggleFaq(i) {
    const ans = document.getElementById(`faq-ans-${i}`);
    const icon = document.getElementById(`faq-icon-${i}`);
    const isOpen = ans.style.maxHeight && ans.style.maxHeight !== "0px";
    
    ans.style.maxHeight = isOpen ? "0px" : ans.scrollHeight + "px";
    icon.style.transform = isOpen ? "rotate(0deg)" : "rotate(180deg)";
}

/* ==========================================
   واجهة المستخدم
   ========================================== */
function updateUserUI() {
    const dropdown = document.getElementById("user-dropdown");
    
    if (currentUser) {
        dropdown.innerHTML = `
            <div style="padding:10px 15px;border-bottom:1px solid #eee;font-weight:600;color:var(--primary);">
                <i class="fas fa-user-circle"></i> ${currentUser.name}
            </div>
            <div class="user-dropdown-item" onclick="showPage('account')">
                <i class="fas fa-user"></i> حسابي
            </div>
            <div class="user-dropdown-item" onclick="showPage('orders')">
                <i class="fas fa-box"></i> طلباتي
            </div>
            ${currentUser.role === "admin" ? `
                <div class="user-dropdown-item" onclick="window.location.href='admin.html'">
                    <i class="fas fa-cog"></i> لوحة الإدمن
                </div>
            ` : ""}
            <div class="user-dropdown-item" onclick="logout()">
                <i class="fas fa-sign-out-alt"></i> تسجيل الخروج
            </div>
        `;
    } else {
        dropdown.innerHTML = `
            <div class="user-dropdown-item" onclick="showAuth('login')">
                <i class="fas fa-sign-in-alt"></i> تسجيل الدخول
            </div>
            <div class="user-dropdown-item" onclick="showAuth('register')">
                <i class="fas fa-user-plus"></i> إنشاء حساب
            </div>
        `;
    }
}

/* ==========================================
   نموذج الاتصال
   ========================================== */
document.getElementById("contact-form").addEventListener("submit", (e) => {
    e.preventDefault();
    showNotification("تم إرسال رسالتك بنجاح! سنتواصل معك قريباً.");
    e.target.reset();
});

/* ==========================================
   التفاعلات العامة
   ========================================== */
document.getElementById("user-icon").addEventListener("click", () => {
    const dropdown = document.getElementById("user-dropdown");
    dropdown.style.display = dropdown.style.display === "block" ? "none" : "block";
});

document.addEventListener("click", (e) => {
    if (!e.target.closest(".user-menu")) {
        document.getElementById("user-dropdown").style.display = "none";
    }
});

document.getElementById("auth-close").addEventListener("click", closeAuth);

document.getElementById("menu-toggle").addEventListener("click", () => {
    document.getElementById("nav-list").classList.toggle("active");
});

document.getElementById("password-toggle").addEventListener("click", () => {
    const input = document.getElementById("auth-password");
    const icon = document.getElementById("password-toggle");
    if (input.type === "password") {
        input.type = "text";
        icon.classList.remove("fa-eye");
        icon.classList.add("fa-eye-slash");
    } else {
        input.type = "password";
        icon.classList.remove("fa-eye-slash");
        icon.classList.add("fa-eye");
    }
});

window.addEventListener("scroll", () => {
    document.getElementById("header").classList.toggle("scrolled", scrollY > 50);
    document.getElementById("scroll-top").classList.toggle("visible", scrollY > 300);
});

document.getElementById("scroll-top").addEventListener("click", () => {
    scrollTo({top: 0, behavior: "smooth"});
});

/* ==========================================
   التهيئة الأولية
   ========================================== */
// Initial data loading is now handled by loadInitialData() on window load

