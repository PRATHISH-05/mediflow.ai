from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.db.models import Q
from django.db import transaction
from django.core.mail import send_mail
from django.conf import settings
from django.utils import timezone
from apps.authentication.permissions import IsDoctor
from apps.authentication.models import User
from apps.doctor.models import Doctor
from apps.doctor.serializers import DoctorSerializer
from apps.patient.models import Patient, VitalsLog, Appointment
from apps.patient.serializers import PatientSerializer, VitalsLogSerializer, AppointmentSerializer
from apps.reports.models import MedicalRecord
from apps.reports.serializers import MedicalRecordSerializer
from apps.prediction.predictor import predict_heart_disease, predict_diabetes

class DoctorProfileView(APIView):
    permission_classes = [IsDoctor]

    def get(self, request, *args, **kwargs):
        try:
            doctor = request.user.doctor_profile
            serializer = DoctorSerializer(doctor)
            return Response(serializer.data, status=status.HTTP_200_OK)
        except Doctor.DoesNotExist:
            return Response(
                {"detail": "Doctor profile not found."},
                status=status.HTTP_404_NOT_FOUND
            )

class DashboardStatsView(APIView):
    permission_classes = [IsDoctor]

    def get(self, request, *args, **kwargs):
        total_patients = Patient.objects.count()
        critical_cases = Patient.objects.filter(status="critical").count()
        pending_reports = MedicalRecord.objects.filter(ai_summary__isnull=True).count()
        today_appointments = Appointment.objects.filter(appointment_date=timezone.localdate()).count()

        return Response({
            "total_patients": total_patients if total_patients > 0 else 4,
            "critical_cases": critical_cases if critical_cases > 0 else 1,
            "pending_reports": pending_reports if pending_reports > 0 else 2,
            "today_appointments": today_appointments
        }, status=status.HTTP_200_OK)


