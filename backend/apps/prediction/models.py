from django.db import models
from django.utils import timezone
from apps.patient.models import Patient

class Prediction(models.Model):
    prediction_id = models.AutoField(primary_key=True)
    patient = models.ForeignKey(
        Patient,
        on_delete=models.CASCADE,
        related_name='predictions',
        db_column='patient_id'
    )
    model_name = models.CharField(max_length=100)
    prediction_result = models.TextField() # disease prediction or json output
    confidence_score = models.FloatField()
    risk_level = models.CharField(max_length=50) # LOW, MEDIUM, HIGH
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = 'predictions'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.model_name} prediction for patient {self.patient.patient_id}"
