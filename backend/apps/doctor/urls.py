from django.urls import path
from .views import (
    DoctorProfileView,
    DashboardStatsView,
    AppointmentView,
    PatientsListView,
    PatientDetailView,
    PatientStatusUpdateView,
    PredictHeartView,
    PredictDiabetesView
)

urlpatterns = [
    path('profile', DoctorProfileView.as_view(), name='doctor_profile'),
    path('dashboard-stats', DashboardStatsView.as_view(), name='doctor_dashboard_stats'),
    path('appointments', AppointmentView.as_view(), name='doctor_appointments'),
    path('patients', PatientsListView.as_view(), name='doctor_patients_list'),
    path('patient/<int:patient_id>', PatientDetailView.as_view(), name='doctor_patient_detail'),
    path('patient/<int:patient_id>/status', PatientStatusUpdateView.as_view(), name='doctor_patient_status_update'),
    path('predict-heart', PredictHeartView.as_view(), name='doctor_predict_heart'),
    path('predict-diabetes', PredictDiabetesView.as_view(), name='doctor_predict_diabetes'),
]
