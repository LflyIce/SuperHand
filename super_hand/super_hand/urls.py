"""
URL configuration for super_hand project.
"""
from django.contrib import admin
from django.urls import path

from scrapers.base import item_detail_api
from api_views.temu import (
    product_list, sku_list, category_list, category_recommend,
    product_template, product_add, product_delete, stock_update,
    illegal_words_check, order_list, logistics_companies,
    image_proxy,
)
from api_views.publish import publish_from_1688, publish_preview
from api_views.collect import collect_html, collect_batch, collect_preview, collect_delete, collect_batch_delete

urlpatterns = [
    path('admin/', admin.site.urls),

    # 1688 采集
    path('api/item-detail/', item_detail_api),

    # TEMU 商品管理
    path('api/temu/products/', product_list),
    path('api/temu/skus/', sku_list),
    path('api/temu/categories/', category_list),
    path('api/temu/category/recommend/', category_recommend),
    path('api/temu/product/template/', product_template),
    path('api/temu/product/add/', product_add),
    path('api/temu/product/delete/', product_delete),
    path('api/temu/product/stock/', stock_update),
    path('api/temu/product/check-words/', illegal_words_check),

    # TEMU 订单管理
    path('api/temu/orders/', order_list),

    # TEMU 物流
    path('api/temu/logistics/', logistics_companies),

    # 图片代理
    path('api/temu/image-proxy/', image_proxy),

    # 采集（浏览器插件通道）
    path('api/collect/html/', collect_html),
    path('api/collect/batch/', collect_batch),
    path('api/collect/preview/', collect_preview),
    path('api/collect/delete/', collect_delete),
    path('api/collect/batch-delete/', collect_batch_delete),

    # 一键上架
    path('api/publish/', publish_from_1688),
    path('api/publish/preview/', publish_preview),
]
