from django.db import models
from django.utils import timezone
from apps.patient.models import Patient

class MedicalRecord(models.Model):
    report_id = models.AutoField(primary_key=True)
    patient = models.ForeignKey(
        Patient,
        on_delete=models.CASCADE,
        related_name='records',
        db_column='patient_id'
    )
    title = models.CharField(max_length=255) # for frontend display name
    uploaded_file = models.FileField(upload_to='reports/', null=True, blank=True)
    report_type = models.CharField(max_length=100, null=True, blank=True)
    extracted_text = models.TextField(null=True, blank=True)
    
    # AI and analytical fields required by frontend
    ai_summary = models.TextField(null=True, blank=True)
    risk_prediction = models.CharField(max_length=50, null=True, blank=True)
    normal_comparison = models.TextField(null=True, blank=True)
    
    uploaded_date = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = 'patient_reports'
        ordering = ['-uploaded_date']

    def __str__(self):
        return f"Report {self.title} for Patient ID {self.patient.patient_id}"
