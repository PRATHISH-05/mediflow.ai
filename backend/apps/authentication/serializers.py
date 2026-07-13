from rest_framework import serializers
from apps.authentication.models import User
from apps.doctor.models import Doctor
from apps.patient.models import Patient

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'name', 'role', 'created_at')

class LoginSerializer(serializers.Serializer):
    username_or_id = serializers.CharField()
    password = serializers.CharField(write_only=True)

class RegisterSerializer(serializers.Serializer):
    username = serializers.CharField(required=True)
    email = serializers.EmailField(required=True)
    password = serializers.CharField(write_only=True, required=True)
    role = serializers.ChoiceField(choices=[('doctor', 'Doctor'), ('patient', 'Patient')], required=True)
    full_name = serializers.CharField(required=True)
    
    # Doctor optional profile fields
    specialization = serializers.CharField(required=False, allow_blank=True)
    qualification = serializers.CharField(required=False, allow_blank=True)
    experience = serializers.CharField(required=False, allow_blank=True)
    hospital_name = serializers.CharField(required=False, allow_blank=True)
    phone = serializers.CharField(required=False, allow_blank=True)
    address = serializers.CharField(required=False, allow_blank=True)
    profile_image = serializers.CharField(required=False, allow_blank=True)
    
    # Patient optional profile fields
    age = serializers.IntegerField(required=False, allow_null=True)
    gender = serializers.CharField(required=False, allow_blank=True)
    blood_group = serializers.CharField(required=False, allow_blank=True)
    medical_history = serializers.CharField(required=False, allow_blank=True)

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("A user with this username already exists.")
        return value

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def create(self, validated_data):
        role = validated_data['role']
        password = validated_data.pop('password')
        username = validated_data['username']
        email = validated_data['email']
        name = validated_data['full_name']
        
        # Create base user
        user = User.objects.create_user(
            email=email,
            username=username,
            password=password,
            name=name,
            role=role
        )

        if role == 'doctor':
            Doctor.objects.create(
                user=user,
                full_name=name,
                specialization=validated_data.get('specialization', ''),
                qualification=validated_data.get('qualification', ''),
                experience=validated_data.get('experience', ''),
                hospital_name=validated_data.get('hospital_name', ''),
                phone=validated_data.get('phone', ''),
                address=validated_data.get('address', ''),
                profile_image=validated_data.get('profile_image', '')
            )
        elif role == 'patient':
            Patient.objects.create(
                user=user,
                full_name=name,
                age=validated_data.get('age', None),
                gender=validated_data.get('gender', ''),
                blood_group=validated_data.get('blood_group', ''),
                phone=validated_data.get('phone', ''),
                address=validated_data.get('address', ''),
                medical_history=validated_data.get('medical_history', '')
            )
        return user
