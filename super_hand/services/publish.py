"""
1688 → TEMU 一键上架服务

流程：
1. 抓取 1688 商品详情
2. 智能匹配 TEMU 类目
3. 转换图片（主图、SKU图）
4. 映射属性/SKU
5. 调用 TEMU API 上架
"""
import json
import logging
from dataclasses import dataclass, field, asdict
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)


@dataclass
class PublishResult:
    """上架结果"""
    success: bool = False
    message: str = ""
    goods_id: Optional[int] = None
    step: str = ""  # 当前步骤
    warnings: List[str] = field(default_factory=list)
    data: Any = None  # 原始响应数据


@dataclass
class MappingConfig:
    """映射配置"""
    # 类目映射：1688类目名 → TEMU类目ID
    category_map: Dict[str, int] = field(default_factory=dict)
    # 默认站点（日本半托管）
    bind_site_ids: List[int] = field(default_factory=lambda: [85])
    # 默认发货渠道
    default_channel_type: int = 2
    # 图片上传类型
    image_upload_type: int = 1  # 1-图片


class AlibabaToTemuMapper:
    """1688 商品 → TEMU 商品映射器"""

    def __init__(self, config: MappingConfig = None):
        self.config = config or MappingConfig()

    def map_title(self, alibaba_item) -> str:
        """转换标题：中文 → 英文（简单处理）"""
        # TEMU 需要英文标题，这里先保留原标题
        # 后续可接入翻译 API
        return alibaba_item.title

    def map_main_images(self, alibaba_item) -> List[str]:
        """提取主图（最多9张）"""
        images = alibaba_item.main_images or []
        return images[:9]

    def map_sku_list(self, alibaba_item) -> List[Dict[str, Any]]:
        """
        转换 SKU 列表为 TEMU 格式
        TEMU SKU 格式：[{thumbUrl, specList, supplierPrice, ...}]
        """
        sku_list = []
        for sku in (alibaba_item.sku_map or []):
            temu_sku = {
                "thumbUrl": sku.get("image") or "",
                "currencyType": "USD",
                "supplierPrice": self._price_to_cents(sku.get("price")),
                "productSkuSpecReqs": [
                    {
                        "specId": 0,  # 需要通过属性模板获取实际 specId
                        "specName": attr.get("prop", ""),
                        "specValue": attr.get("value", ""),
                    }
                    for attr in (sku.get("attrs") or [])
                ],
                "productSkuWhExtAttrReq": self._map_sku_wh_ext(sku),
            }
            sku_list.append(temu_sku)
        return sku_list

    def map_attributes(self, alibaba_item) -> List[Dict[str, Any]]:
        """
        转换商品属性
        需要先通过类目属性模板获取合法的属性 ID
        """
        attrs = []
        for attr in (alibaba_item.attributes or []):
            attrs.append({
                "name": attr.get("name", ""),
                "value": attr.get("value", ""),
            })
        return attrs

    def _price_to_cents(self, price) -> int:
        """价格转美分（TEMU 使用最小货币单位）"""
        if not price:
            return 0
        try:
            # 1688 价格是人民币，需要转换
            # 汇率约 1 CNY = 0.14 USD
            rmb = float(str(price))
            usd = rmb * 0.14
            return int(usd * 100)
        except (ValueError, TypeError):
            return 0

    def _map_sku_wh_ext(self, sku: Dict) -> Dict:
        """映射 SKU 仓储扩展属性（重量/体积）"""
        wh_ext = {}
        weight = sku.get("weight_g")
        if weight:
            wh_ext["productSkuWeightReq"] = {
                "value": int(float(weight))
            }
        length = sku.get("length_cm")
        width = sku.get("width_cm")
        height = sku.get("height_cm")
        if length and width and height:
            wh_ext["productSkuVolumeReq"] = {
                "len": int(float(length)),
                "width": int(float(width)),
                "height": int(float(height)),
            }
        return wh_ext


