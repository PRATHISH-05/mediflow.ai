import re
import io
import os
import json

def extract_text_from_pdf(file_bytes: bytes) -> str:
    text = ""
    try:
        import pypdf
        reader = pypdf.PdfReader(io.BytesIO(file_bytes))
        for page in reader.pages:
            text += page.extract_text() or ""
    except Exception:
        try:
            text = file_bytes.decode('utf-8', errors='ignore')
        except Exception:
            pass
    return text

def parse_medical_parameters(text: str) -> dict:
    params = {}
    clean_text = text.replace("\n", " ").replace("\r", " ")
    
    # 1. Fasting Glucose
    glucose_match = re.search(r'(?:fasting\s+)?glucose[:\s\-=]+(\d+)\s*(?:mg/dl)?', clean_text, re.IGNORECASE)
    if glucose_match:
        params["glucose"] = float(glucose_match.group(1))
        
    # 2. HbA1c
    hba1c_match = re.search(r'(?:hba1c|hemoglobin\s+a1c)[:\s\-=]+(\d+(?:\.\d+)?)\s*%?', clean_text, re.IGNORECASE)
    if hba1c_match:
        params["hba1c"] = float(hba1c_match.group(1))
        
    # 3. Blood Pressure
    bp_match = re.search(r'(?:bp|blood\s+pressure)[:\s\-=]+(\d{2,3})\s*/\s*(\d{2,3})', clean_text, re.IGNORECASE)
    if bp_match:
        params["systolic_bp"] = float(bp_match.group(1))
        params["diastolic_bp"] = float(bp_match.group(2))
    else:
        sys_match = re.search(r'(?:systolic|sysbp|sys\s+bp)[:\s\-=]+(\d{2,3})', clean_text, re.IGNORECASE)
        if sys_match:
            params["systolic_bp"] = float(sys_match.group(1))
        dia_match = re.search(r'(?:diastolic|diabp|dia\s+bp)[:\s\-=]+(\d{2,3})', clean_text, re.IGNORECASE)
        if dia_match:
            params["diastolic_bp"] = float(dia_match.group(1))
            
    # 4. eGFR
    egfr_match = re.search(r'(?:egfr|glomerular\s+filtration)[:\s\-=]+(\d+)\s*(?:ml/min)?', clean_text, re.IGNORECASE)
    if egfr_match:
        params["egfr"] = float(egfr_match.group(1))
        
    # 5. Ferritin
    ferritin_match = re.search(r'ferritin[:\s\-=]+(\d+)\s*(?:ng/ml)?', clean_text, re.IGNORECASE)
    if ferritin_match:
        params["ferritin"] = float(ferritin_match.group(1))
        
    # 6. BNP
    bnp_match = re.search(r'(?:bnp|b-type\s+natriuretic)[:\s\-=]+(\d+)\s*(?:pg/ml)?', clean_text, re.IGNORECASE)
    if bnp_match:
        params["bnp"] = float(bnp_match.group(1))

    return params

def extract_parameters_via_rag(text: str, filename: str, patient_id: int = None) -> dict:
    openai_key = os.getenv("OPENAI_API_KEY")
    
    from apps.rag_system.rag_model import Predictor
    predictor = Predictor()
    
    if openai_key:
        system_prompt = (
            "You are a clinical data extraction assistant. Extract the patient parameters from the provided report text. "
            "Only extract parameters that are actually written in the report text. Do NOT make up values or look up defaults. "
            "If a parameter is not mentioned in the report text, use null for it. "
            "Return ONLY a valid JSON object matching this schema. If a value is missing or not found in the report, use null. "
            "Schema: {\n"
            "  \"glucose\": float (mg/dL),\n"
            "  \"hba1c\": float (%),\n"
            "  \"systolic_bp\": float (mmHg),\n"
            "  \"diastolic_bp\": float (mmHg),\n"
            "  \"egfr\": float (mL/min/1.73m²),\n"
            "  \"ferritin\": float (ng/mL),\n"
            "  \"bnp\": float (pg/mL),\n"
            "  \"cholesterol\": float (mg/dL),\n"
            "  \"bmi\": float,\n"
            "  \"age\": float,\n"
            "  \"gender\": string (\"Male\" or \"Female\"),\n"
            "  \"hypertension\": float (1.0 if history of high blood pressure, else 0.0),\n"
            "  \"heart_disease\": float (1.0 if history of heart disease, else 0.0),\n"
            "  \"smoking_history\": string (\"never\", \"former\", \"current\", or \"No Info\")\n"
            "}\n"
            "Output only the raw JSON. Do not write anything else. Do not wrap in markdown code blocks."
        )
        user_prompt = f"Report Text:\n{text}"
        try:
            res_text = predictor.query_llm(system_prompt, user_prompt)
            res_text = res_text.replace("```json", "").replace("```", "").strip()
            parsed = json.loads(res_text)
            
            clean_params = {}
            for k, v in parsed.items():
                if v is not None:
                    clean_params[k] = v
            
            if clean_params:
                print(f"RAG LLM Extraction successful: {clean_params}")
                return clean_params
        except Exception as e:
            print(f"RAG LLM Extraction failed or returned invalid JSON: {e}. Falling back to regex.")

    # Local parsing
    params = parse_medical_parameters(text)
    
    # Extra params for regex fallback on current report text
    chol_match = re.search(r'cholesterol[:\s\-=]+(\d+)\s*(?:mg/dl)?', text, re.IGNORECASE)
    if chol_match:
        params["cholesterol"] = float(chol_match.group(1))
        
    bmi_match = re.search(r'bmi[:\s\-=]+(\d+(?:\.\d+)?)', text, re.IGNORECASE)
    if bmi_match:
        params["bmi"] = float(bmi_match.group(1))
        
    smoking_match = re.search(r'smoking\s+history[:\s\-=]+(\w+)', text, re.IGNORECASE)
    if smoking_match:
        sm_val = smoking_match.group(1).lower()
        if "never" in sm_val:
            params["smoking_history"] = "never"
        elif "former" in sm_val or "ex" in sm_val:
            params["smoking_history"] = "former"
        elif "current" in sm_val or "smoke" in sm_val:
            params["smoking_history"] = "current"
            
    ht_match = re.search(r'hypertension[:\s\-=]+(yes|no|1|0|true|false)', text, re.IGNORECASE)
    if ht_match:
        val = ht_match.group(1).lower()
        params["hypertension"] = 1.0 if val in ["yes", "1", "true"] else 0.0
        
    hd_match = re.search(r'heart\s+disease[:\s\-=]+(yes|no|1|0|true|false)', text, re.IGNORECASE)
    if hd_match:
        val = hd_match.group(1).lower()
        params["heart_disease"] = 1.0 if val in ["yes", "1", "true"] else 0.0
        
    return params

