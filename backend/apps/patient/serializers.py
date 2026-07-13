from rest_framework import serializers
from apps.patient.models import Patient, VitalsLog, Appointment

class PatientSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    user_id = serializers.IntegerField(source='user.id', read_only=True)

    class Meta:
        model = Patient
        fields = (
            'patient_id',
            'user_id',
            'username',
            'email',
            'full_name',
            'age',
            'gender',
            'blood_group',
            'phone',
            'address',
            'medical_history',
            'status',
            'room',
            'created_at'
        )

class VitalsLogSerializer(serializers.ModelSerializer):
    patient_email = serializers.EmailField(source='patient.email', read_only=True)

    class Meta:
        model = VitalsLog
        fields = (
            'id',
            'patient',
            'patient_email',
            'glucose',
            'systolic_bp',
            'diastolic_bp',
            'hba1c',
            'bmi',
            'logged_at'
        )
        read_only_fields = ('id', 'patient', 'logged_at')


class AppointmentSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source='patient.patient_profile.full_name', read_only=True)
    patient_email = serializers.EmailField(source='patient.email', read_only=True)

    class Meta:
        model = Appointment
        fields = (
            'id',
            'patient',
            'patient_name',
            'patient_email',
            'doctor_name',
            'appointment_date',
            'appointment_time',
            'status',
            'created_at',
        )
        read_only_fields = ('id', 'created_at', 'status', 'doctor_name')
