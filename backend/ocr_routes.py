from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from ocr_utils import preprocess_image, extract_text_with_tesseract, parse_extracted_text
import base64
import logging

ocr_bp = Blueprint('ocr', __name__)
logger = logging.getLogger(__name__)

@ocr_bp.route('/process-card', methods=['POST'])
@jwt_required()
def process_card():
    # Check if file is in the request
    if 'file' not in request.files:
        return jsonify({'error': 'No file part in the request'}), 400
    
    file = request.files['file']
    
    # Check if file is empty
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    
    try:
        # Read file content
        file_data = file.read()
        
        # Preprocess image
        image = preprocess_image(file_data)
        if image is None:
            return jsonify({'error': 'Image processing failed'}), 500
        
        # Extract text with Tesseract
        extracted_text = extract_text_with_tesseract(image)
        
        # Fallback to cloud OCR if needed
        if not extracted_text or len(extracted_text.strip()) < 20:
            logger.warning("Tesseract extracted minimal text, trying cloud OCR")
            # extracted_text = extract_text_with_cloud(file_data, current_app.config['OCR_API_KEY'])
            # (Implement cloud fallback if needed)
        
        # Parse extracted text (strict rules implemented in ocr_utils.parse_extracted_text)
        parsed = parse_extracted_text(extracted_text) or {}

        # Build exact flat JSON as requested
        payload = {
            'Name': parsed.get('Name') or parsed.get('full_name') or '',
            'Company': parsed.get('Company') or parsed.get('company') or '',
            'Phone': parsed.get('Phone') or parsed.get('phone') or '',
            'Email': parsed.get('Email') or parsed.get('email') or '',
            'Website': parsed.get('Website') or parsed.get('website') or '',
            'Address': parsed.get('Address') or parsed.get('address') or '',
            'Pincode': parsed.get('Pincode') or parsed.get('pincode') or '',
            'GST': parsed.get('GST') or parsed.get('gstin') or ''
        }

        return jsonify(payload), 200
        
    except Exception as e:
        logger.error(f"OCR processing error: {str(e)}")
        return jsonify({'error': 'OCR processing failed', 'details': str(e)}), 500