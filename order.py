from flask_sqlalchemy import SQLAlchemy
import json

db = SQLAlchemy()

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