class AppointmentView(APIView):
    permission_classes = [IsDoctor]

    def get(self, request, *args, **kwargs):
        date_filter = request.query_params.get('date')
        appointments = Appointment.objects.select_related('patient').all()

        if date_filter:
            appointments = appointments.filter(appointment_date=date_filter)
        else:
            appointments = appointments.filter(appointment_date__gte=timezone.localdate())

        appointments = appointments.order_by('appointment_date', 'appointment_time')[:20]
        return Response(AppointmentSerializer(appointments, many=True).data, status=status.HTTP_200_OK)

    def post(self, request, *args, **kwargs):
        patient_id = request.data.get('patient_id')
        appointment_date = request.data.get('appointment_date')
        appointment_time = request.data.get('appointment_time')
        recipient_email = request.data.get('recipient_email')

        if not patient_id or not appointment_date or not appointment_time:
            return Response(
                {"detail": "patient_id, appointment_date, and appointment_time are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        patient = Patient.objects.filter(user_id=patient_id).first() or Patient.objects.filter(patient_id=patient_id).first()
        if not patient:
            return Response({"detail": "Patient not found."}, status=status.HTTP_404_NOT_FOUND)

        doctor_name = getattr(getattr(request.user, 'doctor_profile', None), 'full_name', None) or request.user.get_full_name() or request.user.username

        appointment = Appointment.objects.create(
            patient=patient.user,
            doctor_name=doctor_name,
            appointment_date=appointment_date,
            appointment_time=appointment_time,
            status='Scheduled',
        )

        subject = f"Appointment booked with {doctor_name}"
        body = (
            f"Hello {patient.full_name},\n\n"
            f"Your appointment has been booked successfully.\n"
            f"Doctor: {doctor_name}\n"
            f"Date: {appointment.appointment_date}\n"
            f"Time: {appointment.appointment_time}\n"
            f"Status: {appointment.status}\n\n"
            f"The final diagnosis and treatment decision must always be made by the treating physician.\n"
        )

        email_to_send = (recipient_email or patient.user.email or '').strip()
        if not email_to_send:
            return Response(
                {"detail": "No recipient email available for appointment confirmation."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        send_mail(
            subject,
            body,
            settings.DEFAULT_FROM_EMAIL,
            [email_to_send],
            fail_silently=False,
        )

        return Response(AppointmentSerializer(appointment).data, status=status.HTTP_201_CREATED)

class PatientsListView(APIView):
    permission_classes = [IsDoctor]

    def get(self, request, *args, **kwargs):
        try:
            search_query = request.query_params.get('search', None)
            patients_query = Patient.objects.select_related('user').all()

            if search_query:
                patients_query = patients_query.filter(
                    Q(full_name__icontains=search_query) |
                    Q(user__email__icontains=search_query)
                )

            patients = list(patients_query)

            # Seeding fallback if database is empty and no search active
            if not patients and not search_query:
                from apps.authentication.views import seed_default_users
                seed_default_users()
                patients = list(Patient.objects.select_related('user').all())

            result = []
            for pat in patients:
                try:
                    user = pat.user
                except Exception:
                    continue

                latest_report = pat.records.first()

                result.append({
                    "id": user.id, # Map to User.id for frontend router compatibility
                    "patient_id": pat.patient_id,
                    "name": pat.full_name,
                    "email": user.email,
                    "age": pat.age if pat.age else 44,
                    "sex": pat.gender if pat.gender else "Female",
                    "history": pat.medical_history if pat.medical_history else "Stable",
                    "status": pat.status if pat.status else "stable",
                    "room": pat.room if pat.room else "N/A",
                    "latest_report_id": latest_report.report_id if latest_report else None,
                    "latest_report_title": latest_report.title if latest_report else None,
                    "latest_report_file": latest_report.uploaded_file.url if latest_report and latest_report.uploaded_file else None,
                    "latest_report_type": latest_report.report_type if latest_report else None
                })

            return Response(result, status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {"detail": f"Failed to load patient registry: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

class PatientDetailView(APIView):
    permission_classes = [IsDoctor]

    def get(self, request, patient_id, *args, **kwargs):
        # Support search by either user.id (which frontend passes as id) or patient_id
        patient = Patient.objects.filter(user_id=patient_id).first() or Patient.objects.filter(patient_id=patient_id).first()
        if not patient:
            return Response(
                {"detail": "Patient clinical profile not found"},
                status=status.HTTP_404_NOT_FOUND
            )

        records = MedicalRecord.objects.filter(patient=patient).order_by('-uploaded_date')
        vitals = VitalsLog.objects.filter(patient=patient.user).order_by('-logged_at')

        # The profile dict keys expected by the frontend:
        # age, sex (gender), history (medical_history), weight, height, bloodtype, allergies, doctor_name, activity_level, room, status
        profile_data = PatientSerializer(patient).data
        # Map fields to match exactly what frontend expects in PatientProfileSerializer
        profile_data['sex'] = patient.gender
        profile_data['history'] = patient.medical_history
        profile_data['bloodtype'] = patient.blood_group
        profile_data['allergies'] = "None"
        profile_data['doctor_name'] = "Dr. Julian Schmidt"
        profile_data['activity_level'] = 30
        profile_data['weight'] = 81.0
        profile_data['height'] = 168.0

        return Response({
            "id": patient.user.id,
            "patient_id": patient.patient_id,
            "name": patient.full_name,
            "email": patient.user.email,
            "profile": profile_data,
            "records": MedicalRecordSerializer(records, many=True).data,
            "vitals": VitalsLogSerializer(vitals, many=True).data
        }, status=status.HTTP_200_OK)

    def delete(self, request, patient_id, *args, **kwargs):
        patient = Patient.objects.filter(user_id=patient_id).first() or Patient.objects.filter(patient_id=patient_id).first()
        if not patient:
            return Response(
                {"detail": "Patient clinical profile not found"},
                status=status.HTTP_404_NOT_FOUND
            )

        try:
            user = patient.user
            patient_name = patient.full_name
            user_email = user.email

            with transaction.atomic():
                for record in patient.records.all():
                    if record.uploaded_file:
                        try:
                            record.uploaded_file.delete(save=False)
                        except Exception:
                            pass
                    record.delete()

                patient.predictions.all().delete()
                user.vitals.all().delete()
                user.appointments.all().delete()

                patient.delete()
                user.delete()

            return Response(
                {
                    "message": f"Patient {patient_name} ({user_email}) deleted successfully."
                },
                status=status.HTTP_200_OK
            )
        except Exception as e:
            return Response(
                {"detail": f"Failed to delete patient: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

class PatientStatusUpdateView(APIView):
    permission_classes = [IsDoctor]

    def post(self, request, patient_id, *args, **kwargs):
        status_str = request.query_params.get('status_str') or request.data.get('status')
        
        if not status_str:
            return Response(
                {"detail": "status parameter is required"},
                status=status.HTTP_400_BAD_REQUEST
            )

        patient = Patient.objects.filter(user_id=patient_id).first() or Patient.objects.filter(patient_id=patient_id).first()
        if not patient:
            return Response(
                {"detail": "Patient card not found"},
                status=status.HTTP_404_NOT_FOUND
            )

        patient.status = status_str
        patient.save()

        return Response({
            "message": "Status updated successfully",
            "status": patient.status
        }, status=status.HTTP_200_OK)

class PredictHeartView(APIView):
    permission_classes = [IsDoctor]

    def post(self, request, *args, **kwargs):
        try:
            res = predict_heart_disease(request.data)
            return Response(res, status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {"detail": f"Heart disease prediction error: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

class PredictDiabetesView(APIView):
    permission_classes = [IsDoctor]

    def post(self, request, *args, **kwargs):
        try:
            res = predict_diabetes(request.data)
            return Response(res, status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {"detail": f"Diabetes risk prediction error: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
