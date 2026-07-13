from rest_framework import serializers
from apps.reports.models import MedicalRecord

class MedicalRecordSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source='report_id', read_only=True)
    file_path = serializers.SerializerMethodField()
    upload_date = serializers.DateTimeField(source='uploaded_date', read_only=True)
    ocr_content = serializers.CharField(source='extracted_text', required=False, allow_blank=True)

    class Meta:
        model = MedicalRecord
        fields = (
            'id',
            'patient_id',
            'title',
            'uploaded_file',
            'file_path',
            'upload_date',
            'ocr_content',
            'ai_summary',
            'risk_prediction',
            'normal_comparison',
            'report_type'
        )

    def get_file_path(self, obj):
        # Fallback to make frontend file paths render properly
        if obj.uploaded_file:
            return os.path.basename(obj.uploaded_file.name)
        return "Manually Generated"

import os
