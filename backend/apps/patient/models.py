from django.db import models
from django.conf import settings
from django.utils import timezone

class Patient(models.Model):
    patient_id = models.AutoField(primary_key=True)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='patient_profile',
        db_column='user_id'
    )
    full_name = models.CharField(max_length=255)
    age = models.IntegerField(null=True, blank=True)
    gender = models.CharField(max_length=50, null=True, blank=True)
    blood_group = models.CharField(max_length=20, null=True, blank=True)
    phone = models.CharField(max_length=50, null=True, blank=True)
    address = models.TextField(null=True, blank=True)
    medical_history = models.TextField(null=True, blank=True)
    
    # Dashboard status and room fields to support front-end compatibility
    status = models.CharField(max_length=50, default='stable') # stable, observation, critical
    room = models.CharField(max_length=100, default='N/A')
    
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = 'patients'

    def __str__(self):
        return self.full_name

class VitalsLog(models.Model):
    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='vitals'
    )
    glucose = models.FloatField()
    systolic_bp = models.FloatField()
    diastolic_bp = models.FloatField()
    hba1c = models.FloatField(null=True, blank=True)
    bmi = models.FloatField(null=True, blank=True)
    logged_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = 'vitals_logs'
        ordering = ['-logged_at']

    def __str__(self):
        return f"Vitals log for {self.patient.email} at {self.logged_at}"

class Appointment(models.Model):
    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='appointments'
    )
    doctor_name = models.CharField(max_length=255, default="Dr. Julian Schmidt")
    appointment_date = models.DateField()
    appointment_time = models.TimeField()
    status = models.CharField(max_length=50, default="Scheduled") # Scheduled, Rescheduled, Cancelled, Completed
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = 'appointments'
        ordering = ['-appointment_date', '-appointment_time']

    def __str__(self):
        return f"Appointment for {self.patient.email} with {self.doctor_name} at {self.appointment_date} {self.appointment_time}"
