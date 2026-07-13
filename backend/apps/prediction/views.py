from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from apps.authentication.permissions import IsAnyUser
from apps.patient.models import Patient
from apps.prediction.models import Prediction
from apps.prediction.serializers import PredictionSerializer
from apps.prediction.ml_service import MLService

class PredictionCreateView(APIView):
    permission_classes = [IsAnyUser]

    def post(self, request, *args, **kwargs):
        patient_id = request.data.get('patient_id')
        model_name = request.data.get('model_name')
        
        # Deduce model name if not explicitly provided
        if not model_name:
            if 'chest_pain_type' in request.data or 'cholesterol' in request.data:
                model_name = 'heart'
            else:
                model_name = 'diabetes'

        # If patient_id is not passed, check if the authenticated user is a patient
        if not patient_id and request.user.role == 'patient':
            try:
                patient_id = request.user.patient_profile.patient_id
            except Exception:
                pass

        if not patient_id:
            # If still no patient_id, default to first patient Emily Thorne for clinical trials
            first_patient = Patient.objects.first()
            if first_patient:
                patient_id = first_patient.patient_id
            else:
                return Response(
                    {"detail": "patient_id is required or no patient profile exists."},
                    status=status.HTTP_400_BAD_REQUEST
                )

        try:
            res = MLService.run_prediction(patient_id, model_name, request.data)
            return Response(res, status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {"detail": f"ML Prediction failed: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

class PredictionHistoryView(APIView):
    permission_classes = [IsAnyUser]

    def get(self, request, *args, **kwargs):
        patient_id = request.query_params.get('patient_id')
        
        # If logged in as patient, enforce filtering by their own patient profile
        if request.user.role == 'patient':
            try:
                patient_id = request.user.patient_profile.patient_id
            except Exception:
                return Response({"detail": "Patient profile not found."}, status=status.HTTP_404_NOT_FOUND)

        if not patient_id:
            # If no patient_id provided, default to first patient Emily Thorne
            first_patient = Patient.objects.first()
            if first_patient:
                patient_id = first_patient.patient_id
            else:
                return Response([], status=status.HTTP_200_OK)

        predictions = Prediction.objects.filter(patient_id=patient_id).order_by('-created_at')
        serializer = PredictionSerializer(predictions, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)
