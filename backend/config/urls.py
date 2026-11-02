from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework_simplejwt.views import TokenRefreshView, TokenVerifyView

from apps.users.views import (
    GoogleAuthView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    RegisterView,
    ResendVerificationView,
    ThrottledTokenObtainPairView,
    TwoFactorLoginView,
    VerifyEmailView,
)

# Schema/docs and /admin/ are meta endpoints, not versioned data; everything
# under api/v1/ is the actual, versioned API surface.
v1_patterns = [
    path("auth/register/", RegisterView.as_view(), name="register"),
    path("auth/google/", GoogleAuthView.as_view(), name="google_auth"),
    path("auth/password-reset/", PasswordResetRequestView.as_view(), name="password_reset"),
    path("auth/verify-email/", VerifyEmailView.as_view(), name="verify_email"),
    path("auth/verify-email/resend/", ResendVerificationView.as_view(), name="verify_email_resend"),
    path("auth/password-reset/confirm/", PasswordResetConfirmView.as_view(), name="password_reset_confirm"),
    path("auth/token/", ThrottledTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("auth/two-factor/", TwoFactorLoginView.as_view(), name="two_factor_login"),
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("auth/token/verify/", TokenVerifyView.as_view(), name="token_verify"),
    path("users/", include("apps.users.urls")),
    path("catalog/", include("apps.catalog.urls")),
    path("orders/", include("apps.orders.urls")),
    path("payments/", include("apps.payments.urls")),
    path("delivery/", include("apps.delivery.urls")),
    path("promotions/", include("apps.promotions.urls")),
    path("newsletter/", include("apps.marketing.urls")),
    path("dashboard/", include("apps.dashboard.urls")),
    path("returns/", include("apps.returns.urls")),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="docs"),
    path("api/v1/", include(v1_patterns)),
]

# Dev-only: runserver doesn't serve uploaded media on its own. Prod serves
# media via S3/CDN (see USE_S3 in settings/base.py) or a real web server, not Django.
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
