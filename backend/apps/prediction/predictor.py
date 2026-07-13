import os
import sys
import numpy as np
import joblib
from django.conf import settings
from apps.prediction.preprocessor import preprocess_heart_input, preprocess_diabetes_input, find_model_file

# Virtualize numpy._core in case of unpickling dependency issues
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

# Global model references
heart_model = None
diabetes_model = None

try:
    heart_path = find_model_file("heart_model.pkl")
    if os.path.exists(heart_path):
        heart_model = joblib.load(heart_path)
        print(f"Loaded heart disease prediction model successfully from {heart_path}")
except Exception as e:
    print(f"Error loading heart model: {e}")

try:
    diabetes_path = find_model_file("diabetes_model.pkl")
    if os.path.exists(diabetes_path):
        diabetes_model = joblib.load(diabetes_path)
        print(f"Loaded diabetes prediction model successfully from {diabetes_path}")
except Exception as e:
    print(f"Error loading diabetes model: {e}")

def predict_heart_disease(data: dict) -> dict:
    """
    Heart inputs: age, sex, chest_pain_type, resting_bp, cholesterol, fasting_blood_sugar,
                  resting_ecg, max_heart_rate, exercise_angina, oldpeak, st_slope
    """
    pre_input = {
        "age": data.get("age"),
        "sex": data.get("sex"),
        "chest pain type": data.get("chest_pain_type"),
        "resting bp s": data.get("resting_bp"),
        "cholesterol": data.get("cholesterol"),
        "fasting blood sugar": data.get("fasting_blood_sugar"),
        "resting ecg": data.get("resting_ecg"),
        "max heart rate": data.get("max_heart_rate"),
        "exercise angina": data.get("exercise_angina"),
        "oldpeak": data.get("oldpeak"),
        "ST slope": data.get("st_slope")
    }

    # Preprocess
    features = preprocess_heart_input(pre_input)

    probability = 0.35  # baseline fallback
    if heart_model is not None:
        try:
            import pandas as pd
            if hasattr(heart_model, "feature_names_in_"):
                df_features = pd.DataFrame(features, columns=heart_model.feature_names_in_)
                prob = heart_model.predict_proba(df_features)
            else:
                if hasattr(heart_model, "n_features_in_"):
                    n_feats = heart_model.n_features_in_
                    if features.shape[1] > n_feats:
                        features = features[:, :n_feats]
                prob = heart_model.predict_proba(features)
            probability = float(prob[0][1])
        except Exception as e:
            print(f"Heart model prediction exception: {e}. Falling back to baseline calculations.")
            score = 0
            if pre_input.get("age", 40) > 50: score += 0.2
            if str(pre_input.get("sex")).lower() == "male": score += 0.15
            if pre_input.get("cholesterol", 200) > 240: score += 0.25
            if pre_input.get("resting bp s", 120) > 140: score += 0.2
            probability = min(max(score, 0.05), 0.95)
    else:
        score = 0
        if pre_input.get("age", 40) > 50: score += 0.2
        if str(pre_input.get("sex")).lower() == "male": score += 0.15
        if pre_input.get("cholesterol", 200) > 240: score += 0.25
        if pre_input.get("resting bp s", 120) > 140: score += 0.2
        probability = min(max(score, 0.05), 0.95)

    risk_level = "LOW"
    if probability >= 0.70:
        risk_level = "HIGH"
    elif probability >= 0.40:
        risk_level = "MEDIUM"

    factors = []
    if pre_input.get("cholesterol", 200) > 240:
        factors.append("Cholesterol elevated (>240 mg/dL)")
    if pre_input.get("resting bp s", 120) > 140:
        factors.append("Systolic blood pressure Stage 2 high (>140 mmHg)")
    if pre_input.get("oldpeak", 0) > 1.5:
        factors.append("ST depression oldpeak strain (>1.5)")
    if str(pre_input.get("exercise angina")).lower() in ["y", "yes", "1"]:
        factors.append("Exercise induced angina detected")

    if not factors:
        factors.append("Baseline age and cardiovascular profiles")

    explanation = f"Patient presents a {int(probability * 100)}% heart disease probability. "
    if risk_level == "HIGH":
        explanation += "Cardiovascular parameters indicate severe coronary risk factors. Clinical review of blood pressure control and lipid-lowering therapies is strongly recommended."
    elif risk_level == "MEDIUM":
        explanation += "Patient resides in the intermediate risk tier. Encourage diet monitoring, stress diagnostics, and ambulatory blood pressure logging."
    else:
        explanation += "Cardiovascular profiles are within standard biological benchmarks."

    return {
        "risk_probability": round(probability, 4),
        "risk_level": risk_level,
        "factors": factors,
        "explanation": explanation
    }

