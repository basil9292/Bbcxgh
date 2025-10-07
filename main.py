import os
import sys
from datetime import datetime
import json

# DON'T CHANGE THIS !!!
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from flask import Flask, send_from_directory, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS

app = Flask(__name__, static_folder=os.path.join(os.path.dirname(__file__), 'static'))
app.config['SECRET_KEY'] = 'your_secret_key_here'

# Configure database
app.config['SQLALCHEMY_DATABASE_URI'] = f"sqlite:///{os.path.join(os.path.dirname(__file__), 'database', 'app.db')}"
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Initialize SQLAlchemy
db = SQLAlchemy(app)

CORS(app) # Enable CORS for all routes

# Import bcrypt for password hashing
import bcrypt

def hash_password(password):
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def check_password(password, hashed_password):
    return bcrypt.checkpw(password.encode("utf-8"), hashed_password.encode("utf-8"))

# Define models
class User(db.Model):
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    email = db.Column(db.String(200), unique=True, nullable=False)
    password = db.Column(db.String(200), nullable=False)
    role = db.Column(db.String(50), default='customer')
    phone = db.Column(db.String(50), nullable=True)
    address = db.Column(db.Text, nullable=True)
    blocked = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=db.func.current_timestamp())

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'email': self.email,
            'role': self.role,
            'phone': self.phone,
            'address': self.address,
            'blocked': self.blocked
        }

class Product(db.Model):
    __tablename__ = 'products'
    
    id = db.Column(db.String(50), primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    price = db.Column(db.Integer, nullable=False)
    old_price = db.Column(db.Integer, nullable=True)
    category = db.Column(db.String(50), nullable=False)
    image = db.Column(db.String(500), nullable=False)
    description = db.Column(db.Text, nullable=False)
    badge = db.Column(db.String(50), nullable=True)
    rating = db.Column(db.Float, default=0.0)
    reviews = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=db.func.current_timestamp())
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'price': self.price,
            'old': self.old_price,
            'category': self.category,
            'img': self.image,
            'description': self.description,
            'badge': self.badge,
            'rating': self.rating,
            'reviews': self.reviews
        }

class Order(db.Model):
    __tablename__ = 'orders'
    
    id = db.Column(db.String(50), primary_key=True)
    email = db.Column(db.String(200), nullable=False)
    date = db.Column(db.String(50), nullable=False)
    items = db.Column(db.Text, nullable=False)  # JSON string
    total = db.Column(db.Integer, nullable=False)
    status = db.Column(db.String(50), default='pending')
    phone = db.Column(db.String(50), nullable=True)
    address = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=db.func.current_timestamp())
    
    def to_dict(self):
        return {
            'id': self.id,
            'email': self.email,
            'date': self.date,
            'items': json.loads(self.items),
            'total': self.total,
            'status': self.status,
            'phone': self.phone,
            'address': self.address
        }

