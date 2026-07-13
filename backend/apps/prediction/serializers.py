from rest_framework import serializers
from apps.prediction.models import Prediction

class PredictionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Prediction
        fields = (
            'prediction_id',
            'patient_id',
            'model_name',
            'prediction_result',
            'confidence_score',
            'risk_level',
            'created_at'
        )
