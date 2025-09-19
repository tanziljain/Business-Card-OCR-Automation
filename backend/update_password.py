import bcrypt
from model import db, User
from app import app

def create_admin_user():
    with app.app_context():
        # Check if admin user already exists
        admin = User.query.filter_by(email='admin@example.com').first()
        if not admin:
            # Create new admin user
            hashed_pw = bcrypt.hashpw(b'admin123', bcrypt.gensalt())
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
            print("Admin user created successfully!")
        else:
            # Update existing admin password
            hashed_pw = bcrypt.hashpw(b'admin123', bcrypt.gensalt())
            admin.password = hashed_pw.decode('utf-8')
            db.session.commit()
            print("Admin password updated successfully!")

if __name__ == "__main__":
    create_admin_user()
