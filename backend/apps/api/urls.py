from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views_admin as A
from . import views_auth as V
from . import views_public as P

router = DefaultRouter()
router.register("admin/reviews", A.ReviewAdmin, "admin-review")
router.register("admin/contacts", A.ContactAdmin, "admin-contact")
router.register("admin/pages", A.InfoPageAdmin, "admin-page")
router.register("admin/subscribers", A.SubscriberAdmin, "admin-subscriber")
router.register("admin/categories", A.CategoryAdmin, "admin-category")
router.register("admin/brands", A.BrandAdmin, "admin-brand")
router.register("admin/products", A.ProductAdmin, "admin-product")
router.register("admin/warehouses", A.WarehouseAdmin, "admin-warehouse")
router.register("admin/inventory", A.InventoryAdmin, "admin-inventory")
router.register("admin/orders", A.OrderAdmin, "admin-order")
router.register("admin/promos", A.PromoAdmin, "admin-promo")
router.register("admin/banners", A.BannerAdmin, "admin-banner")
router.register("admin/branches", A.BranchAdmin, "admin-branch")
router.register("admin/tariffs", A.TariffAdmin, "admin-tariff")
router.register("admin/staff", A.StaffAdmin, "admin-staff")

urlpatterns = [
    path("admin/site-settings/", A.SiteSettingsAdmin.as_view()),
    path("site/settings/", P.PublicSiteSettings.as_view()),
    path("pages/", P.PublicPageList.as_view()),
    path("pages/<slug:slug>/", P.PublicPageDetail.as_view()),
    path("auth/telegram/", P.TelegramAuthView.as_view()),
    path("auth/web/", P.WebGuestAuthView.as_view()),
    path("auth/register/", V.RegisterView.as_view()),
    path("auth/login/", V.LoginView.as_view()),
    path("auth/refresh/", V.RefreshView.as_view()),
    path("auth/logout/", V.LogoutView.as_view()),
    path("auth/password/", V.ChangePasswordView.as_view()),
    path("me/", P.MeView.as_view()),
    path("me/addresses/", P.AddressList.as_view()),
    path("me/addresses/<int:pk>/", P.AddressDetail.as_view()),
    path("categories/", P.CategoryList.as_view()),
    path("brands/", P.BrandList.as_view()),
    path("banners/", P.BannerList.as_view()),
    path("products/", P.ProductList.as_view()),
    path("products/<int:pk>/", P.ProductDetail.as_view()),
    path("products/<int:pk>/related/", P.RelatedProducts.as_view()),
    path("products/<int:pk>/reviews/", P.ProductReviews.as_view()),
    path("reviews/featured/", P.FeaturedReviews.as_view()),
    path("contact/", P.ContactCreate.as_view()),
    path("newsletter/", P.NewsletterSubscribe.as_view()),
    path("search/", P.ProductList.as_view()),
    path("cart/", P.CartView.as_view()),
    path("cart/items/", P.CartItems.as_view()),
    path("cart/items/<int:pk>/", P.CartItemDetail.as_view()),
    path("cart/promo/", P.CartPromo.as_view()),
    path("wishlist/", P.WishlistView.as_view()),
    path("wishlist/<int:product_id>/", P.WishlistDelete.as_view()),
    path("orders/", P.OrderCreate.as_view()),
    path("orders/my/", P.MyOrders.as_view()),
    path("orders/<int:pk>/", P.OrderDetail.as_view()),
    path("orders/<int:pk>/cancel/", P.OrderCancel.as_view()),
    path("payments/initiate/", P.PaymentInitiate.as_view()),
    path("payments/mock-confirm/", P.PaymentMockConfirm.as_view()),
    path("payments/callback/<str:provider>/", P.PaymentCallback.as_view()),
    path("delivery/options/", P.DeliveryOptions.as_view()),
    path("promotions/validate/", P.PromoValidate.as_view()),
    path("admin/auth/login/", A.StaffLogin.as_view()),
    path("admin/me/", A.StaffMe.as_view()),
    path("admin/upload/", A.UploadView.as_view()),
    path("admin/customers/", A.CustomerAdmin.as_view()),
    path("admin/analytics/", A.AnalyticsView.as_view()),
    path("admin/audit/", A.AuditAdmin.as_view()),
    path("", include(router.urls)),
]
