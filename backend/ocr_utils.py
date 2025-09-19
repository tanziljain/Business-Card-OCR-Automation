import pytesseract
from PIL import Image
import io
import requests
import logging

logger = logging.getLogger(__name__)

def preprocess_image(image_data):
    """Enhance image quality for optimal OCR accuracy"""
    try:
        image = Image.open(io.BytesIO(image_data))
        
        # Convert to grayscale if not already
        if image.mode != 'L':
            image = image.convert('L')
            
        # Resize for better OCR (maintain aspect ratio, min dimension ~1000px)
        min_dim = min(image.size)
        if min_dim < 1000:
            scale = 1000 / min_dim
            new_size = (int(image.width * scale), int(image.height * scale))
            image = image.resize(new_size, Image.Resampling.LANCZOS)
        
        # Apply adaptive thresholding
        import cv2
        import numpy as np
        
        # Convert PIL to OpenCV format
        img_array = np.array(image)
        
        # Apply adaptive thresholding
        thresh = cv2.adaptiveThreshold(
            img_array, 255, 
            cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
            cv2.THRESH_BINARY, 11, 2
        )
        
        # Convert back to PIL Image
        image = Image.fromarray(thresh)
        
        return image
        
    except Exception as e:
        logger.error(f"Image preprocessing failed: {e}")
        return None

def extract_text_with_tesseract(image):
    """Extract text using Tesseract OCR with optimized settings for business cards"""
    try:
        # Configure Tesseract parameters
        custom_config = r'--oem 3 --psm 6 -c preserve_interword_spaces=1'
        
        # Extract text with layout awareness
        text = pytesseract.image_to_string(
            image,
            config=custom_config,
            lang='eng',
        )
        
        # Extract text with confidence scores (for potential post-processing)
        data = pytesseract.image_to_data(
            image,
            config=custom_config,
            output_type=pytesseract.Output.DICT,
            lang='eng'
        )
        
        # Log confidence for debugging
        if data['conf']:
            conf_scores = [int(c) for c in data['conf'] if int(c) > 0]
            if conf_scores:
                avg_conf = sum(conf_scores) / len(conf_scores)
                logger.debug(f"Tesseract confidence: {avg_conf:.1f}%")
        
        return text.strip()
        
    except Exception as e:
        logger.error(f"Tesseract OCR failed: {e}")
        return ""

def extract_text_with_cloud(image_data, api_key):
    """Fallback to cloud-based OCR"""
    try:
        response = requests.post(
            'https://api.ocr.space/parse/image',
            files={'file': ('image.jpg', image_data, 'image/jpeg')},
            data={'apikey': api_key, 'language': 'eng', 'OCREngine': '2'}
        )
        response.raise_for_status()
        result = response.json()
        if result['IsErroredOnProcessing']:
            logger.error(f"OCR.space error: {result.get('ErrorMessage', 'Unknown error')}")
            return ""
        return result['ParsedResults'][0]['ParsedText']
    except Exception as e:
        logger.error(f"Cloud OCR failed: {e}")
        return ""

