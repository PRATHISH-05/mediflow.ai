from django.db import models
from django.conf import settings
from django.utils import timezone

class Doctor(models.Model):
    doctor_id = models.AutoField(primary_key=True)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='doctor_profile',
        db_column='user_id'
    )
    full_name = models.CharField(max_length=255)
    specialization = models.CharField(max_length=255, null=True, blank=True)
    qualification = models.CharField(max_length=255, null=True, blank=True)
    experience = models.CharField(max_length=100, null=True, blank=True) # e.g. "10 years" or 10
    hospital_name = models.CharField(max_length=255, null=True, blank=True)
    phone = models.CharField(max_length=50, null=True, blank=True)
    address = models.TextField(null=True, blank=True)
    profile_image = models.CharField(max_length=500, null=True, blank=True) # file path or url
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = 'doctors'

    def __str__(self):
        return self.full_name
