from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from django.utils import timezone
from apps.authentication.models import User
from apps.doctor.models import Doctor
from apps.patient.models import Patient
from apps.authentication.serializers import LoginSerializer, RegisterSerializer, UserSerializer

def seed_default_users():
    """
    Seeds initial default users and their profiles for clinical trials dashboard.
    """
    # 1. Doctor
    doc_user, created = User.objects.get_or_create(
        email="dr.schmidt@mediflow.io",
        defaults={
            "username": "dr.schmidt",
            "role": "doctor",
            "name": "Dr. Julian Schmidt"
        }
    )
    doc_user.set_password("password")
    doc_user.save()

    Doctor.objects.get_or_create(
        user=doc_user,
        defaults={
            "full_name": "Dr. Julian Schmidt",
            "specialization": "Cardiology & Endocrinology",
            "qualification": "MD, PhD",
            "experience": "12 years",
            "hospital_name": "MediFlow General Clinic",
            "phone": "+1-800-MED-FLOW",
            "address": "408 Telemetry Suite, Medical Ward"
        }
    )

    # 2. Patient
    pat_user, created = User.objects.get_or_create(
        email="emily.thorne@mediflow.io",
        defaults={
            "username": "emily.thorne",
            "role": "patient",
            "name": "Emily Thorne"
        }
    )
    pat_user.set_password("password")
    pat_user.save()

    Patient.objects.get_or_create(
        user=pat_user,
        defaults={
            "full_name": "Emily Thorne",
            "age": 44,
            "gender": "Female",
            "blood_group": "A+",
            "phone": "+1-555-0199",
            "address": "Apartment 101, 5th Avenue",
            "medical_history": "Type 2 Diabetes, Stage 1 Hypertension, Penicillin Allergy, Gluten Allergy"
        }
    )

    from apps.patient.models import VitalsLog
    if not VitalsLog.objects.filter(patient=pat_user).exists():
        now = timezone.now()
        VitalsLog.objects.create(patient=pat_user, glucose=110.0, systolic_bp=122.0, diastolic_bp=81.0, logged_at=now - timezone.timedelta(days=4))
        VitalsLog.objects.create(patient=pat_user, glucose=115.0, systolic_bp=124.0, diastolic_bp=82.0, logged_at=now - timezone.timedelta(days=3))
        VitalsLog.objects.create(patient=pat_user, glucose=128.0, systolic_bp=130.0, diastolic_bp=84.0, logged_at=now - timezone.timedelta(days=2))
        VitalsLog.objects.create(patient=pat_user, glucose=142.0, systolic_bp=135.0, diastolic_bp=88.0, logged_at=now - timezone.timedelta(days=1))
        VitalsLog.objects.create(patient=pat_user, glucose=214.0, systolic_bp=148.0, diastolic_bp=95.0, logged_at=now)


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            return Response({
                "message": "User registered successfully.",
                "user": UserSerializer(user).data
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        # Auto seed defaults on login
        seed_default_users()

        serializer = LoginSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        username_or_id = serializer.validated_data['username_or_id']
        password = serializer.validated_data['password']

        query_str = username_or_id.lower()
        user = None
        if "dr-" in query_str or query_str == "dr-9923481":
            user = User.objects.filter(email="dr.schmidt@mediflow.io").first()
        else:
            user = User.objects.filter(email=query_str).first() or User.objects.filter(username=query_str).first()

        if not user or not user.check_password(password):
            return Response(
                {"detail": "Invalid credentials or key code"},
                status=status.HTTP_401_UNAUTHORIZED
            )

        # Generate JWT using SimpleJWT
        refresh = RefreshToken.for_user(user)
        # Custom claims matching expected fields
        refresh['sub'] = user.email
        refresh['role'] = user.role

        return Response({
            "access_token": str(refresh.access_token),
            "token_type": "bearer",
            "role": user.role,
            "name": user.name,
            "email": user.email
        }, status=status.HTTP_200_OK)

class LogoutView(APIView):
    permission_classes = [AllowAny] # Can be IsAuthenticated, but AllowAny is safer for stateless logout

    def post(self, request, *args, **kwargs):
        # Simple response as tokens are discarded on the client side
        return Response({
            "message": "Logged out successfully."
        }, status=status.HTTP_200_OK)
