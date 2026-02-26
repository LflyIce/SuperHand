"""super_hand 项目路由配置。"""
from django.contrib import admin
from django.urls import path
from scrapers.base import item_detail_api
from super_hand.temu_views import (
    build_temu_method_urlpatterns,
    temu_invoke_api,
    temu_method_catalog_api,
)

urlpatterns = [
    path('admin/', admin.site.urls),
    # 1688 商品详情抓取接口。
    path('api/item-detail/', item_detail_api),
    # Temu 方法目录查询接口。
    path('api/temu/methods/', temu_method_catalog_api),
    # Temu 通用方法调用接口。
    path('api/temu/invoke/', temu_invoke_api),
]

# Temu 每个方法的独立 URL（自动生成）。
urlpatterns += build_temu_method_urlpatterns()
