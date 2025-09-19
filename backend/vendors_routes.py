from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from model import Vendor, db
import openpyxl
from io import BytesIO
from datetime import datetime

vendors_bp = Blueprint('vendors', __name__)

@vendors_bp.route('/vendors', methods=['POST'])
@jwt_required()
def create_vendor():
    # Identity is the user_id (string) per our JWT creation
    identity = get_jwt_identity()
    try:
        user_id = int(identity)
    except (TypeError, ValueError):
        return jsonify({'error': 'Invalid token identity'}), 401
    data = request.json
    
    try:
        # Ensure company is present as it's a required field
        if not data.get('company'):
            return jsonify({'error': 'Company name is required'}), 400

        new_vendor = Vendor(
            user_id=user_id,
            full_name=data.get('full_name'),
            designation=data.get('designation'),
            company=data.get('company'),
            department=data.get('department'),
            email=data.get('email'),
            phone=data.get('phone'),
            website=data.get('website'),
            address=data.get('address'),
            gstin=data.get('gstin'),
            pan=data.get('pan'),
            status=data.get('status', 'applied')
        )
        db.session.add(new_vendor)
        db.session.commit()
        return jsonify({
            'message': 'Vendor created successfully',
            'vendor_id': new_vendor.id
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@vendors_bp.route('/vendors', methods=['GET'])
@jwt_required()
def get_vendors():
    identity = get_jwt_identity()
    try:
        user_id = int(identity)
    except (TypeError, ValueError):
        return jsonify({'error': 'Invalid token identity'}), 401
    
    try:
        vendors = Vendor.query.filter_by(user_id=user_id).all()
        return jsonify([v.to_dict() for v in vendors]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@vendors_bp.route('/vendors/<int:vendor_id>', methods=['DELETE'])
@jwt_required()
def delete_vendor(vendor_id):
    identity = get_jwt_identity()
    try:
        user_id = int(identity)
    except (TypeError, ValueError):
        return jsonify({'error': 'Invalid token identity'}), 401
    
    try:
        vendor = Vendor.query.filter_by(id=vendor_id, user_id=user_id).first()
        if vendor:
            db.session.delete(vendor)
            db.session.commit()
            return jsonify({'message': 'Vendor deleted successfully'}), 200
        return jsonify({'error': 'Vendor not found or not authorized'}), 404
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@vendors_bp.route('/export/excel', methods=['GET'])
@jwt_required()
def export_excel():
    user_id = get_jwt_identity()['id']
    
    try:
        vendors = Vendor.query.filter_by(user_id=user_id).all()
        
        # Create Excel workbook
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Vendors"
        
        # Add headers
        headers = [
            "ID", "Full Name", "Designation", "Company", "Department", 
            "Email", "Phone", "Website", "Address", "GSTIN", "PAN", "Status", "Timestamp"
        ]
        ws.append(headers)
        
        # Add data
        for vendor in vendors:
            ws.append([
                vendor.id,
                vendor.full_name,
                vendor.designation,
                vendor.company,
                vendor.department,
                vendor.email,
                vendor.phone,
                vendor.website,
                vendor.address,
                vendor.gstin,
                vendor.pan,
                vendor.status,
                vendor.timestamp.isoformat() if vendor.timestamp else ""
            ])
        
        # Save to in-memory file
        output = BytesIO()
        wb.save(output)
        output.seek(0)
        
        # Create response
        timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
        filename = f"vendors_export_{timestamp}.xlsx"
        
        return output.getvalue(), 200, {
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition': f'attachment; filename={filename}'
        }
    except Exception as e:
        return jsonify({'error': str(e)}), 500