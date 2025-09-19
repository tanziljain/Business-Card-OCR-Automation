from flask import Flask, jsonify, request
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from flask_cors import CORS
import bcrypt
from datetime import timedelta
import json
import os

app = Flask(__name__)
app.config['JWT_SECRET_KEY'] = 'your-secret-key'
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(hours=1)

jwt = JWTManager(app)
CORS(app, supports_credentials=True)

# Simple in-memory storage for testing
users_db = {}
vendors_db = []

@app.route('/')
def index():
    return jsonify({
        'message': 'Vendor Intake API',
        'version': '1.0.0',
        'endpoints': {
            'auth': '/api/auth',
            'vendors': '/api/vendors'
        }
    })

# Auth routes
@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.json
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')
    
    if not all([name, email, password]):
        return jsonify({'error': 'Missing required fields'}), 400
    
    if email in users_db:
        return jsonify({'error': 'Email already registered'}), 409
    
    try:
        hashed_password = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
        user_id = len(users_db) + 1
        users_db[email] = {
            'id': user_id,
            'name': name,
            'email': email,
            'password': hashed_password.decode('utf-8'),
            'department': None
        }
        return jsonify({
            'message': 'User registered successfully',
            'user_id': user_id
        }), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.json
    email = data.get('email')
    password = data.get('password')
    
    if not email or not password:
        return jsonify({'error': 'Email and password required'}), 400
    
    user = users_db.get(email)
    if not user or not bcrypt.checkpw(password.encode('utf-8'), user['password'].encode('utf-8')):
        return jsonify({'error': 'Invalid credentials'}), 401
    
    access_token = create_access_token(identity={
        'id': user['id'],
        'email': user['email'],
        'name': user['name'],
        'department': user['department']
    })
    
    return jsonify({
        'access_token': access_token,
        'user': {
            'id': user['id'],
            'name': user['name'],
            'email': user['email'],
            'department': user['department']
        }
    }), 200

@app.route('/api/auth/department', methods=['POST'])
def set_department():
    data = request.json
    user_id = data.get('user_id')
    department = data.get('department')
    notes = data.get('notes', '')
    
    if not user_id or not department:
        return jsonify({'error': 'User ID and department required'}), 400
    
    try:
        # Find user by ID
        for email, user in users_db.items():
            if user['id'] == user_id:
                user['department'] = department
                user['department_notes'] = notes
                return jsonify({'message': 'Department updated successfully'}), 200
        
        return jsonify({'error': 'User not found'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Vendors routes
@app.route('/api/vendors', methods=['POST'])
@jwt_required()
def create_vendor():
    user_identity = get_jwt_identity()
    user_id = user_identity['id']
    data = request.json
    
    try:
        vendor = {
            'id': len(vendors_db) + 1,
            'user_id': user_id,
            **data,
            'status': data.get('status', 'applied'),
            'timestamp': '2024-01-01T00:00:00'
        }
        vendors_db.append(vendor)
        return jsonify({
            'message': 'Vendor created successfully',
            'vendor_id': vendor['id']
        }), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/vendors', methods=['GET'])
@jwt_required()
def get_vendors():
    user_identity = get_jwt_identity()
    user_id = user_identity['id']
    
    try:
        user_vendors = [v for v in vendors_db if v['user_id'] == user_id]
        return jsonify(user_vendors), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Analytics route
@app.route('/api/analytics', methods=['GET'])
@jwt_required()
def get_analytics():
    user_identity = get_jwt_identity()
    user_id = user_identity['id']
    
    try:
        user_vendors = [v for v in vendors_db if v['user_id'] == user_id]
        
        # Calculate stats
        total_vendors = len(user_vendors)
        unique_companies = len(set(v.get('company', '') for v in user_vendors if v.get('company')))
        total_cities = len(set(v.get('address', '').split(',')[-1].strip() for v in user_vendors if v.get('address')))
        added_this_month = total_vendors  # Simplified for demo
        
        # Department distribution
        dept_counts = {}
        for vendor in user_vendors:
            dept = vendor.get('department', 'Unknown')
            dept_counts[dept] = dept_counts.get(dept, 0) + 1
        
        # Status distribution
        status_counts = {}
        for vendor in user_vendors:
            status = vendor.get('status', 'applied')
            status_counts[status] = status_counts.get(status, 0) + 1
        
        return jsonify({
            'stats': {
                'total_vendors': total_vendors,
                'unique_companies': unique_companies,
                'total_cities': total_cities,
                'added_this_month': added_this_month
            },
            'department_chart': {
                'labels': list(dept_counts.keys()),
                'data': list(dept_counts.values())
            },
            'status_chart': {
                'labels': list(status_counts.keys()),
                'data': list(status_counts.values())
            },
            'growth_chart': {
                'labels': ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                'data': [5, 10, 15, 20, 25, total_vendors]
            },
            'cities_chart': {
                'labels': ['Mumbai', 'Delhi', 'Bangalore', 'Chennai', 'Pune'],
                'data': [10, 8, 6, 4, 2]
            },
            'recent_activity': [
                {
                    'date': '2024-01-01',
                    'action': 'Added',
                    'vendor': 'John Doe',
                    'company': 'ABC Corp',
                    'department': 'Procurement'
                }
            ]
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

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

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5001, debug=True)