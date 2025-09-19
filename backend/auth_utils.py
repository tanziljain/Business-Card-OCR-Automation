from flask_jwt_extended import create_access_token
import bcrypt
from model import User

def authenticate_user(email, password):
    user = User.query.filter_by(email=email).first()
    if user:
        # Check if password is already hashed with bcrypt
        if user.password.startswith('$2b$'):
            if bcrypt.checkpw(password.encode('utf-8'), user.password.encode('utf-8')):
                return user
        # Fallback to plaintext comparison for testing (remove in production)
        elif user.password == password:
            # Upgrade password to bcrypt
            hashed = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
            user.password = hashed.decode('utf-8')
            from model import db
            db.session.commit()
            return user
    return None

def create_jwt_token(user):
    # Use a simple string identity for maximum compatibility
    # Put the rest of the user info into custom claims
    additional_claims = {
        'name': user.name,
        'email': user.email,
        'department': user.department
    }
    return create_access_token(identity=str(user.id), additional_claims=additional_claims)