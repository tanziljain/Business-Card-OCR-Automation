import os
import json
import time

try:
    from deep_translator import GoogleTranslator
    print("Successfully imported deep_translator.")
except ImportError as e:
    print(f"Failed to import deep_translator: {e}")
    exit(1)

# --- Configuration ---
SOURCE_LANG = 'en'
TARGET_LANGUAGES = {
    'hi': 'Hindi',
    'gu': 'Gujarati',
    'mr': 'Marathi'
}
LANG_DIR = os.path.join('static', 'lang')
# -------------------

def translate_file(filepath, target_lang):
    """Translates a single JSON language file."""
    target_filename = os.path.basename(filepath).replace(f'_{SOURCE_LANG}.json', f'_{target_lang}.json')
    target_filepath = os.path.join(LANG_DIR, target_filename)

    if os.path.exists(target_filepath):
        print(f'-- Skipping, already exists: {target_filepath}')
        return

    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            data = json.load(f)
    except Exception as e:
        print(f"[ERROR] Could not read or parse source file {filepath}. Reason: {e}")
        return

    lang_name = TARGET_LANGUAGES.get(target_lang, target_lang)
    print(f'-- Translating {os.path.basename(filepath)} to {lang_name}...')
    translated_data = {}
    
    keys = list(data.keys())
    values_to_translate = list(data.values())
    
    if not values_to_translate:
        print(f"   [INFO] No values to translate in {os.path.basename(filepath)}.")
        with open(target_filepath, 'w', encoding='utf-8') as f:
            json.dump({}, f, ensure_ascii=False, indent=4)
        return

    try:
        translator = GoogleTranslator(source=SOURCE_LANG, target=target_lang)
        # deep-translator's translate_batch returns a list of translated strings
        translations = translator.translate_batch(values_to_translate)
        
        if not translations or len(translations) != len(keys):
             print(f'   [ERROR] Batch translation failed for {os.path.basename(filepath)}. Mismatch in returned translations.')
             return

        for i, key in enumerate(keys):
            translated_data[key] = translations[i]
            
        with open(target_filepath, 'w', encoding='utf-8') as f:
            json.dump(translated_data, f, ensure_ascii=False, indent=4)
            
        print(f'   Successfully created {target_filepath}')
        time.sleep(1) # Be respectful to the API

    except Exception as e:
        print(f'   [ERROR] Could not translate file {os.path.basename(filepath)} to {target_lang}. Reason: {e}')

def main():
    """Main function to run the translation script."""
    print("Starting translation script with deep-translator...")
    
    if not os.path.exists(LANG_DIR):
        print(f'Error: Language directory not found at "{LANG_DIR}"')
        return
    
    source_files = [f for f in os.listdir(LANG_DIR) if f.endswith(f'_{SOURCE_LANG}.json')]

    if not source_files:
        print(f'No source language files (*_{SOURCE_LANG}.json) found in {LANG_DIR}.')
        return

    print(f'Found {len(source_files)} source files to translate.')

    for lang_code, lang_name in TARGET_LANGUAGES.items():
        print(f'\n--- Starting translation for: {lang_name} ({lang_code}) ---')
        for filename in source_files:
            filepath = os.path.join(LANG_DIR, filename)
            translate_file(filepath, lang_code)

    print('\nTranslation process completed.')

if __name__ == '__main__':
    print("Script execution started.")
    main()
    print("Script execution finished.")
