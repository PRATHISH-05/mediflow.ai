import os
import sys
import numpy as np
import pandas as pd
import joblib
from django.conf import settings

# Virtualize numpy._core in case preprocessor (1).pkl uses it
import types
if 'numpy._core' not in sys.modules:
    numpy_core = types.ModuleType('numpy._core')
    numpy_core.multiarray = np.core.multiarray
    numpy_core.umath = np.core.umath
    numpy_core.numerictypes = np.core.numerictypes
    sys.modules['numpy._core'] = numpy_core
    sys.modules['numpy._core.multiarray'] = np.core.multiarray
    sys.modules['numpy._core.umath'] = np.core.umath
    sys.modules['numpy._core.numerictypes'] = np.core.numerictypes

def find_model_file(filename: str) -> str:
    # 1. Search in prediction app folder
    path_app = os.path.join(settings.BASE_DIR, 'apps', 'prediction', filename)
    if os.path.exists(path_app):
        return path_app
    
    # 2. Search in ml_models folder in workspace root (parent of BASE_DIR)
    path_ml = os.path.join(settings.BASE_DIR.parent, 'ml_models', filename)
    if os.path.exists(path_ml):
        return path_ml
    
    # 3. Search in workspace root (parent of BASE_DIR)
    path_root = os.path.join(settings.BASE_DIR.parent, filename)
    if os.path.exists(path_root):
        return path_root
        
    return path_app

PREPROCESSOR_PATH = find_model_file("preprocessor (1).pkl")

preprocessor = None
try:
    if os.path.exists(PREPROCESSOR_PATH):
        preprocessor = joblib.load(PREPROCESSOR_PATH)
        print(f"Successfully loaded preprocessor (1).pkl from {PREPROCESSOR_PATH}")
except Exception as e:
    print(f"Warning: Could not load preprocessor. Using manual preprocessing fallback. Error: {e}")

def preprocess_heart_input(data: dict) -> np.ndarray:
    sex_val = 1.0 if str(data.get("sex")).lower() in ["male", "1", "y"] else 0.0
    
    cp_map = {"ta": 1.0, "ata": 2.0, "nap": 3.0, "asy": 4.0}
    cp_val = cp_map.get(str(data.get("chest pain type")).lower(), 3.0)

    fbs_val = 1.0 if float(data.get("fasting blood sugar", 0)) > 120 or data.get("fasting blood sugar") in [1, True, "1"] else 0.0

    ecg_map = {"normal": 0.0, "st": 1.0, "lvh": 2.0}
    ecg_val = ecg_map.get(str(data.get("resting ecg")).lower(), 0.0)

    angina_val = 1.0 if str(data.get("exercise angina")).lower() in ["y", "yes", "1"] else 0.0

    slope_map = {"up": 1.0, "flat": 2.0, "down": 3.0}
    slope_val = slope_map.get(str(data.get("ST slope")).lower(), 2.0)

    features = [
        float(data.get("age", 40)),
        sex_val,
        cp_val,
        float(data.get("resting bp s", 120)),
        float(data.get("cholesterol", 200)),
        fbs_val,
        ecg_val,
        float(data.get("max heart rate", 150)),
        angina_val,
        float(data.get("oldpeak", 0.0)),
        slope_val
    ]

    return np.array([features])

def preprocess_diabetes_input(data: dict) -> np.ndarray:
    if preprocessor is not None:
        try:
            df_input = {
                "gender": data.get("gender", "Female"),
                "age": float(data.get("age", 44.0)),
                "hypertension": float(data.get("hypertension", 0.0)),
                "heart_disease": float(data.get("heart_disease", 0.0)),
                "smoking_history": data.get("smoking_history", "never"),
                "bmi": float(data.get("bmi")) if data.get("bmi") not in [None, 0.0, "", "null"] else 22.0,
                "HbA1c_level": float(data.get("HbA1c_level")) if data.get("HbA1c_level") not in [None, 0.0, "", "null"] else 5.0,
                "blood_glucose_level": float(data.get("blood_glucose_level")) if data.get("blood_glucose_level") not in [None, 0.0, "", "null"] else 90.0
            }
            df = pd.DataFrame([df_input])
            return preprocessor.transform(df)
        except Exception as e:
            print(f"Preprocessor transform failed: {e}. Falling back to manual dummy features.")
            
    return np.zeros((1, 15))
