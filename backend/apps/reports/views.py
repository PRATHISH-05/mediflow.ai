from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.utils import timezone
from apps.authentication.permissions import IsAnyUser
from apps.authentication.models import User
from apps.patient.models import Patient
from apps.reports.models import MedicalRecord
from apps.reports.serializers import MedicalRecordSerializer
from apps.reports.pdf_extractor import extract_text_from_pdf, extract_parameters_via_rag, extract_data_from_image
from apps.reports.analyzer import analyze_clinical_parameters
from apps.rag_system.document_processor import DocumentProcessor
from apps.rag_system.vector_store import FAISSVectorStore
from apps.rag_system.models import RAGMetadata
from apps.prediction.predictor import predict_diabetes, predict_heart_disease
import logging

logger = logging.getLogger(__name__)

def sanitize_db_string(text: str) -> str:
    """
    Sanitizes strings to be compatible with Windows-1252 / ASCII character sets
    to prevent PostgreSQL database encoding conversion exceptions on Windows system installs.
    """
    if not text:
        return ""
    try:
        return text.encode('windows-1252', errors='ignore').decode('windows-1252')
    except Exception:
        return text.encode('ascii', errors='ignore').decode('ascii')


def analyze_report_bytes(file_bytes, file_name: str, patient: Patient, title: str):
    ext = file_name.split('.')[-1].lower() if '.' in file_name else ''
    is_image = ext in ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp']

    if is_image:
        extracted = extract_data_from_image(file_bytes, file_name, patient_id=patient.patient_id)
        raw_text = extracted["raw_text"]
        key_points = extracted["key_points"]
        params = extracted["params"]

        doc_processor = DocumentProcessor()
        clean_text = doc_processor.clean_text(raw_text)
        chunks = doc_processor.split_into_chunks(clean_text)
    else:
        raw_text = extract_text_from_pdf(file_bytes)
        doc_processor = DocumentProcessor()
        clean_text = doc_processor.clean_text(raw_text)
        chunks = doc_processor.split_into_chunks(clean_text)
        key_points = doc_processor.extract_key_points(clean_text)
        params = extract_parameters_via_rag(raw_text, file_name, patient_id=patient.patient_id)

    patient_age = float(patient.age) if patient.age is not None else params.get("age", 44.0)
    patient_gender = str(patient.gender) if patient.gender is not None else params.get("gender", "Female")

    patient_bmi = params.get("bmi")
    if not patient_bmi or float(patient_bmi) <= 0.0:
        patient_bmi = 22.0

    hypertension = float(patient.medical_history is not None and "hypertension" in patient.medical_history.lower())
    if "hypertension" in params:
        hypertension = float(params["hypertension"])

    heart_disease = float(patient.medical_history is not None and ("heart disease" in patient.medical_history.lower() or "cardiovascular" in patient.medical_history.lower()))
    if "heart_disease" in params:
        heart_disease = float(params["heart_disease"])

    smoking_history = params.get("smoking_history", "never")
    if patient.medical_history and "smoke" in patient.medical_history.lower() and smoking_history == "never":
        smoking_history = "former"

    diabetes_input = {
        "gender": patient_gender,
        "age": patient_age,
        "hypertension": hypertension,
        "heart_disease": heart_disease,
        "smoking_history": smoking_history,
        "bmi": patient_bmi,
        "HbA1c_level": params.get("hba1c") if params.get("hba1c") not in [None, ""] else 5.0,
        "blood_glucose_level": params.get("glucose") if params.get("glucose") not in [None, ""] else 90.0
    }

    sex_mapped = "Male" if patient_gender.lower() in ["male", "m"] else "Female"
    heart_input = {
        "age": patient_age,
        "sex": sex_mapped,
        "chest_pain_type": params.get("chest_pain_type", "ASY"),
        "resting_bp": params.get("systolic_bp", 148.0),
        "cholesterol": params.get("cholesterol", 214.0),
        "fasting_blood_sugar": 1.0 if (params.get("glucose") if params.get("glucose") is not None else 90.0) > 120.0 else 0.0,
        "resting_ecg": params.get("resting_ecg", "Normal"),
        "max_heart_rate": params.get("max_heart_rate", 150.0),
        "exercise_angina": params.get("exercise_angina", "N"),
        "oldpeak": params.get("oldpeak", 1.8),
        "st_slope": params.get("st_slope", "Flat")
    }

    diab_res = predict_diabetes(diabetes_input)
    diabetes_prob = diab_res.get("risk_probability", 0.0)

    # Heart model is still available as a backup prediction path.
    heart_res = predict_heart_disease(heart_input)
    heart_prob = heart_res.get("risk_probability", 0.0)

    combined_score = diabetes_prob * 10.0
    combined_risk_level = diab_res.get("risk_level", "LOW")

    ml_predictions = {
        "diabetes": diab_res,
        "heart": heart_res,
        "combined": {
            "score": round(combined_score, 1),
            "risk_level": combined_risk_level
        }
    }

    from apps.prediction.models import Prediction
    import json
    Prediction.objects.create(
        patient=patient,
        model_name="diabetes",
        prediction_result=json.dumps(diab_res),
        confidence_score=diabetes_prob,
        risk_level=combined_risk_level
    )

    from apps.reports.analyzer import analyze_clinical_parameters
    analysis = analyze_clinical_parameters(params)
    ml_summary_prefix = (
        f"Machine Learning Risk Assessment: Diabetes Score {round(combined_score, 1)}/10 ({combined_risk_level} RISK). "
        f"Diabetes Risk probability is {int(diabetes_prob*100)}% ({diab_res.get('risk_level')}).\n\n"
    )
    ai_summary_full = ml_summary_prefix + analysis["ai_summary"]

    return {
        "params": params,
        "raw_text": sanitize_db_string(raw_text),
        "key_points": sanitize_db_string(key_points),
        "chunks": chunks,
        "analysis": {
            **analysis,
            "ai_summary": ai_summary_full,
            "risk_level": combined_risk_level
        },
        "ml_predictions": ml_predictions,
        "combined_risk_level": combined_risk_level,
        "diabetes_prob": diabetes_prob,
        "heart_prob": heart_prob,
    }