# Initialize database and add default data
with app.app_context():
    db.create_all()

    # Add default admin user if not exists
    if not User.query.filter_by(email='admin@shari.sy').first():
        admin_password_hashed = hash_password('admin123')
        admin_user = User(name='المدير العام', email='admin@shari.sy', password=admin_password_hashed, role='admin')
        db.session.add(admin_user)
        db.session.commit()
        print("✓ Default admin user created: admin@shari.sy / admin123")
    
    # Add some dummy products if not exist
    if not Product.query.first():
        dummy_products = [
            Product(id="p1", name="ساعة ذكية رياضية", price=185000, old_price=250000, image="https://images.unsplash.com/photo-1508685096489-7f7406571394?auto=format&fit=crop&w=500", badge="الأكثر مبيعاً", category="electronics", description="ساعة ذكية متطورة مع شاشة AMOLED ومقاومة للماء حتى 50 متر", rating=4.5, reviews=128),
            Product(id="p2", name="حذاء رياضي مريح", price=220000, image="https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=500", category="fashion", description="حذاء رياضي عالي الجودة مع تقنية امتصاص الصدمات", rating=4.8, reviews=95),
            Product(id="p3", name="نظارات شمسية عصرية", price=95000, old_price=150000, image="https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=500", category="fashion", description="نظارات شمسية بحماية UV400 وإطار معدني فاخر", rating=4.2, reviews=64),
            Product(id="p4", name="حقيبة ظهر جلدية", price=310000, image="https://images.unsplash.com/photo-1553062407-98eeb68c6a62?auto=format&fit=crop&w=500", category="fashion", description="حقيبة ظهر جلد طبيعي بتصميم عصري وجيوب متعددة", rating=4.6, reviews=87),
            Product(id="p5", name="سماعات لاسلكية", price=275000, old_price=350000, image="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=500", badge="جديد", category="electronics", description="سماعات بلوتوث مع إلغاء الضوضاء النشط وبطارية تدوم 30 ساعة", rating=4.7, reviews=142),
            Product(id="p6", name="محفظة جلدية فاخرة", price=125000, image="https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=500", category="fashion", description="محفظة جلد طبيعي بتصميم أنيق وعملي", rating=4.4, reviews=73),
            Product(id="p7", name="كاميرا رقمية احترافية", price=1850000, old_price=2200000, image="https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=500", category="electronics", description="كاميرا DSLR بدقة 24 ميجابكسل مع عدسة 18-55mm", rating=4.9, reviews=156),
            Product(id="p8", name="قميص كاجوال رجالي", price=145000, image="https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=500", category="fashion", description="قميص قطن 100% بألوان متعددة ومقاسات مختلفة", rating=4.3, reviews=91)
        ]
        for p in dummy_products:
            db.session.add(p)
        db.session.commit()
        print("✓ Dummy products added to database")

