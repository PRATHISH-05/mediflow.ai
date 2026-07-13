import json
from apps.patient.models import Patient
from apps.prediction.models import Prediction
from apps.prediction.predictor import predict_heart_disease, predict_diabetes

class MLService:
    @staticmethod
    def run_prediction(patient_id: int, model_name: str, input_data: dict) -> dict:
        """
        Runs machine learning predictions for a specified model ('heart' or 'diabetes').
        Saves the prediction results in the database and returns details.
        """
        try:
            patient = Patient.objects.get(patient_id=patient_id)
        except Patient.DoesNotExist:
            patient = None

        if model_name.lower() == 'heart':
            res = predict_heart_disease(input_data)
            disease_pred = "Heart Disease Assessment"
        elif model_name.lower() == 'diabetes':
            res = predict_diabetes(input_data)
            disease_pred = "Type 2 Diabetes Assessment"
        else:
            raise ValueError(f"Unknown model name: {model_name}")

        prob = res.get("risk_probability", 0.0)
        risk_lvl = res.get("risk_level", "LOW")

        # Save to database
        if patient:
            prediction_record = Prediction.objects.create(
                patient=patient,
                model_name=model_name,
                prediction_result=json.dumps(res),
                confidence_score=prob,
                risk_level=risk_lvl
            )
            prediction_id = prediction_record.prediction_id
        else:
            prediction_id = None

        return {
            "prediction_id": prediction_id,
            "disease_prediction": disease_pred,
            "probability": prob,
            "risk_level": risk_lvl,
            "factors": res.get("factors", []),
            "explanation": res.get("explanation", "")
        }
