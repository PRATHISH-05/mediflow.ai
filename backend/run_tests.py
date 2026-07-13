import os
import sys
import django

# Inject backend path into sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Configure Django settings for test runner
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'project.settings')

# Override database settings to use sqlite3 in-memory database for testing
from django.conf import settings
import project.settings as project_settings
project_settings.DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': ':memory:',
    }
}

django.setup()

import unittest
from django.contrib.auth.hashers import make_password, check_password
from rest_framework_simplejwt.tokens import RefreshToken
from apps.reports.analyzer import analyze_clinical_parameters
from apps.prediction.predictor import predict_heart_disease, predict_diabetes
from apps.authentication.models import User
from apps.patient.models import Patient
from apps.reports.models import MedicalRecord
from rest_framework.test import APIClient

class TestMediFlowBackend(unittest.TestCase):

    def setUp(self):
        # Create migrations in memory database
        from django.core.management import call_command
        call_command('migrate', verbosity=0, interactive=False)
        self.client = APIClient()

    def test_auth_hashing(self):
        print("\n--> Testing Django Authentication Hashing...")
        password = "secret_password"
        hashed = make_password(password)
        self.assertTrue(check_password(password, hashed))
        self.assertFalse(check_password("wrong_password", hashed))
        print("    [Success] Django password hashing and verification verified.")

    def test_jwt_generation(self):
        print("\n--> Testing JWT Token Generation via SimpleJWT...")
        # Create test user
        user = User.objects.create_user(
            email="dr.schmidt@mediflow.io",
            username="dr.schmidt",
            name="Dr. Schmidt",
            role="doctor"
        )
        refresh = RefreshToken.for_user(user)
        token = str(refresh.access_token)
        self.assertIsNotNone(token)
        print("    [Success] Django JWT signed and generated successfully.")

    def test_clinical_analyzer(self):
        print("\n--> Testing Laboratory Clinical Range Analyzer...")
        mock_params = {
            "glucose": 214.0,
            "hba1c": 8.5,
            "systolic_bp": 148.0,
            "diastolic_bp": 95.0,
            "egfr": 58.0
        }
        analysis = analyze_clinical_parameters(mock_params)
        self.assertEqual(analysis["risk_level"], "HIGH")
        self.assertTrue(any("Glucose high" in p for p in analysis["abnormal_parameters"]))
        self.assertTrue(len(analysis["recommendations"]) > 0)
        print("    [Success] Lab range values analyzed. High risk identified.")

    def test_heart_model_pipeline(self):
        print("\n--> Testing Heart Disease Prediction Pipeline...")
        # Mock inputs
        heart_input = {
            "age": 44.0,
            "sex": "Female",
            "chest_pain_type": "ASY",
            "resting_bp": 148.0,
            "cholesterol": 214.0,
            "fasting_blood_sugar": 1.0,
            "resting_ecg": "Normal",
            "max_heart_rate": 150.0,
            "exercise_angina": "N",
            "oldpeak": 1.8,
            "st_slope": "Flat"
        }
        res = predict_heart_disease(heart_input)
        self.assertIn("risk_probability", res)
        self.assertIn("risk_level", res)
        self.assertIn("explanation", res)
        print(f"    [Success] Heart prediction result: {res['risk_level']} (Prob: {res['risk_probability']})")

    def test_diabetes_model_pipeline(self):
        print("\n--> Testing Diabetes Prediction Pipeline...")
        diabetes_input = {
            "gender": "Female",
            "age": 44.0,
            "hypertension": 1.0,
            "heart_disease": 0.0,
            "smoking_history": "never",
            "bmi": 28.8,
            "HbA1c_level": 8.5,
            "blood_glucose_level": 214.0
        }
        res = predict_diabetes(diabetes_input)
        self.assertIn("risk_probability", res)
        self.assertIn("risk_level", res)
        self.assertIn("factors", res)
        print(f"    [Success] Diabetes prediction result: {res['risk_level']} (Prob: {res['risk_probability']})")

    def test_reports_endpoints(self):
        print("\n--> Testing REST API Reports Views...")
        
        # 1. Create a doctor and patient
        doc_user = User.objects.create_user(
            email="doc@mediflow.io",
            username="doc",
            name="Test Doctor",
            role="doctor"
        )
        pat_user = User.objects.create_user(
            email="pat@mediflow.io",
            username="pat",
            name="Test Patient",
            role="patient"
        )
        patient = Patient.objects.create(
            user=pat_user,
            full_name="Test Patient",
            age=45,
            gender="Male",
            status="stable"
        )

        # 2. Authenticate
        self.client.force_authenticate(user=doc_user)

        # 3. Create manual report
        form_data = {
            "patient_id": patient.patient_id,
            "title": "Integration Test Report",
            "glucose": 180.0,
            "hba1c": 7.2,
            "sysbp": 145.0,
            "diabp": 90.0,
            "egfr": 75.0,
            "ferritin": 150.0,
            "bnp": 250.0,
            "clinical_notes": "Test clinical notes."
        }

        response = self.client.post("/api/reports/manual", data=form_data)
        self.assertEqual(response.status_code, 201)
        json_res = response.json()
        self.assertIn("ml_predictions", json_res)
        self.assertIn("combined", json_res["ml_predictions"])
        self.assertEqual(json_res["analysis"]["risk_level"], "HIGH")
        print(f"    [Success] DRF Reports API returned: Combined risk: {json_res['ml_predictions']['combined']['risk_level']} (Score: {json_res['ml_predictions']['combined']['score']})")

if __name__ == '__main__':
    unittest.main()