class ReportUploadView(APIView):
    permission_classes = [IsAnyUser]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request, *args, **kwargs):
        patient_id = request.data.get('patient_id')
        # Log incoming patient_id for debugging client issues
        logger.debug(f"Incoming upload request patient_id raw value: {repr(patient_id)}; user={getattr(request.user, 'email', None)}")
        # Normalize common "empty" sentinel values that sometimes arrive from clients
        if isinstance(patient_id, str) and patient_id.strip().lower() in ('', 'null', 'none', 'undefined'):
            patient_id = None
        uploaded_file = request.FILES.get('file')
        title = request.data.get('title') or (uploaded_file.name.split('.')[0] if uploaded_file else None)

        # Title and file are always required; patient_id is optional — when omitted we create a new patient.
        if not title or not uploaded_file:
            return Response(
                {"detail": "title and file are required form fields."},
                status=status.HTTP_400_BAD_REQUEST
            )

        patient = None
        # If a target patient folder was provided, resolve it. Otherwise create a minimal new patient account.
        if patient_id:
            patient = Patient.objects.filter(user_id=patient_id).first() or Patient.objects.filter(patient_id=patient_id).first()
            if not patient:
                return Response(
                    {"detail": "Specified patient folder does not exist"},
                    status=status.HTTP_404_NOT_FOUND
                )
        else:
            # Create a lightweight patient/user record so extraction and indexing can reference a concrete patient id.
            # Use a generated email/username to avoid collisions; doctor may update patient details later.
            try:
                unique_tag = int(timezone.now().timestamp())
                base_username = (title or "new_patient").replace(' ', '_')[:120]
                # Ensure username uniqueness by appending timestamp tag
                username = f"{base_username}_{unique_tag}"
                email = f'newpatient+{unique_tag}@example.local'
                # create_user will set an unusable password when none provided
                new_user = User.objects.create_user(email=email, username=username, password=None, name=title or 'New Patient', role='patient')
                patient = Patient.objects.create(user=new_user, full_name=title or 'New Patient')
            except Exception as e:
                return Response({"detail": f"Failed to create new patient: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        try:
            file_bytes = uploaded_file.read()
            analysis_bundle = analyze_report_bytes(file_bytes, uploaded_file.name, patient, title)
            raw_text = analysis_bundle["raw_text"]
            key_points = analysis_bundle["key_points"]
            params = analysis_bundle["params"]
            chunks = analysis_bundle["chunks"]
            analysis = analysis_bundle["analysis"]
            ml_predictions = analysis_bundle["ml_predictions"]
            combined_risk_level = analysis_bundle["combined_risk_level"]
            ai_summary_full = analysis["ai_summary"]

            # Save Medical Record to Database (with string sanitization)
            record = MedicalRecord(
                patient=patient,
                title=title,
                uploaded_file=uploaded_file,
                report_type=uploaded_file.name.split('.')[-1].upper() if '.' in uploaded_file.name else 'PDF',
                extracted_text=sanitize_db_string(raw_text),
                ai_summary=sanitize_db_string(ai_summary_full),
                risk_prediction=combined_risk_level,
                normal_comparison=sanitize_db_string("; ".join(analysis["abnormal_parameters"]) if analysis["abnormal_parameters"] else "All parameters normal."),
                uploaded_date=timezone.now()
            )
            record.save()

            # Create a VitalsLog entry for patient tracking
            from apps.patient.models import VitalsLog
            VitalsLog.objects.create(
                patient=patient.user,
                glucose=float(params.get("glucose")) if params.get("glucose") is not None else 90.0,
                systolic_bp=float(params.get("systolic_bp")) if params.get("systolic_bp") is not None else 120.0,
                diastolic_bp=float(params.get("diastolic_bp")) if params.get("diastolic_bp") is not None else 80.0,
                hba1c=float(params.get("hba1c")) if params.get("hba1c") is not None else 5.0,
                bmi=float(params.get("bmi")) if params.get("bmi") is not None else 22.0,
                logged_at=timezone.now()
            )

            # 6. Save RAG metadata and index FAISS
            vector_store = FAISSVectorStore()
            vector_store.save_document(record.report_id, patient.patient_id, chunks, key_points)
            
            # Save RAG Metadata record in DB
            RAGMetadata.objects.create(
                report=record,
                patient=patient,
                key_points=sanitize_db_string(key_points)
            )

            # Update patient status if HIGH risk
            if combined_risk_level == "HIGH":
                patient.status = "critical"
                patient.save()

            return Response({
                "id": record.report_id,
                "title": record.title,
                "upload_date": record.uploaded_date,
                "filename": uploaded_file.name,
                "uploaded_file": record.uploaded_file.url if record.uploaded_file else None,
                "report_type": record.report_type,
                "extracted_parameters": params,
                "analysis": {
                    **analysis,
                    "ai_summary": ai_summary_full,
                    "risk_level": combined_risk_level
                },
                "ml_predictions": ml_predictions
                ,
                "patient": {
                    "patient_id": patient.patient_id,
                    "full_name": patient.full_name,
                    "user_id": patient.user.id
                }
            }, status=status.HTTP_201_CREATED)

        except Exception as e:
            logger.exception("Failed to process and analyze medical file")
            return Response(
                {"detail": f"Failed to process and analyze medical file: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

class ManualReportView(APIView):
    permission_classes = [IsAnyUser]

    def post(self, request, *args, **kwargs):
        patient_id = request.data.get('patient_id')
        title = request.data.get('title')
        
        # Read parameters
        glucose = float(request.data.get('glucose', 0.0))
        hba1c = float(request.data.get('hba1c', 0.0))
        sysbp = float(request.data.get('sysbp', 0.0))
        diabp = float(request.data.get('diabp', 80.0))
        egfr = float(request.data.get('egfr', 0.0))
        ferritin = float(request.data.get('ferritin', 0.0))
        bnp = float(request.data.get('bnp', 0.0))
        clinical_notes = request.data.get('clinical_notes', '')

        # Additional parameters for ML prediction
        bmi = float(request.data.get('bmi', 28.8))
        smoking_history = request.data.get('smoking_history', 'never')
        chest_pain_type = request.data.get('chest_pain_type', 'ASY')
        cholesterol = float(request.data.get('cholesterol', 214.0))
        resting_ecg = request.data.get('resting_ecg', 'Normal')
        max_heart_rate = float(request.data.get('max_heart_rate', 150.0))
        exercise_angina = request.data.get('exercise_angina', 'N')
        oldpeak = float(request.data.get('oldpeak', 1.8))
        st_slope = request.data.get('st_slope', 'Flat')

        if not patient_id or not title:
            return Response(
                {"detail": "patient_id and title are required fields."},
                status=status.HTTP_400_BAD_REQUEST
            )

        patient = Patient.objects.filter(user_id=patient_id).first() or Patient.objects.filter(patient_id=patient_id).first()
        if not patient:
            return Response(
                {"detail": "Specified patient folder does not exist"},
                status=status.HTTP_404_NOT_FOUND
            )

        try:
            params = {
                "glucose": glucose,
                "hba1c": hba1c,
                "systolic_bp": sysbp,
                "diastolic_bp": diabp,
                "egfr": egfr,
                "ferritin": ferritin,
                "bnp": bnp
            }

            analysis = analyze_clinical_parameters(params)
            patient_age = float(patient.age) if patient.age is not None else 44.0
            patient_gender = str(patient.gender) if patient.gender is not None else "Female"

            hypertension = float(patient.medical_history is not None and "hypertension" in patient.medical_history.lower())
            if "hypertension" in request.data:
                hypertension = float(request.data.get("hypertension"))

            heart_disease = float(patient.medical_history is not None and ("heart disease" in patient.medical_history.lower() or "cardiovascular" in patient.medical_history.lower()))
            if "heart_disease" in request.data:
                heart_disease = float(request.data.get("heart_disease"))

            diabetes_input = {
                "gender": patient_gender,
                "age": patient_age,
                "hypertension": hypertension,
                "heart_disease": heart_disease,
                "smoking_history": smoking_history,
                "bmi": bmi if bmi > 0.0 else 22.0,
                "HbA1c_level": hba1c if hba1c > 0.0 else 5.0,
                "blood_glucose_level": glucose if glucose > 0.0 else 90.0
            }

            sex_mapped = "Male" if patient_gender.lower() in ["male", "m"] else "Female"
            heart_input = {
                "age": patient_age,
                "sex": sex_mapped,
                "chest_pain_type": chest_pain_type,
                "resting_bp": sysbp,
                "cholesterol": cholesterol,
                "fasting_blood_sugar": 1.0 if glucose > 120 else 0.0,
                "resting_ecg": resting_ecg,
                "max_heart_rate": max_heart_rate,
                "exercise_angina": exercise_angina,
                "oldpeak": oldpeak,
                "st_slope": st_slope
            }

            # Run ML predictions (Diabetes only by default, Heart disease backed up below)
            diab_res = predict_diabetes(diabetes_input)
            diabetes_prob = diab_res.get("risk_probability", 0.0)

            # BACKUP: Heart disease prediction model (uncomment to reactivate)
            # heart_res = predict_heart_disease(heart_input)
            # heart_prob = heart_res.get("risk_probability", 0.0)
            heart_res = None
            heart_prob = 0.0

            # Diabetes-only risk assessment
            combined_score = diabetes_prob * 10.0
            combined_risk_level = diab_res.get("risk_level", "LOW")

            ml_predictions = {
                "diabetes": diab_res,
                "heart": None,  # Disabled (Backed up)
                "combined": {
                    "score": round(combined_score, 1),
                    "risk_level": combined_risk_level
                }
            }

            # Save prediction record to database for CDSS tools access
            from apps.prediction.models import Prediction
            import json
            Prediction.objects.create(
                patient=patient,
                model_name="diabetes",
                prediction_result=json.dumps(diab_res),
                confidence_score=diabetes_prob,
                risk_level=combined_risk_level
            )

            # Compile summary (Diabetes-only by default)
            ml_summary_prefix = (
                f"Machine Learning Risk Assessment: Diabetes Score {round(combined_score, 1)}/10 ({combined_risk_level} RISK). "
                f"Diabetes Risk probability is {int(diabetes_prob*100)}% ({diab_res.get('risk_level')}).\n\n"
            )

            ai_summary_full = ml_summary_prefix + clinical_notes + "\n\nAI Range Summary: " + analysis["ai_summary"]

            # Save Medical Record
            record = MedicalRecord(
                patient=patient,
                title=title,
                uploaded_file=None,
                report_type="MANUAL",
                extracted_text="Manually generated laboratory report values.",
                ai_summary=sanitize_db_string(ai_summary_full),
                risk_prediction=combined_risk_level,
                normal_comparison=sanitize_db_string("; ".join(analysis["abnormal_parameters"]) if analysis["abnormal_parameters"] else "All parameters normal."),
                uploaded_date=timezone.now()
            )
            record.save()

            # Create a VitalsLog entry for patient tracking
            from apps.patient.models import VitalsLog
            VitalsLog.objects.create(
                patient=patient.user,
                glucose=glucose if glucose > 0.0 else 90.0,
                systolic_bp=sysbp if sysbp > 0.0 else 120.0,
                diastolic_bp=diabp if diabp > 0.0 else 80.0,
                hba1c=hba1c if hba1c > 0.0 else 5.0,
                bmi=bmi if bmi > 0.0 else 22.0,
                logged_at=timezone.now()
            )

            # Index FAISS using manual parameters summary context
            vector_store = FAISSVectorStore()
            chunks = [clinical_notes, f"Glucose: {glucose}, HbA1c: {hba1c}, BP: {sysbp}/{diabp}, eGFR: {egfr}"]
            vector_store.save_document(record.report_id, patient.patient_id, chunks, "Manual Summary")

            # Save RAG Metadata record in DB
            RAGMetadata.objects.create(
                report=record,
                patient=patient,
                key_points=sanitize_db_string("Manual Summary")
            )

            # Update patient status if HIGH risk
            if combined_risk_level == "HIGH":
                patient.status = "critical"
                patient.save()

            return Response({
                "id": record.report_id,
                "title": record.title,
                "upload_date": record.uploaded_date,
                "analysis": {
                    **analysis,
                    "ai_summary": ai_summary_full,
                    "risk_level": combined_risk_level
                },
                "ml_predictions": ml_predictions
            }, status=status.HTTP_201_CREATED)

        except Exception as e:
            return Response(
                {"detail": f"Failed to save manual clinical report: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class ExistingReportAnalyzeView(APIView):
    permission_classes = [IsAnyUser]
    parser_classes = [JSONParser]

    def post(self, request, report_id, *args, **kwargs):
        try:
            record = MedicalRecord.objects.select_related('patient').get(report_id=report_id)
        except MedicalRecord.DoesNotExist:
            return Response({"detail": "Medical report not found."}, status=status.HTTP_404_NOT_FOUND)

        if not record.uploaded_file:
            return Response({"detail": "This report does not have an uploaded PDF/image file to analyze."}, status=status.HTTP_400_BAD_REQUEST)

        with record.uploaded_file.open('rb') as file_handle:
            file_bytes = file_handle.read()

        analysis_bundle = analyze_report_bytes(file_bytes, record.uploaded_file.name, record.patient, record.title)
        analysis = analysis_bundle["analysis"]
        ml_predictions = analysis_bundle["ml_predictions"]

        record.extracted_text = analysis_bundle["raw_text"]
        record.ai_summary = analysis_bundle["analysis"]["ai_summary"]
        record.risk_prediction = analysis_bundle["combined_risk_level"]
        record.normal_comparison = "; ".join(analysis.get("abnormal_parameters", [])) if analysis.get("abnormal_parameters") else "All parameters normal."
        record.save(update_fields=['extracted_text', 'ai_summary', 'risk_prediction', 'normal_comparison'])

        vector_store = FAISSVectorStore()
        vector_store.save_document(record.report_id, record.patient.patient_id, analysis_bundle["chunks"], analysis_bundle["key_points"])

        RAGMetadata.objects.update_or_create(
            report=record,
            defaults={
                'patient': record.patient,
                'key_points': sanitize_db_string(analysis_bundle["key_points"])
            }
        )

        return Response({
            "id": record.report_id,
            "title": record.title,
            "upload_date": record.uploaded_date,
            "filename": record.uploaded_file.name,
            "uploaded_file": record.uploaded_file.url if record.uploaded_file else None,
            "report_type": record.report_type,
            "extracted_parameters": analysis_bundle["params"],
            "analysis": analysis,
            "ml_predictions": ml_predictions
        }, status=status.HTTP_200_OK)

class PatientReportsListView(APIView):
    permission_classes = [IsAnyUser]

    def get(self, request, patient_id, *args, **kwargs):
        # Support search by either user_id or patient_id
        patient = Patient.objects.filter(user_id=patient_id).first() or Patient.objects.filter(patient_id=patient_id).first()
        if not patient:
            return Response([], status=status.HTTP_200_OK)
            
        records = MedicalRecord.objects.filter(patient=patient).order_by('-uploaded_date')
        serializer = MedicalRecordSerializer(records, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

class ReportDetailView(APIView):
    permission_classes = [IsAnyUser]

    def get(self, request, id, *args, **kwargs):
        try:
            record = MedicalRecord.objects.get(report_id=id)
            serializer = MedicalRecordSerializer(record)
            return Response(serializer.data, status=status.HTTP_200_OK)
        except MedicalRecord.DoesNotExist:
            return Response(
                {"detail": "Medical report not found."},
                status=status.HTTP_404_NOT_FOUND
            )
