from flask import Blueprint, jsonify, make_response, request
from model import Vendor
from collections import Counter
from datetime import datetime
from functools import wraps
import re

analytics_bp = Blueprint('analytics_bp', __name__)

def add_cors_headers(response):
    response.headers.add('Access-Control-Allow-Origin', '*')
    response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    response.headers.add('Access-Control-Allow-Methods', 'GET,OPTIONS')
    return response

@analytics_bp.route('/', methods=['GET', 'OPTIONS'])
def get_analytics():
    if request.method == 'OPTIONS':
        return add_cors_headers(make_response())
        
    try:
        # Get all vendors with their relationships loaded
        vendors = Vendor.query.all()
        print(f"Found {len(vendors)} vendors in the database")
        
        # Debug: Print sample vendor data
        for i, v in enumerate(vendors[:3], 1):  # Print first 3 vendors for debugging
            print(f"Vendor {i}: {v.full_name}, Dept: {v.department}, Status: {v.status}, Timestamp: {v.timestamp}")

        # Stats Cards
        total_vendors = len(vendors)
        unique_companies = len(set(v.company for v in vendors if v and v.company))
        
        # Helper to extract a probable city from a free-form address
        def extract_city(address: str) -> str | None:
            if not address:
                return None
            a = (address or '').strip()
            # Normalize: replace newlines and multiple spaces with a comma+space
            a = re.sub(r"[\n\r]+", ", ", a)
            a = re.sub(r"\s{2,}", " ", a)
            # Common suffix cleanup
            a = re.sub(r",?\s*India\.?$", "", a, flags=re.IGNORECASE)
            a = re.sub(r",?\s*Bharat\.?$", "", a, flags=re.IGNORECASE)

            def clean_city(s: str) -> str:
                # Remove leading/trailing punctuation, dashes; collapse spaces
                s = s.strip()
                s = re.sub(r"^[\s,;:-]+|[\s,;:-]+$", "", s)
                s = re.sub(r"\s{2,}", " ", s)
                return s

            # If PIN present (6 digits), city is often the token before PIN
            m = re.search(r"([A-Za-z\s.-]{2,}),?\s*(?:[A-Za-z\s.-]{2,})?\s*(\d{6})(?:\D|$)", a)
            if m:
                candidate = clean_city(m.group(1))
                if candidate:
                    return candidate

            # Try taking the last token after comma as city if it looks like a word (no digits)
            parts = [p.strip() for p in a.split(',') if p.strip()]
            if parts:
                last = parts[-1]
                if not re.search(r"\d", last) and len(last) >= 2:
                    return clean_city(last)
                # Sometimes format is Street, City, State; pick middle as city
                if len(parts) >= 2 and not re.search(r"\d", parts[-2]):
                    return clean_city(parts[-2])

            # As a fallback, pick the first word-like token without digits
            tokens = re.split(r"[,\-/]", a)
            for t in reversed([t.strip() for t in tokens if t.strip()]):
                if not re.search(r"\d", t) and len(t) >= 2:
                    return clean_city(t)
            return None

        # Extract cities from addresses
        cities = set()
        for v in vendors:
            if v and (v.address or ''):
                city = extract_city(v.address)
                if city:
                    cities.add(city)
        total_cities = len(cities)
        
        # Calculate vendors added this month
        now = datetime.utcnow()
        added_this_month = 0
        for v in vendors:
            if v and v.timestamp:
                if v.timestamp.year == now.year and v.timestamp.month == now.month:
                    added_this_month += 1

        # Department Chart - Include all departments, even if count is zero
        all_departments = ['Engineering', 'Sales', 'Marketing', 'Support', 'Other']
        dept_counts = Counter(v.department for v in vendors if v and v.department)
        department_data = {
            'labels': [dept for dept in all_departments],
            'data': [dept_counts.get(dept, 0) for dept in all_departments]
        }

        # Status Chart - Include all statuses, even if count is zero
        all_statuses = ['applied', 'approved', 'pending', 'rejected']
        status_counts = Counter(v.status for v in vendors if v and v.status)
        status_data = {
            'labels': all_statuses,
            'data': [status_counts.get(status, 0) for status in all_statuses]
        }

        # Growth Chart - Ensure we have data for the last 6 months
        monthly_growth = Counter()
        current_month = now.replace(day=1)
        
        # Initialize last 6 months with zero counts
        for i in range(5, -1, -1):
            month = (current_month.month - 1 - i) % 12 + 1
            year = current_month.year + (current_month.month - 1 - i) // 12
            monthly_growth[f"{year}-{month:02d}"] = 0
        
        # Add actual data
        for v in vendors:
            if v and v.timestamp:
                month_key = v.timestamp.strftime('%Y-%m')
                monthly_growth[month_key] += 1
        
        # Sort months chronologically
        sorted_months = sorted(monthly_growth.keys())
        growth_data = {
            'labels': sorted_months,
            'data': [monthly_growth[m] for m in sorted_months]
        }

        # Cities Chart - Use extracted cities from addresses
        city_counts = Counter()
        for v in vendors:
            if v and (v.address or ''):
                city = extract_city(v.address)
                if city:
                    city_counts[city] += 1
        
        # Get top 8 cities or all if less than 8
        top_cities = city_counts.most_common(8)
        cities_data = {
            'labels': [c[0] for c in top_cities] or ['N/A'],
            'data': [c[1] for c in top_cities] or [0]
        }

        # Recent Activity
        recent_vendors = sorted(
            [v for v in vendors if v.timestamp], 
            key=lambda x: x.timestamp, 
            reverse=True
        )[:10]

        activity_data = [
            {
                'date': v.timestamp.strftime('%Y-%m-%d'),
                'action': 'Added',
                'vendor': v.full_name,
                'company': v.company,
                'department': v.department
            } for v in recent_vendors
        ]

        analytics_data = {
            'stats': {
                'total_vendors': total_vendors,
                'unique_companies': unique_companies,
                'total_cities': total_cities,
                'added_this_month': added_this_month
            },
            'department_chart': department_data,
            'status_chart': status_data,
            'growth_chart': growth_data,
            'cities_chart': cities_data,
            'recent_activity': activity_data
        }

        response = jsonify(analytics_data)
        return add_cors_headers(response)

    except Exception as e:
        # Log the error for debugging
        print(f"Error in get_analytics: {e}")
        return jsonify({'error': 'An internal error occurred'}), 500