def parse_extracted_text(text):
    """Parse extracted text into structured data using advanced business card parsing rules.
    
    Extraction Rules:
    - Phone: 10-digit number (optionally with +91)
    - Pincode: 6-digit number (with line above as Address)
    - GST: 15 alphanumeric characters (case-insensitive)
    - Email: Standard email format
    - Website: Starts with http/https/www
    - Name: First non-noisy line (largest font/bold)
    - Company: Line containing business suffixes (Ltd, Corp, etc.) or second non-noisy line
    
    Returns a dict with both snake_case and TitleCase keys.
    """
    # Common business entity suffixes for company detection
    COMPANY_SUFFIXES = [
        'ltd', 'llp', 'pvt', 'inc', 'corp', 'llc', 'plc', 'ag', 'gmbh', 'pte', 'sdn', 'bhd',
        'limited', 'corporation', 'company', 'international', 'industries', 'holdings', 'ventures',
        'solutions', 'technologies', 'enterprises', 'consulting', 'group', 'global', 'india'
    ]
    
    def is_company_name(text):
        """Check if text is likely a company name based on common patterns"""
        if not text:
            return False
        text_lower = text.lower()
        return any(suffix in text_lower for suffix in COMPANY_SUFFIXES)
    
    def clean_text(txt):
        """Clean and normalize text"""
        if not txt:
            return ''
        # Remove special chars but preserve alphanumeric, space, and common punctuation
        return ' '.join(re.sub(r'[^\w\s@.-]', ' ', str(txt)).split())
    
    try:
        raw = text or ''
        # Split into trimmed non-empty lines preserving order
        lines = [l.strip() for l in (raw.splitlines() if isinstance(raw, str) else [])]
        lines = [l for l in lines if l]
        full = ' '.join(lines)

        import re

        # Initialize output with all possible fields
        out = {
            # Core fields (direct extraction)
            'full_name': '',
            'company': '',
            'email': '',
            'phone': '',
            'website': '',
            'address': '',
            'pincode': '',
            'gstin': '',
            'designation': '',
            'pan': '',
            
            # Additional metadata
            'raw_lines': lines.copy(),
            'confidence': {}
        }

        # Email
        m = re.search(r"\b[^\s@]+@[^\s@]+\.[^\s@]+\b", full)
        if m:
            out['email'] = m.group(0)

        # Website
        m = re.search(r"(?:https?://\S+|www\.[^\s]+)", full, flags=re.I)
        if m:
            out['website'] = m.group(0)

        # GST (15 alphanumeric)
        m = re.search(r"\b[A-Z0-9]{15}\b", full.upper())
        if m:
            out['gstin'] = m.group(0)

        # Pincode and Address (nearest non-empty line above)
        pin = ''
        pin_idx = -1
        for i, l in enumerate(lines):
            pm = re.search(r"\b\d{6}\b", l)
            if pm:
                pin = pm.group(0)
                pin_idx = i
                break
        if pin:
            out['pincode'] = pin
            # pick nearest non-empty line above as address
            addr_above = ''
            for j in range(pin_idx - 1, -1, -1):
                cand = (lines[j] or '').strip()
                if cand:
                    addr_above = cand
                    break
            if addr_above and not out['address']:
                out['address'] = addr_above

        # Phone (first plain 10-digit token)
        m = re.search(r"\b\d{10}\b", full)
        if m:
            out['phone'] = m.group(0)
        else:
            # Fallback: Indian format with +91
            m = re.search(r"(?:\+?91[-\s]?)?[6-9]\d{9}\b", full)
            if m:
                out['phone'] = m.group(0)

        # Infer Name and Company from remaining non-noisy lines
        def is_noisy(s: str) -> bool:
            if not s:
                return True
            if re.search(r"@", s):
                return True
            if re.search(r"\b\d{6}\b", s):
                return True
            if re.search(r"\b\d{10}\b", s):
                return True
            if re.search(r"(?:https?://|www\.)", s, flags=re.I):
                return True
            if re.search(r"\b[A-Z0-9]{15}\b", s.upper()):
                return True
            return False

        clean_lines = [l for l in lines if not is_noisy(l)]
        if clean_lines:
            if not out['full_name']:
                out['full_name'] = clean_lines[0]
            if not out['company']:
                # pick the first different line
                out['company'] = next((l for l in clean_lines if l != out['full_name']), (clean_lines[1] if len(clean_lines) > 1 else ''))

        # Compose Title-Case copies for API consumers
        result = dict(out)
        result['Name'] = out.get('full_name', '')
        result['Company'] = out.get('company', '')
        result['Phone'] = out.get('phone', '')
        result['Email'] = out.get('email', '')
        result['Website'] = out.get('website', '')
        result['Address'] = out.get('address', '')
        result['Pincode'] = out.get('pincode', '') if 'pincode' in out else ''
        result['GST'] = out.get('gstin', '')
        return result

    except Exception as e:
        logger.error(f"parse_extracted_text failed: {e}")
        return {
            'full_name': '',
            'designation': '',
            'company': '',
            'email': '',
            'phone': '',
            'website': '',
            'address': '',
            'gstin': '',
            'pan': '',
            'Name': '',
            'Company': '',
            'Phone': '',
            'Email': '',
            'Website': '',
            'Address': '',
            'Pincode': '',
            'GST': ''
        }