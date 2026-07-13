from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from apps.authentication.permissions import IsPatient, IsAnyUser
from apps.patient.models import Patient, VitalsLog
from apps.patient.serializers import PatientSerializer, VitalsLogSerializer
from apps.reports.models import MedicalRecord
from apps.reports.serializers import MedicalRecordSerializer

def get_or_create_default_profile(user):
    profile, created = Patient.objects.get_or_create(
        user=user,
        defaults={
            "full_name": user.name,
            "age": 30,
            "gender": "Male",
            "blood_group": "O+",
            "phone": "+1-555-0100",
            "address": "Baseline Address",
            "medical_history": "None",
            "status": "stable",
            "room": "N/A"
        }
    )
    return profile

class PatientProfileView(APIView):
    permission_classes = [IsPatient]

    def get(self, request, *args, **kwargs):
        profile = get_or_create_default_profile(request.user)
        serializer = PatientSerializer(profile)
        # Map keys for frontend compatibility
        data = serializer.data
        data['sex'] = profile.gender
        data['history'] = profile.medical_history
        data['bloodtype'] = profile.blood_group
        data['allergies'] = "None"
        data['doctor_name'] = "Dr. Julian Schmidt"
        data['activity_level'] = 30
        data['weight'] = 81.0
        data['height'] = 168.0
        return Response(data, status=status.HTTP_200_OK)

    def put(self, request, *args, **kwargs):
        profile = get_or_create_default_profile(request.user)
        serializer = PatientSerializer(profile, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            data = serializer.data
            data['sex'] = profile.gender
            data['history'] = profile.medical_history
            data['bloodtype'] = profile.blood_group
            data['allergies'] = "None"
            data['doctor_name'] = "Dr. Julian Schmidt"
            data['activity_level'] = 30
            data['weight'] = 81.0
            data['height'] = 168.0
            return Response(data, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class PatientReportsView(APIView):
    permission_classes = [IsAnyUser]

    def get(self, request, *args, **kwargs):
        # Allow checking reports of currently logged-in patient
        patient = Patient.objects.filter(user=request.user).first()
        if not patient:
            return Response(
                {"detail": "Patient profile not found."},
                status=status.HTTP_404_NOT_FOUND
            )
        records = MedicalRecord.objects.filter(patient=patient).order_by('-uploaded_date')
        serializer = MedicalRecordSerializer(records, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

class VitalsLogView(APIView):
    permission_classes = [IsPatient]

    def post(self, request, *args, **kwargs):
        serializer = VitalsLogSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        # Save vitals
        vitals_log = serializer.save(patient=request.user)

        # Update patient profile status based on logs
        profile = get_or_create_default_profile(request.user)
        glucose = serializer.validated_data.get('glucose')
        systolic_bp = serializer.validated_data.get('systolic_bp')

        if glucose >= 250:
            profile.status = "critical"
        elif glucose > 140 or systolic_bp > 130:
            profile.status = "observation"
        else:
            profile.status = "stable"
        profile.save()

        return Response(serializer.data, status=status.HTTP_201_CREATED)

class VitalsHistoryView(APIView):
    permission_classes = [IsPatient]

    def get(self, request, *args, **kwargs):
        logs = VitalsLog.objects.filter(patient=request.user)
        serializer = VitalsLogSerializer(logs, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

class HealthScoreView(APIView):
    permission_classes = [IsPatient]

    def get(self, request, *args, **kwargs):
        profile = get_or_create_default_profile(request.user)
        logs = VitalsLog.objects.filter(patient=request.user)[:5]

        score = 85

        # Compute BMI based on mock/saved weight and height
        weight = 81.0
        height = 168.0
        bmi = weight / ((height / 100.0) ** 2)
        if bmi > 25:
            score -= int((bmi - 25) * 1.5)

        # Activity level
        activity_level = 30
        if activity_level < 20:
            score -= 10
        elif activity_level > 40:
            score += 5

        if logs:
            avg_glucose = sum(log.glucose for log in logs) / len(logs)
            if avg_glucose > 140:
                score -= int((avg_glucose - 140) * 0.25)

            avg_sys = sum(log.systolic_bp for log in logs) / len(logs)
            if avg_sys > 130:
                score -= int((avg_sys - 130) * 0.5)

        final_score = min(max(score, 10), 100)

        status_text = "Metabolic levels are normal. Keep daily logs."
        if final_score < 60:
            status_text = "Action required: Glycemic and cardiovascular indicators showing severe deviations."
        elif final_score < 80:
            status_text = "Mild metabolic fluctuations. Incorporate dietary control."

        return Response({
            "score": final_score,
            "status_text": status_text,
            "status": profile.status
        }, status=status.HTTP_200_OK)
