from rest_framework import serializers
from apps.doctor.models import Doctor

class DoctorSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = Doctor
        fields = (
            'doctor_id',
            'username',
            'email',
            'full_name',
            'specialization',
            'qualification',
            'experience',
            'hospital_name',
            'phone',
            'address',
            'profile_image',
            'created_at'
        )