def extract_data_from_image(file_bytes: bytes, filename: str, patient_id: int = None) -> dict:
    """
    Extracts raw text (transcription), key points, and laboratory parameters from an image using gpt-4o.
    """
    import base64
    openai_key = os.getenv("OPENAI_API_KEY")
    if not openai_key:
        return {
            "raw_text": "Image uploaded but no OpenAI API key configured for vision analysis.",
            "key_points": "- Image analysis unavailable (no API key).",
            "params": parse_medical_parameters("")
        }

    # Encode image to base64
    base64_image = base64.b64encode(file_bytes).decode('utf-8')

    system_prompt = (
        "You are an expert clinical data extraction assistant. "
        "Analyze the provided image of a medical laboratory report. "
        "Transcribe the core findings from the report text and extract the patient parameters. "
        "Only extract parameters that are actually written/visible in the image. Do NOT make up values or look up defaults. "
        "If a parameter is not visible in the image, use null for it. "
        "Return ONLY a valid JSON object matching this schema:\n"
        "{\n"
        "  \"transcription\": \"Full transcription of the lab report text...\",\n"
        "  \"key_points\": \"Bullet points of clinical findings and warnings...\",\n"
        "  \"parameters\": {\n"
        "    \"glucose\": float or null (mg/dL),\n"
        "    \"hba1c\": float or null (%),\n"
        "    \"systolic_bp\": float or null (mmHg),\n"
        "    \"diastolic_bp\": float or null (mmHg),\n"
        "    \"egfr\": float or null (mL/min/1.73m²),\n"
        "    \"ferritin\": float or null (ng/mL),\n"
        "    \"bnp\": float or null (pg/mL),\n"
        "    \"cholesterol\": float or null (mg/dL),\n"
        "    \"bmi\": float or null,\n"
        "    \"age\": float or null,\n"
        "    \"gender\": string (\"Male\" or \"Female\") or null,\n"
        "    \"hypertension\": float (1.0 or 0.0) or null,\n"
        "    \"heart_disease\": float (1.0 or 0.0) or null,\n"
        "    \"smoking_history\": string (\"never\", \"former\", \"current\", or \"No Info\") or null\n"
        "  }\n"
        "}\n"
        "Output only the raw JSON. Do not write anything else. Do not wrap in markdown code blocks."
    )
    user_prompt = [
        {
            "type": "text",
            "text": f"Analyze this lab report image. Filename: {filename}."
        },
        {
            "type": "image_url",
            "image_url": {
                "url": f"data:image/jpeg;base64,{base64_image}"
            }
        }
    ]

    try:
        from openai import OpenAI
        client = OpenAI(api_key=openai_key)
        completion = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            response_format={"type": "json_object"}
        )
        res_text = completion.choices[0].message.content.strip()
        parsed = json.loads(res_text)
        
        raw_text = parsed.get("transcription", "")
        key_points = parsed.get("key_points", "")
        params = parsed.get("parameters", {})
        
        # Clean null values from params
        clean_params = {}
        for k, v in params.items():
            if v is not None:
                clean_params[k] = v
                
        
        return {
            "raw_text": raw_text,
            "key_points": key_points,
            "params": clean_params
        }
    except Exception as e:
        print(f"Vision analysis failed: {e}. Falling back to default structures.")
        return {
            "raw_text": f"Failed to extract text from image: {filename}. Vision model execution error.",
            "key_points": "- Failed to extract key points from image.",
            "params": parse_medical_parameters("")
        }