class PublishService:
    """一键上架服务"""

    def __init__(self, temu_client=None, config: MappingConfig = None):
        self.client = temu_client
        self.mapper = AlibabaToTemuMapper(config)
        self.config = config or MappingConfig()

    def _get_client(self):
        if not self.client:
            from super_hand.utils.auth import build_client
            self.client = build_client()
        return self.client

    def publish(self, item_id: str, cookie_str: str = None, target_category_id: int = None) -> PublishResult:
        """
        一键上架：1688 商品 → TEMU

        Args:
            item_id: 1688 商品 ID
            cookie_str: 1688 登录 Cookie（可选，提升抓取成功率）
            target_category_id: 指定 TEMU 类目 ID（可选，不传则自动推荐）

        Returns:
            PublishResult
        """
        result = PublishResult()

        # Step 1: 抓取 1688 商品
        result.step = "scrape_1688"
        try:
            from scrapers.spiders.itemDetail import get_item_detail
            alibaba_item = get_item_detail(
                item_id=str(item_id),
                cookie_str=cookie_str,
            )
            logger.info(f"1688 商品抓取成功: {alibaba_item.title}")
        except Exception as e:
            result.message = f"1688 商品抓取失败: {e}"
            logger.error(result.message)
            return result

        # Step 2: 推荐或确认 TEMU 类目
        result.step = "match_category"
        try:
            client = self._get_client()
            if target_category_id:
                cat_id = target_category_id
            else:
                cat_resp = client.product.category_recommend(
                    goods_name=alibaba_item.title,
                )
                # 从推荐结果中取第一个类目
                cat_id = self._extract_category_id(cat_resp)
                if not cat_id:
                    result.message = "无法自动匹配类目，请手动指定 target_category_id"
                    result.data = {"alibaba_item": alibaba_item.__dict__}
                    return result
            logger.info(f"TEMU 类目 ID: {cat_id}")
        except Exception as e:
            result.message = f"类目匹配失败: {e}"
            logger.error(result.message)
            return result

        # Step 3: 获取类目属性模板
        result.step = "get_template"
        try:
            template_resp = client.product.template_get(cat_id=cat_id)
            logger.info(f"属性模板获取成功")
        except Exception as e:
            result.message = f"属性模板获取失败: {e}"
            logger.error(result.message)
            return result

        # Step 4: 上传图片
        result.step = "upload_images"
        try:
            main_images = self.mapper.map_main_images(alibaba_item)
            uploaded_images = []
            for img_url in main_images[:3]:  # 先上传前3张主图
                try:
                    upload_resp = client.product.gallery_signature_get(upload_file_type=1)
                    uploaded_images.append(img_url)  # TEMU 会处理图片URL
                except Exception as e:
                    result.warnings.append(f"图片上传失败 {img_url}: {e}")
                    uploaded_images.append(img_url)  # 先用原图
            logger.info(f"图片处理完成: {len(uploaded_images)} 张")
        except Exception as e:
            result.message = f"图片处理失败: {e}"
            logger.error(result.message)
            return result

        # Step 5: 构建 TEMU 商品数据并上架
        result.step = "create_product"
        try:
            sku_list = self.mapper.map_sku_list(alibaba_item)

            # 构建 TEMU goods_add 参数
            goods_basic = {
                "carouselImageUrls": uploaded_images,
                "catId": cat_id,
                "goodsName": self.mapper.map_title(alibaba_item),
                "outGoodsSn": alibaba_item.offer_id,  # 用1688 ID作为外部编码
            }

            goods_property = {
                "catId": cat_id,
                "goodsPropList": self.mapper.map_attributes(alibaba_item),
            }

            # 如果有 SKU，构建 SKC 数据
            skc_list = []
            if sku_list:
                # 按 spec 分组
                skc = {
                    "previewImgUrls": uploaded_images[:1],
                    "productSkuReqs": sku_list,
                }
                skc_list.append(skc)

            goods_service_promise = {
                "servicePromiseList": [],
            }

            create_resp = client.product.goods_add(
                goods_basic=goods_basic,
                goods_service_promise=goods_service_promise,
                goods_property=goods_property,
                sku_list=skc_list if skc_list else [],
            )

            result.success = True
            result.message = "商品创建成功"
            result.data = create_resp
            result.goods_id = self._extract_goods_id(create_resp)
            logger.info(f"商品创建成功: goods_id={result.goods_id}")

        except Exception as e:
            result.message = f"商品创建失败: {e}"
            result.data = {"alibaba_item": alibaba_item.__dict__, "cat_id": cat_id}
            logger.error(result.message)
            return result

        return result

    def _extract_category_id(self, resp) -> Optional[int]:
        """从类目推荐响应中提取类目 ID"""
        try:
            if isinstance(resp, dict):
                # 尝试多种响应结构
                if resp.get("result"):
                    result = resp["result"]
                    if isinstance(result, list) and result:
                        return result[0].get("catId")
                    if isinstance(result, dict):
                        return result.get("catId") or result.get("leafCategoryCid")
                if resp.get("categoryDTOList"):
                    cats = resp["categoryDTOList"]
                    if cats:
                        return cats[0].get("catId")
        except Exception:
            pass
        return None

    def _extract_goods_id(self, resp) -> Optional[int]:
        """从创建响应中提取商品 ID"""
        try:
            if isinstance(resp, dict):
                if resp.get("result"):
                    result = resp["result"]
                    if isinstance(result, dict):
                        return result.get("goodsId") or result.get("productId")
                return resp.get("goodsId")
        except Exception:
            pass
        return None
