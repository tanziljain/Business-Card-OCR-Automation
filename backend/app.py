from flask import Flask, jsonify
from flask_jwt_extended import JWTManager
from flask_cors import CORS
from config import config
from model import db, init_db, TokenBlocklist
from auth_routes import auth_bp
from vendors_routes import vendors_bp
from ocr_routes import ocr_bp
from analytics_routes import analytics_bp

app = Flask(__name__)
app.config.from_object(config['development'])

# Initialize extensions
init_db(app)
jwt = JWTManager(app)
CORS(app, supports_credentials=True)

# Register blueprints
app.register_blueprint(auth_bp, url_prefix='/api/auth')
app.register_blueprint(vendors_bp, url_prefix='/api')
app.register_blueprint(ocr_bp, url_prefix='/api/ocr')
app.register_blueprint(analytics_bp, url_prefix='/api/analytics')

@app.route('/')
def index():
    return jsonify({
        'message': 'Vendor Intake API',
        'version': '1.0.0',
        'endpoints': {
            'auth': '/api/auth',
            'vendors': '/api/vendors',
            'ocr': '/api/ocr'
        }
    })

@jwt.expired_token_loader
def expired_token_callback(jwt_header, jwt_payload):
    return jsonify({
        'error': 'token_expired',
        'message': 'The access token has expired'
    }), 401

@jwt.invalid_token_loader
def invalid_token_callback(error):
    return jsonify({
        'error': 'invalid_token',
        'message': 'Invalid access token'
    }), 401

@jwt.unauthorized_loader
def missing_token_callback(error):
    return jsonify({
        'error': 'authorization_required',
        'message': 'Access token is missing'
    }), 401

# Mark tokens as revoked if present in blocklist
@jwt.token_in_blocklist_loader
def check_if_token_revoked(jwt_header, jwt_payload):
    try:
        jti = jwt_payload.get('jti')
        if not jti:
            return True
        return TokenBlocklist.query.filter_by(jti=jti).first() is not None
    except Exception:
        # Be safe by treating errors as revoked
        return True

if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    app.run(host='0.0.0.0', port=8080, debug=True)