def predict_diabetes(data: dict) -> dict:
    """
    Diabetes inputs: gender, age, hypertension, heart_disease, smoking_history, bmi, HbA1c_level, blood_glucose_level
    And clinical attributes: systolic_bp, cholesterol, max_heart_rate, chest_pain_type, resting_ecg, st_slope, exercise_angina, oldpeak
    """
    processed = preprocess_diabetes_input(data)

    probability = 0.25  # baseline
    if diabetes_model is not None:
        try:
            prob = diabetes_model.predict_proba(processed)
            probability = float(prob[0][1])
        except Exception as e:
            print(f"Diabetes model prediction exception: {e}. Falling back to baseline calculations.")
            score = 0
            gl = float(data.get("blood_glucose_level")) if data.get("blood_glucose_level") not in [None, 0.0, ""] else 90.0
            bmi = float(data.get("bmi")) if data.get("bmi") not in [None, 0.0, ""] else 22.0
            if gl > 140: score += 0.35
            if gl > 200: score += 0.3
            if bmi > 30: score += 0.2
            if float(data.get("age", 30)) > 45: score += 0.1
            probability = min(max(score, 0.05), 0.95)
    else:
        score = 0
        gl = float(data.get("blood_glucose_level")) if data.get("blood_glucose_level") not in [None, 0.0, ""] else 90.0
        bmi = float(data.get("bmi")) if data.get("bmi") not in [None, 0.0, ""] else 22.0
        if gl > 140: score += 0.35
        if gl > 200: score += 0.3
        if bmi > 30: score += 0.2
        if float(data.get("age", 30)) > 45: score += 0.1
        
        # Add slight adjustments for cardiovascular factors in fallback
        sys_bp = data.get("systolic_bp") or data.get("resting_bp") or data.get("bp")
        if sys_bp:
            try:
                if float(sys_bp) > 140: score += 0.05
            except ValueError:
                pass
        chol = data.get("cholesterol")
        if chol:
            try:
                if float(chol) > 240: score += 0.05
            except ValueError:
                pass
        
        probability = min(max(score, 0.05), 0.95)

    risk_level = "LOW"
    if probability >= 0.60:
        risk_level = "HIGH"
    elif probability >= 0.35:
        risk_level = "MEDIUM"

    factors = []
    # Core diabetes factors
    if float(data.get("blood_glucose_level", 120.0)) > 140:
        factors.append("Fasting blood sugar elevated (>140 mg/dL)")
    if float(data.get("bmi", 25.0)) > 30:
        factors.append("Body Mass Index in obese range (>30 BMI)")
    if float(data.get("HbA1c_level", 5.5)) > 5.7:
        factors.append("HbA1c level in pre-diabetic or diabetic range (>5.7%)")
    if float(data.get("hypertension", 0.0)) > 0:
        factors.append("History of hypertension")
    if float(data.get("heart_disease", 0.0)) > 0:
        factors.append("History of cardiovascular disease")

    # Additional cardiovascular and biomarker factors
    sys_bp = data.get("systolic_bp") or data.get("resting_bp") or data.get("bp")
    if sys_bp is not None:
        try:
            if float(sys_bp) > 140:
                factors.append(f"Systolic blood pressure Stage 2 high ({int(float(sys_bp))} mmHg)")
        except (ValueError, TypeError):
            pass

    chol = data.get("cholesterol")
    if chol is not None:
        try:
            if float(chol) > 240:
                factors.append(f"Cholesterol elevated ({int(float(chol))} mg/dL)")
        except (ValueError, TypeError):
            pass

    max_hr = data.get("max_heart_rate") or data.get("max_hr") or data.get("maxHr")
    if max_hr is not None:
        try:
            if float(max_hr) > 100:
                # can list as a minor factor or tachycardia indicator if needed
                pass
        except (ValueError, TypeError):
            pass

    cp = data.get("chest_pain_type") or data.get("chestPain")
    if cp in ["ASY", "asy", "Asymptomatic"]:
        factors.append("Asymptomatic chest pain risk indicator")
    elif cp in ["TA", "ta", "Typical Angina"]:
        factors.append("Typical Angina chest pain indicator")

    ang = data.get("exercise_angina") or data.get("angina")
    if str(ang).lower() in ["y", "yes", "1", "true"]:
        factors.append("Exercise induced angina detected")

    slope = data.get("st_slope") or data.get("slope")
    if slope and str(slope).lower() in ["flat", "down"]:
        factors.append(f"Abnormal ST slope detected ({slope})")

    op = data.get("oldpeak")
    if op is not None:
        try:
            if float(op) > 1.5:
                factors.append(f"ST depression oldpeak strain ({float(op)})")
        except (ValueError, TypeError):
            pass

    if not factors:
        factors.append("Glycemic and cardiovascular biomarkers stable")

    explanation = f"Patient presents a {int(probability * 100)}% Type 2 diabetes risk classification. "
    if risk_level == "HIGH":
        explanation += "Patient shows active signs of severe glycemic stress (hyperglycemia). Metformin dosage checks and nutritional adjustment should be prioritised."
    elif risk_level == "MEDIUM":
        explanation += "Patient is in the borderline pre-diabetic category. Lifestyle alterations and calorie deficit protocols should be monitored."
    else:
        explanation += "Glucose and metabolic biomarkers reside in stable reference ranges."

    # Incorporate note about cardiovascular co-morbidities if any are flagged
    has_cardio_flags = any(x in [
        "History of cardiovascular disease", 
        "Exercise induced angina detected", 
        "Asymptomatic chest pain risk indicator",
        "Typical Angina chest pain indicator"
    ] or "ST depression" in x or "ST slope" in x for x in factors)
    
    if has_cardio_flags:
        explanation += " Note: Co-existing clinical cardiovascular markers indicate heightened risk for metabolic syndrome progression; close monitoring of lipid and blood pressure profiles is advised."

    return {
        "risk_probability": round(probability, 4),
        "risk_level": risk_level,
        "factors": factors,
        "explanation": explanation
    }
