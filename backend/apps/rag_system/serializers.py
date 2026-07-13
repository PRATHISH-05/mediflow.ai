from rest_framework import serializers
from apps.rag_system.models import RAGMetadata

class RAGMetadataSerializer(serializers.ModelSerializer):
    class Meta:
        model = RAGMetadata
        fields = '__all__'
