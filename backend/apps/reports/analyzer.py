from typing import Dict, List

# Normal ranges configurations
NORMAL_RANGES = {
    "glucose": {"max": 140.0, "unit": "mg/dL", "name": "Fasting Glucose"},
    "hba1c": {"max": 5.7, "unit": "%", "name": "HbA1c Concentration"},
    "systolic_bp": {"max": 120.0, "unit": "mmHg", "name": "Systolic BP"},
    "diastolic_bp": {"max": 80.0, "unit": "mmHg", "name": "Diastolic BP"},
    "egfr": {"min": 90.0, "unit": "mL/min/1.73m²", "name": "eGFR (Kidney Function)"},
    "ferritin": {"min": 24.0, "max": 336.0, "unit": "ng/mL", "name": "Ferritin"},
    "bnp": {"max": 100.0, "unit": "pg/mL", "name": "BNP (Heart Strain)"}
}

def analyze_clinical_parameters(params: Dict[str, float]) -> dict:
    abnormal = []
    normal_comparison = []
    
    # Fasting Glucose
    gl = params.get("glucose")
    if gl is not None:
        unit = NORMAL_RANGES["glucose"]["unit"]
        std_max = NORMAL_RANGES["glucose"]["max"]
        if gl >= std_max:
            abnormal.append(f"Fasting Glucose high: {gl} {unit} (Reference: < {std_max})")
        normal_comparison.append({"name": "Fasting Glucose", "value": f"{gl} {unit}", "reference": f"< {std_max} {unit}", "status": "Critical High" if gl >= 200 else ("Elevated" if gl >= std_max else "Normal")})

    # HbA1c
    a1c = params.get("hba1c")
    if a1c is not None:
        unit = NORMAL_RANGES["hba1c"]["unit"]
        std_max = NORMAL_RANGES["hba1c"]["max"]
        if a1c >= std_max:
            abnormal.append(f"HbA1c level high: {a1c}{unit} (Reference: < {std_max}{unit})")
        normal_comparison.append({"name": "HbA1c", "value": f"{a1c}{unit}", "reference": f"< {std_max}{unit}", "status": "Critical High" if a1c >= 8.0 else ("Borderline" if a1c >= std_max else "Normal")})

    # BP
    sys = params.get("systolic_bp")
    dia = params.get("diastolic_bp")
    if sys is not None and dia is not None:
        sys_unit = NORMAL_RANGES["systolic_bp"]["unit"]
        sys_max = NORMAL_RANGES["systolic_bp"]["max"]
        dia_max = NORMAL_RANGES["diastolic_bp"]["max"]
        if sys >= sys_max or dia >= dia_max:
            abnormal.append(f"Blood pressure elevated: {int(sys)}/{int(dia)} {sys_unit} (Reference: < 120/80)")
        
        status = "Normal"
        if sys >= 140 or dia >= 90:
            status = "Stage 2 Hypertension"
        elif sys >= 120 or dia >= 80:
            status = "Elevated"
            
        normal_comparison.append({"name": "Blood Pressure", "value": f"{int(sys)}/{int(dia)} {sys_unit}", "reference": f"< 120/80 {sys_unit}", "status": status})

    # eGFR
    egfr = params.get("egfr")
    if egfr is not None:
        unit = NORMAL_RANGES["egfr"]["unit"]
        std_min = NORMAL_RANGES["egfr"]["min"]
        if egfr < std_min:
            abnormal.append(f"eGFR rate low: {egfr} {unit} (Reference: > {std_min})")
        normal_comparison.append({"name": "eGFR (Kidney Function)", "value": f"{egfr} {unit}", "reference": f"> {std_min} {unit}", "status": "Mild Kidney Strain" if egfr >= 60 and egfr < 90 else ("Renal Impairment" if egfr < 60 else "Normal")})

    # Ferritin
    fer = params.get("ferritin")
    if fer is not None:
        unit = NORMAL_RANGES["ferritin"]["unit"]
        std_min = NORMAL_RANGES["ferritin"]["min"]
        std_max = NORMAL_RANGES["ferritin"]["max"]
        if fer < std_min or fer > std_max:
            abnormal.append(f"Ferritin level abnormal: {fer} {unit} (Reference: {std_min}-{std_max})")
        normal_comparison.append({"name": "Ferritin", "value": f"{fer} {unit}", "reference": f"{std_min}-{std_max} {unit}", "status": "Critical Low" if fer < std_min else ("High" if fer > std_max else "Normal")})

    # BNP
    bnp = params.get("bnp")
    if bnp is not None:
        unit = NORMAL_RANGES["bnp"]["unit"]
        std_max = NORMAL_RANGES["bnp"]["max"]
        if bnp >= std_max:
            abnormal.append(f"B-Type Natriuretic Peptide high: {bnp} {unit} (Reference: < {std_max})")
        normal_comparison.append({"name": "BNP (Heart Strain)", "value": f"{bnp} {unit}", "reference": f"< {std_max} {unit}", "status": "Critical High" if bnp >= 300 else ("Elevated" if bnp >= std_max else "Normal")})

    # Compute risk levels
    risk_score = 0
    if gl and gl >= 140: risk_score += 2
    if gl and gl >= 200: risk_score += 1
    if a1c and a1c >= 6.5: risk_score += 2
    if a1c and a1c >= 8.0: risk_score += 1
    if sys and sys >= 140: risk_score += 2
    if egfr and egfr < 60: risk_score += 2
    if bnp and bnp >= 300: risk_score += 2

    risk_level = "LOW"
    if risk_score >= 6:
        risk_level = "HIGH"
    elif risk_score >= 3:
        risk_level = "MEDIUM"

    # AI Summary and recommendations formulations
    summary = "Patient shows significant biological abnormalities. "
    recs = []
    
    if "glucose" in params and params["glucose"] >= 140:
        summary += f"Fasting sugar levels are critically elevated ({int(params['glucose'])} mg/dL) indicating active diabetes progression. "
        recs.append("Configure Type 2 Diabetes treatment protocol with immediate Metformin review.")
        recs.append("Incorporate active blood sugar monitoring (fasting and postprandial).")
        
    if "systolic_bp" in params and params["systolic_bp"] >= 140:
        summary += f"Severe systolic blood pressure readings ({int(params['systolic_bp'])} mmHg) indicate active Stage 2 Hypertension. "
        recs.append("Initiate Lisinopril 10mg daily or compatible ACE inhibitor. Target ambulatory BP below 130/80.")
        
    if "egfr" in params and params["egfr"] < 60:
        summary += f"Reduced eGFR baseline ({int(params['egfr'])} mL/min) indicates moderate kidney strain (Stage 3 CKD). "
        recs.append("Reschedule kidney biochemistry panel in 30 days. Maintain fluid hydration and restrict NSAID intake.")

    if not recs:
        summary = "Clinical parameters and key diagnostic biomarkers reside inside standard normal references."
        recs.append("Maintain baseline healthy diet and standard routine followups.")

    return {
        "abnormal_parameters": abnormal,
        "normal_comparison": normal_comparison,
        "risk_level": risk_level,
        "ai_summary": summary,
        "recommendations": recs
    }
