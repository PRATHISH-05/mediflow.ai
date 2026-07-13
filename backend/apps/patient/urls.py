from django.urls import path
from .views import (
    PatientProfileView,
    PatientReportsView,
    VitalsLogView,
    VitalsHistoryView,
    HealthScoreView
)

urlpatterns = [
    path('profile', PatientProfileView.as_view(), name='patient_profile'),
    path('reports', PatientReportsView.as_view(), name='patient_reports'),
    path('vitals', VitalsLogView.as_view(), name='patient_vitals_log'),
    path('vitals/history', VitalsHistoryView.as_view(), name='patient_vitals_history'),
    path('health-score', HealthScoreView.as_view(), name='patient_health_score'),
]