# API Routes
@app.route('/api/register', methods=['POST'])
def register():
    data = request.get_json()
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')

    if not all([name, email, password]):
        return jsonify({'message': 'الرجاء إدخال جميع الحقول'}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({'message': 'البريد الإلكتروني مسجل بالفعل'}), 409

    hashed_password = hash_password(password)
    new_user = User(name=name, email=email, password=hashed_password, role='customer')
    db.session.add(new_user)
    db.session.commit()
    return jsonify({'message': 'تم إنشاء الحساب بنجاح'}), 201

@app.route('/api/login', methods=['POST'])
def login():
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')

    user = User.query.filter_by(email=email).first()
    if not user or not check_password(password, user.password):
        return jsonify({'message': 'البريد الإلكتروني أو كلمة المرور غير صحيحة'}), 401
    
    return jsonify({'message': 'تم تسجيل الدخول بنجاح', 'user': user.to_dict()}), 200

@app.route('/api/user/<int:user_id>', methods=['PUT'])
def update_user(user_id):
    data = request.get_json()
    user = User.query.get(user_id)
    if not user:
        return jsonify({'message': 'المستخدم غير موجود'}), 404
    
    user.name = data.get('name', user.name)
    user.phone = data.get('phone', user.phone)
    user.address = data.get('address', user.address)
    db.session.commit()
    return jsonify({'message': 'تم تحديث معلومات المستخدم بنجاح', 'user': user.to_dict()}), 200

@app.route('/api/user/<int:user_id>/password', methods=['PUT'])
def update_password(user_id):
    data = request.get_json()
    user = User.query.get(user_id)
    if not user:
        return jsonify({'message': 'المستخدم غير موجود'}), 404
    
    old_password = data.get('old_password')
    new_password = data.get('new_password')

    if not check_password(old_password, user.password):
        return jsonify({'message': 'كلمة المرور الحالية غير صحيحة'}), 401
    
    user.password = hash_password(new_password)
    db.session.commit()
    return jsonify({'message': 'تم تحديث كلمة المرور بنجاح'}), 200

@app.route('/api/products', methods=['GET'])
def get_products():
    products = Product.query.all()
    return jsonify([p.to_dict() for p in products]), 200

@app.route('/api/products', methods=['POST'])
def add_product():
    data = request.get_json()
    new_product = Product(
        id=data.get('id'),
        name=data.get('name'),
        price=data.get('price'),
        old_price=data.get('old', None),
        category=data.get('category'),
        image=data.get('img'),
        description=data.get('description'),
        badge=data.get('badge', None),
        rating=data.get('rating', 0.0),
        reviews=data.get('reviews', 0)
    )
    db.session.add(new_product)
    db.session.commit()
    return jsonify({'message': 'تم إضافة المنتج بنجاح', 'product': new_product.to_dict()}), 201

@app.route('/api/products/<string:product_id>', methods=['PUT'])
def update_product(product_id):
    data = request.get_json()
    product = Product.query.get(product_id)
    if not product:
        return jsonify({'message': 'المنتج غير موجود'}), 404
    
    product.name = data.get('name', product.name)
    product.price = data.get('price', product.price)
    product.old_price = data.get('old', product.old_price)
    product.category = data.get('category', product.category)
    product.image = data.get('img', product.image)
    product.description = data.get('description', product.description)
    product.badge = data.get('badge', product.badge)
    db.session.commit()
    return jsonify({'message': 'تم تحديث المنتج بنجاح', 'product': product.to_dict()}), 200

@app.route('/api/products/<string:product_id>', methods=['DELETE'])
def delete_product(product_id):
    product = Product.query.get(product_id)
    if not product:
        return jsonify({'message': 'المنتج غير موجود'}), 404
    
    db.session.delete(product)
    db.session.commit()
    return jsonify({'message': 'تم حذف المنتج بنجاح'}), 200

@app.route('/api/orders', methods=['GET'])
def get_orders():
    orders = Order.query.all()
    return jsonify([o.to_dict() for o in orders]), 200

@app.route('/api/orders', methods=['POST'])
def add_order():
    data = request.get_json()
    new_order = Order(
        id=data.get('id'),
        email=data.get('email'),
        date=data.get('date'),
        items=json.dumps(data.get('items')),
        total=data.get('total'),
        status=data.get('status', 'pending'),
        phone=data.get('phone', None),
        address=data.get('address', None)
    )
    db.session.add(new_order)
    db.session.commit()
    return jsonify({'message': 'تم إنشاء الطلب بنجاح', 'order': new_order.to_dict()}), 201

@app.route('/api/orders/<string:order_id>', methods=['PUT'])
def update_order_status(order_id):
    data = request.get_json()
    order = Order.query.get(order_id)
    if not order:
        return jsonify({'message': 'الطلب غير موجود'}), 404
    
    order.status = data.get('status', order.status)
    db.session.commit()
    return jsonify({'message': 'تم تحديث حالة الطلب بنجاح', 'order': order.to_dict()}), 200

@app.route('/api/customers', methods=['GET'])
def get_customers():
    customers = User.query.filter_by(role='customer').all()
    return jsonify([c.to_dict() for c in customers]), 200

@app.route('/api/customers/<int:user_id>/block', methods=['PUT'])
def toggle_block_customer(user_id):
    user = User.query.get(user_id)
    if not user or user.role == 'admin':
        return jsonify({'message': 'المستخدم غير موجود أو لا يمكن حظره'}), 404
    
    user.blocked = not user.blocked
    db.session.commit()
    return jsonify({'message': 'تم تحديث حالة حظر العميل بنجاح', 'user': user.to_dict()}), 200

# Serve frontend files
@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve_frontend(path):
    if path == "admin" or path == "admin.html":
        return send_from_directory(app.static_folder, 'admin.html')
    elif path != "" and os.path.exists(os.path.join(app.static_folder, path)):
        return send_from_directory(app.static_folder, path)
    else:
        return send_from_directory(app.static_folder, 'index.html')

if __name__ == '__main__':
    print("\n" + "="*50)
    print("🚀 متجر شاري - الخادم يعمل الآن!")
    print("="*50)
    print("📍 الواجهة الأمامية: http://localhost:5000")
    print("🔐 لوحة الإدمن: http://localhost:5000/admin")
    print("👤 حساب الإدمن: admin@shari.sy / admin123")
    print("="*50 + "\n")
    app.run(host='0.0.0.0', port=5000, debug=True)
