from django.urls import path
from .views import PredictionCreateView, PredictionHistoryView

urlpatterns = [
    path('predict', PredictionCreateView.as_view(), name='predict'),
    path('prediction/history', PredictionHistoryView.as_view(), name='prediction_history'),
]
