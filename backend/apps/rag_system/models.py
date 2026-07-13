from django.db import models
from django.utils import timezone
from apps.patient.models import Patient
from apps.reports.models import MedicalRecord

class RAGMetadata(models.Model):
    id = models.AutoField(primary_key=True)
    report = models.ForeignKey(
        MedicalRecord,
        on_delete=models.CASCADE,
        related_name='rag_metadata',
        db_column='report_id'
    )
    patient = models.ForeignKey(
        Patient,
        on_delete=models.CASCADE,
        related_name='rag_metadata',
        db_column='patient_id'
    )
    key_points = models.TextField(null=True, blank=True) # extracted medical key points
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = 'rag_metadata'

    def __str__(self):
        return f"RAG Metadata for Report {self.report.report_id}"
