/* ==========================================
   التحقق من صلاحيات الإدمن
   ========================================== */
const currentUser = JSON.parse(sessionStorage.getItem("currentUser"));

if (!currentUser || currentUser.role !== "admin") {
    alert("يجب تسجيل الدخول كمدير للوصول إلى هذه الصفحة");
    window.location.href = "index.html";
}

document.getElementById("admin-name").textContent = currentUser.name;

/* ==========================================
   البيانات
   ========================================== */
const API_BASE_URL = "."; // Base URL for the Flask API

let products = [];
let orders = [];
let users = [];

/* ==========================================
   وظائف مساعدة للاتصال بالـ API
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
        top:20px;
        left:50%;
        transform:translateX(-50%);
        background:${type === "error" ? "var(--accent)" : "var(--success)"};
        color:#fff;
        padding:15px 30px;
        border-radius:50px;
        box-shadow:0 5px 20px rgba(0,0,0,.2);
        z-index:10000;
        font-weight:600;
        animation:slideDown .3s ease;
    `;
    notification.textContent = msg;
    document.body.appendChild(notification);
    
    setTimeout(() => notification.remove(), 3000);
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

function getCategoryText(category) {
    const categoryMap = {
        electronics: "إلكترونيات",
        fashion: "أزياء",
        home: "منزل",
        sports: "رياضة"
    };
    return categoryMap[category] || category;
}

/* ==========================================
   التنقل بين الأقسام
   ========================================== */
async function showSection(sectionId) {
    // إخفاء جميع الأقسام
    document.querySelectorAll(".content-section").forEach(section => {
        section.classList.remove("active");
    });
    
    // إلغاء تفعيل جميع عناصر القائمة
    document.querySelectorAll(".nav-item").forEach(item => {
        item.classList.remove("active");
    });
    
    // تفعيل القسم المطلوب
    document.getElementById(sectionId).classList.add("active");
    
    // تفعيل عنصر القائمة المطلوب
    const navItem = event.target.closest(".nav-item");
    if (navItem) navItem.classList.add("active");
    
    // تحديث عنوان الصفحة
    const titles = {
        dashboard: "لوحة المعلومات",
        products: "إدارة المنتجات",
        orders: "إدارة الطلبات",
        customers: "إدارة العملاء"
    };
    document.getElementById("page-title").textContent = titles[sectionId];
    
    // تحميل البيانات حسب القسم
    if (sectionId === "dashboard") {
        await loadDashboard();
    } else if (sectionId === "products") {
        await renderProductsTable();
    } else if (sectionId === "orders") {
        await renderOrdersTable();
    } else if (sectionId === "customers") {
        await renderCustomersTable();
    }
}

/* ==========================================
   لوحة المعلومات
   ========================================== */
async function loadDashboard() {
    try {
        products = await fetchData("/api/products");
        orders = await fetchData("/api/orders");
        users = await fetchData("/api/customers"); // Assuming /api/customers returns all users with role 'customer'

        // حساب الإحصائيات
        const totalOrders = orders.length;
        const totalRevenue = orders.reduce((sum, order) => sum + order.total, 0);
        const totalProducts = products.length;
        const totalCustomers = users.length;
        
        document.getElementById("total-orders").textContent = totalOrders;
        document.getElementById("total-revenue").textContent = totalRevenue.toLocaleString() + " ل.س";
        document.getElementById("total-products").textContent = totalProducts;
        document.getElementById("total-customers").textContent = totalCustomers;
        
        // رسم المخططات
        renderSalesChart();
        renderOrdersChart();
        renderRecentOrders();
    } catch (error) {
        console.error("Failed to load dashboard data:", error);
    }
}

function renderSalesChart() {
    const ctx = document.getElementById("salesChart");
    if (!ctx) return;
    
    // Destroy existing chart if it exists
    if (Chart.getChart(ctx)) {
        Chart.getChart(ctx).destroy();
    }

    new Chart(ctx, {
        type: "line",
        data: {
            labels: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو"],
            datasets: [{
                label: "المبيعات (ل.س)",
                data: [1200000, 1900000, 1500000, 2200000, 1800000, 2500000],
                borderColor: "#005aee",
                backgroundColor: "rgba(0, 90, 238, 0.1)",
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return value.toLocaleString() + " ل.س";
                        }
                    }
                }
            }
        }
    });
}

