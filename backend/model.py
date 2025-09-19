from flask_sqlalchemy import SQLAlchemy
from sqlalchemy.sql import func
import bcrypt

db = SQLAlchemy()

def init_db(app):
    # Initialize SQLAlchemy with the Flask app
    db.init_app(app)
    
    with app.app_context():
        # Create all tables
        db.create_all()
        
        # Create default admin user if it doesn't exist
        admin = User.query.filter_by(email='admin@example.com').first()
        if not admin:
            hashed_pw = bcrypt.hashpw('admin123'.encode('utf-8'), bcrypt.gensalt())
            admin = User(
                name='Admin User',
                email='admin@example.com',
                password=hashed_pw.decode('utf-8'),
                department='Admin',
                role='admin',
                is_active=True
            )
            db.session.add(admin)
            db.session.commit()

class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(100), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)
    department = db.Column(db.String(50))
    department_notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime(timezone=True), server_default=func.now())
    vendors = db.relationship('Vendor', backref='user', lazy=True, cascade="all, delete-orphan")

    def __init__(self, name, email, password, department=None):
        self.name = name
        self.email = email
        self.password = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
        self.department = department

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'email': self.email,
            'department': self.department
        }

class Vendor(db.Model):
    __tablename__ = 'vendors'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    full_name = db.Column(db.String(100))
    designation = db.Column(db.String(100))
    company = db.Column(db.String(100), nullable=False)
    department = db.Column(db.String(50))
    email = db.Column(db.String(100))
    phone = db.Column(db.String(20))
    website = db.Column(db.String(100))
    address = db.Column(db.Text)
    gstin = db.Column(db.String(15))
    pan = db.Column(db.String(10))
    status = db.Column(db.String(20), default='applied')
    timestamp = db.Column(db.DateTime(timezone=True), server_default=func.now())

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'full_name': self.full_name,
            'designation': self.designation,
            'company': self.company,
            'department': self.department,
            'email': self.email,
            'phone': self.phone,
            'website': self.website,
            'address': self.address,
            'gstin': self.gstin,
            'pan': self.pan,
            'status': self.status,
            'timestamp': self.timestamp.isoformat() if self.timestamp else None
        }

class TokenBlocklist(db.Model):
    __tablename__ = 'token_blocklist'
    id = db.Column(db.Integer, primary_key=True)
    jti = db.Column(db.String(36), nullable=False, index=True, unique=True)
    created_at = db.Column(db.DateTime(timezone=True), server_default=func.now())