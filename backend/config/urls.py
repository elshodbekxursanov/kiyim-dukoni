from django.conf import settings
from django.views.static import serve
import os

from django.urls import include, path, re_path
from django.views.generic import RedirectView
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

urlpatterns = [
    path("admin/", RedirectView.as_view(url=os.environ.get("ADMIN_PANEL_URL", "http://localhost:5174/"))),
    path("api/v1/", include("apps.api.urls")),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema")),
    # Uploaded / demo images. Served by Django itself (small catalog); move to object storage (S3/Cloudinary) when it grows.
    re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
]