function renderOrdersChart() {
    const ctx = document.getElementById("ordersChart");
    if (!ctx) return;

    // Destroy existing chart if it exists
    if (Chart.getChart(ctx)) {
        Chart.getChart(ctx).destroy();
    }
    
    const statusCounts = {
        pending: orders.filter(o => o.status === "pending").length,
        shipped: orders.filter(o => o.status === "shipped").length,
        delivered: orders.filter(o => o.status === "delivered").length,
        cancelled: orders.filter(o => o.status === "cancelled").length
    };
    
    new Chart(ctx, {
        type: "doughnut",
        data: {
            labels: ["قيد المعالجة", "قيد التوصيل", "تم التوصيل", "ملغي"],
            datasets: [{
                data: [statusCounts.pending, statusCounts.shipped, statusCounts.delivered, statusCounts.cancelled],
                backgroundColor: ["#ff9800", "#2196f3", "#4caf50", "#f44336"]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: "bottom"
                }
            }
        }
    });
}

function renderRecentOrders() {
    const container = document.getElementById("recent-orders-list");
    const recentOrders = orders.slice(-5).reverse();
    
    if (recentOrders.length === 0) {
        container.innerHTML = "<p>لا توجد طلبات حتى الآن</p>";
        return;
    }
    
    container.innerHTML = `
        <table class="data-table">
            <thead>
                <tr>
                    <th>رقم الطلب</th>
                    <th>العميل</th>
                    <th>المبلغ</th>
                    <th>الحالة</th>
                </tr>
            </thead>
            <tbody>
                ${recentOrders.map(order => `
                    <tr>
                        <td>#${order.id.slice(-6)}</td>
                        <td>${order.email}</td>
                        <td>${order.total.toLocaleString()} ل.س</td>
                        <td><span class="status ${order.status}">${getStatusText(order.status)}</span></td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    `;
}

/* ==========================================
   إدارة المنتجات
   ========================================== */
async function renderProductsTable() {
    try {
        products = await fetchData("/api/products");
        const tbody = document.getElementById("products-table-body");
        
        tbody.innerHTML = products.map(product => `
            <tr>
                <td><img src="${product.img}" alt="${product.name}"></td>
                <td>${product.name}</td>
                <td>${product.price.toLocaleString()} ل.س</td>
                <td>${getCategoryText(product.category)}</td>
                <td>${product.rating || 0} ⭐</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-sm btn-primary" onclick="editProduct(\'${product.id}\')">
                            <i class="fas fa-edit"></i> تعديل
                        </button>
                        <button class="btn btn-sm btn-danger" onclick="deleteProduct(\'${product.id}\')">
                            <i class="fas fa-trash"></i> حذف
                        </button>
                    </div>
                </td>
            </tr>
        `).join("");
    } catch (error) {
        console.error("Failed to load products:", error);
    }
}

function showAddProductModal() {
    document.getElementById("product-modal-title").textContent = "إضافة منتج جديد";
    document.getElementById("product-form").reset();
    document.getElementById("product-id").value = "";
    document.getElementById("product-modal").classList.add("active");
}

function closeProductModal() {
    document.getElementById("product-modal").classList.remove("active");
}

function editProduct(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    document.getElementById("product-modal-title").textContent = "تعديل المنتج";
    document.getElementById("product-id").value = product.id;
    document.getElementById("product-name").value = product.name;
    document.getElementById("product-price").value = product.price;
    document.getElementById("product-old-price").value = product.old || "";
    document.getElementById("product-category").value = product.category;
    document.getElementById("product-image").value = product.img;
    document.getElementById("product-description").value = product.description;
    document.getElementById("product-badge").value = product.badge || "";
    
    document.getElementById("product-modal").classList.add("active");
}

async function deleteProduct(productId) {
    if (confirm("هل أنت متأكد من حذف هذا المنتج؟")) {
        try {
            await fetchData(`/api/products/${productId}`, "DELETE");
            showNotification("تم حذف المنتج بنجاح");
            await renderProductsTable();
        } catch (error) {
            console.error("Failed to delete product:", error);
        }
    }
}

document.getElementById("product-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    
    const productId = document.getElementById("product-id").value;
    const productData = {
        id: productId || "p" + Date.now(),
        name: document.getElementById("product-name").value,
        price: parseInt(document.getElementById("product-price").value),
        old: parseInt(document.getElementById("product-old-price").value) || null,
        category: document.getElementById("product-category").value,
        img: document.getElementById("product-image").value,
        description: document.getElementById("product-description").value,
        badge: document.getElementById("product-badge").value || null,
        rating: 4.5,
        reviews: 0
    };
    
    try {
        if (productId) {
            // تعديل منتج موجود
            await fetchData(`/api/products/${productId}`, "PUT", productData);
            showNotification("تم تحديث المنتج بنجاح");
        } else {
            // إضافة منتج جديد
            await fetchData("/api/products", "POST", productData);
            showNotification("تم إضافة المنتج بنجاح");
        }
        await renderProductsTable();
        closeProductModal();
    } catch (error) {
        console.error("Failed to save product:", error);
    }
});

/* ==========================================
   إدارة الطلبات
   ========================================== */
async function renderOrdersTable(filter = "all") {
    try {
        orders = await fetchData("/api/orders");
        const tbody = document.getElementById("orders-table-body");
        let filteredOrders = orders;
        
        if (filter !== "all") {
            filteredOrders = orders.filter(o => o.status === filter);
        }
        
        if (filteredOrders.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">لا توجد طلبات</td></tr>';
            return;
        }
        
        tbody.innerHTML = filteredOrders.map(order => `
            <tr>
                <td>#${order.id.slice(-6)}</td>
                <td>${order.email}</td>
                <td>${order.date}</td>
                <td>${order.total.toLocaleString()} ل.س</td>
                <td><span class="status ${order.status}">${getStatusText(order.status)}</span></td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-sm btn-primary" onclick="viewOrder(\'${order.id}\')">
                            <i class="fas fa-eye"></i> عرض
                        </button>
                        <select onchange="changeOrderStatus(\'${order.id}\', this.value)" style="padding:6px 12px;border-radius:50px;border:2px solid #e0e0e0;">
                            <option value="">تغيير الحالة</option>
                            <option value="pending">قيد المعالجة</option>
                            <option value="shipped">قيد التوصيل</option>
                            <option value="delivered">تم التوصيل</option>
                            <option value="cancelled">ملغي</option>
                        </select>
                    </div>
                </td>
            </tr>
        `).join("");
    } catch (error) {
        console.error("Failed to load orders:", error);
    }
}

function filterOrders() {
    const filter = document.getElementById("order-status-filter").value;
    renderOrdersTable(filter);
}

function viewOrder(orderId) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    
    const itemsList = order.items.map(item => 
        `• ${item.name} - الكمية: ${item.qt} - السعر: ${(item.price * item.qt).toLocaleString()} ل.س`
    ).join("\n");
    
    alert(`تفاصيل الطلب #${order.id.slice(-6)}\n\nالتاريخ: ${order.date}\nالحالة: ${getStatusText(order.status)}\n\nالمنتجات:\n${itemsList}\n\nالإجمالي: ${order.total.toLocaleString()} ل.س\n\nمعلومات التوصيل:\nالهاتف: ${order.phone || "غير محدد"}\nالعنوان: ${order.address || "غير محدد"}`);
}

function closeOrderModal() {
    document.getElementById("order-modal").classList.remove("active");
}

async function changeOrderStatus(orderId, newStatus) {
    if (!newStatus) return;
    
    try {
        await fetchData(`/api/orders/${orderId}`, "PUT", { status: newStatus });
        showNotification("تم تحديث حالة الطلب");
        await renderOrdersTable();
    } catch (error) {
        console.error("Failed to update order status:", error);
    }
}

function printInvoice(orderId) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    
    const printWindow = window.open("", "_blank");
    printWindow.document.write(`
        <html dir="rtl">
        <head>
            <title>فاتورة #${order.id.slice(-6)}</title>
            <style>
                body { font-family: Arial; padding: 20px; }
                h1 { text-align: center; }
                table { width: 100%; border-collapse: collapse; margin: 20px 0; }
                th, td { border: 1px solid #ddd; padding: 10px; text-align: right; }
                th { background: #f5f5f5; }
            </style>
        </head>
        <body>
            <h1>متجر شاري</h1>
            <h2>فاتورة رقم: #${order.id.slice(-6)}</h2>
            <p><strong>التاريخ:</strong> ${order.date}</p>
            <p><strong>العميل:</strong> ${order.email}</p>
            <p><strong>الهاتف:</strong> ${order.phone || "غير محدد"}</p>
            <p><strong>العنوان:</strong> ${order.address || "غير محدد"}</p>
            <table>
                <thead>
                    <tr>
                        <th>المنتج</th>
                        <th>الكمية</th>
                        <th>السعر</th>
                        <th>الإجمالي</th>
                    </tr>
                </thead>
                <tbody>
                    ${order.items.map(item => `
                        <tr>
                            <td>${item.name}</td>
                            <td>${item.qt}</td>
                            <td>${item.price.toLocaleString()} ل.س</td>
                            <td>${(item.price * item.qt).toLocaleString()} ل.س</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
            <h3 style="text-align:left;">الإجمالي: ${order.total.toLocaleString()} ل.س</h3>
            <script>window.print();</script>
        </body>
        </html>
    `);
}

/* ==========================================
   إدارة العملاء
   ========================================== */
async function renderCustomersTable() {
    try {
        users = await fetchData("/api/customers");
        const tbody = document.getElementById("customers-table-body");
        const customers = users.filter(u => u.role === "customer");
        
        if (customers.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">لا يوجد عملاء</td></tr>';
            return;
        }
        
        tbody.innerHTML = customers.map(customer => {
            const customerOrders = orders.filter(o => o.email === customer.email).length;
            const isBlocked = customer.blocked || false;
            
            return `
                <tr>
                    <td>${customer.name}</td>
                    <td>${customer.email}</td>
                    <td>${customer.phone || "غير محدد"}</td>
                    <td>${customerOrders}</td>
                    <td><span class="status ${isBlocked ? \'blocked\' : \'active\'}">${isBlocked ? \'محظور\' : \'نشط\'}</span></td>
                    <td>
                        <div class="action-buttons">
                            <button class="btn btn-sm ${isBlocked ? \'btn-success\' : \'btn-danger\'}" onclick="toggleBlockCustomer(\'${customer.id}\')">
                                <i class="fas fa-${isBlocked ? \'check\' : \'ban\'}"></i> ${isBlocked ? \'إلغاء الحظر\' : \'حظر\'}
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");
    } catch (error) {
        console.error("Failed to load customers:", error);
    }
}

async function toggleBlockCustomer(userId) {
    try {
        const customer = users.find(u => u.id === parseInt(userId));
        if (customer) {
            await fetchData(`/api/customers/${userId}/block`, "PUT");
            showNotification(customer.blocked ? "تم إلغاء حظر العميل" : "تم حظر العميل");
            await renderCustomersTable();
        }
    } catch (error) {
        console.error("Failed to toggle customer block status:", error);
    }
}

function adminLogout() {
    if (confirm("هل تريد تسجيل الخروج؟")) {
        sessionStorage.removeItem("currentUser");
        window.location.href = "index.html";
    }
}

/* ==========================================
   التفاعلات
   ========================================== */
document.getElementById("menu-toggle").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("active");
});

// إغلاق النوافذ المنبثقة عند النقر خارجها
document.querySelectorAll(".modal").forEach(modal => {
    modal.addEventListener("click", (e) => {
        if (e.target === modal) {
            modal.classList.remove("active");
        }
    });
});

/* ==========================================
   التهيئة الأولية
   ========================================== */
// Initial data loading is now handled by loadDashboard() on window load
window.addEventListener("load", () => {
    showSection("dashboard");
});
