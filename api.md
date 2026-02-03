# Temu Go SDK 接口文档

> 生成日期：2026-02-03

## 项目概览
这是一个 Temu Open API 的 Go SDK。核心实现位于根目录 `*.go`，通过 `Client.Services` 组织业务域服务（商品、订单、发货、物流、广告、半托管等）。SDK 使用 `resty` 统一发送 `POST` 请求到 `/openapi/router`，在 `client.go` 中自动完成签名、环境/区域路由、重试与错误映射，并提供大量参数校验（`ozzo-validation`）。大多数接口返回 `normal.Response`，业务数据位于 `result` 字段。

## 基础约定

### Base URL（由 `client.go` 的 `baseUrl()` 决定）
`Env` 不是 `prod` 时统一走测试网关；`Region` 默认 `CN`，也可在 `Config.Region` 设置。`Config.Proxies` 可覆盖各区域网关地址。

| 区域 | 生产 | 测试 |
|---|---|---|
| CN | https://openapi.kuajingmaihuo.com/openapi/router | https://openapi.kuajingmaihuo.com/openapi/router |
| US | https://openapi-b-us.temu.com/openapi/router | http://openapi-b-us.temudemo.com/openapi/router |
| EU | https://openapi-b-eu.temu.com/openapi/router | http://openapi-b-eu.temudemo.com/openapi/router |
| GLOBAL | https://openapi-b-global.temu.com/openapi/router | https://openapi-b-global.temudemo.com/openapi/router |
| PARTNER | https://openapi-b-partner.temu.com/openapi/router | https://openapi-b-partner.temudemo.com/openapi/router |

### 区域强制路由
`client.go` 的 `semiTypes` 会对部分 `type` 强制设置区域（如 `PARTNER` / `US` / `GLOBAL`）。SDK 会自动处理，不需要手动切换 `Region`。

### 签名与通用请求字段
SDK 会在 `OnBeforeRequest` 自动补齐以下字段并签名，调用方无需手动填写。

| 字段 | 说明 |
|---|---|
| app_key | App Key |
| access_token | Access Token |
| data_type | 固定 JSON |
| timestamp | Unix 秒 |
| type | 接口方法名（即 `Post("xxx")` 中的 `xxx`） |
| version | 从 `type` 中解析（如 v2/v3），默认 V1 |
| sign | `MD5( appSecret + key/value按字典序拼接 + appSecret )`，大写 |

### 通用响应结构（`normal.Response`）

| 字段 | 说明 |
|---|---|
| success | 成功标识 |
| requestId | 请求 ID |
| errorCode | 错误码 |
| errorMsg | 错误信息 |
| result | 业务数据 |

### 分页
`normal.ParameterWithPager` 提供 `pageNo` 与 `pageSize`。部分接口使用 `page` / `pageNum` / `pageNumber` 字段，SDK 已在各方法内处理（如 `TidyPager()` + `OmitPage()`）。

### 错误码要点（`client.go`）
常见映射：`400` 请求错误，`401` 认证失败，`404` 不存在，`500` 服务端错误，`501` 方法未实现。业务类错误例如：
`7000015` 签名无效，`7000002` 缺少 AppKey，`7000003` 缺少 AccessToken，`7000018` 无效 AccessToken，`7000006` Token/Key 不匹配，`3000003` 接口不存在，`4000004` 频控，`5000003` IP 白名单，`7000022/3000032` 权限不足。

---

## API 文档

为便于查阅，每个服务给出“接口列表 + 请求模型”。响应字段仅描述 `result` 外层结构与实体类型；实体字段可在 `entity/*.go` 查看（见“实体模型索引”）。

### Ad 服务（`client.Services.Ad`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Ad.Query | bg.glo.searchrec.ad.detail.query | AdQueryParams | result.adsDetail: []entity.Ad |
| Ad.Create | bg.glo.searchrec.ad.create | AdCreateRequest | result.createGoodsFailObjList → SDK 映射为 []AdCreateResult |
| Ad.Update | bg.glo.searchrec.ad.batch.modify | AdUpdateRequest | result.modifyGoodsRespList → SDK 映射为 []AdUpdateResult |
| Ad.Roas | bg.glo.searchrec.ad.roas.pred | goodsInfoList | result.queryAdBidResult: []AdRoasResult |
| Ad.Logs | bg.glo.searchrec.ad.log.query | AdLogQueryParams | result: []entity.AdLog |
| Ad.ProductReport | bg.glo.searchrec.ad.reports.goods.query | AdProductReportQueryParams | result.reportInfo.reportsItemList: []entity.AdReport |
| Ad.MallReport | bg.glo.searchrec.ad.reports.goods.query | AdMallReportQueryParams | result.reportsItemList: []entity.AdReport |

**请求模型**

AdQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productId | []int | 是 | 商品 ID 列表 |

AdCreateRequestItem

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productId | int64 | 是 | 商品 ID |
| roas | int | 是 | 目标 ROAS（*10000） |
| budget | int | 是 | 日预算，-1 表示不限 |

AdCreateRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| createAdReqs | []AdCreateRequestItem | 是 | 创建广告列表 |

AdUpdateRequestItem

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productId | int64 | 是 | 商品 ID |
| roas | int | 是 | 目标 ROAS |
| budget | int | 是 | 日预算，-1 表示不限 |
| status | int | 是 | 2 暂停，3 开启 |

AdUpdateRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| modifyAdDTOs | []AdUpdateRequestItem | 是 | 批量修改列表 |

AdLogQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productId | null.Int | 否 | 商品 ID |
| startTime | int64 | 是 | 毫秒时间戳 |
| endTime | int64 | 是 | 毫秒时间戳 |

AdProductReportQueryParams

| 字段 | 类型 | 必填 |
|---|---|---|
| productId | int64 | 是 |
| startTs | int64 | 是 |
| endTs | int64 | 是 |

AdMallReportQueryParams

| 字段 | 类型 | 必填 |
|---|---|---|
| startTs | int64 | 是 |
| endTs | int64 | 是 |

---
### Best Seller Invitation（`client.Services.BestSellerInvitation`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| BestSellerInvitation.Query | temu.best.seller.invitation.query | BestSellerInvitationQueryParams | result.list: []entity.BestSellerInvitation, result.total |

**请求模型**

BestSellerInvitationQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNo | int | 否 | 来自 ParameterWithPager |
| pageSize | int | 否 | 来自 ParameterWithPager |

---

### Goods 主服务（`client.Services.Goods`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.Query | temu.goods.list.get | GoodsQueryParams | result.data: []entity.Goods, result.totalCount |
| Goods.Detail | temu.goods.detail.get | productId | result: entity.GoodsDetail |
| Goods.Create | temu.goods.add | GoodsCreateRequest | result: GoodsCreateResult |
| Goods.ImageUpload | bg.goods.image.upload.global | GoodsImageUploadRequest | result: entity.GoodsImageUploadResult |
| Goods.Update | temu.goods.update | GoodsUpdateRequest | result: any |
| Goods.EditSensitiveAttr | temu.goods.edit.sensitive.attr | GoodsEditSensitiveAttrRequest | result: any |
| Goods.EditProperty | temu.goods.edit.property | GoodsEditPropertyRequest | result: any |
| Goods.Migrate | temu.goods.migrate | GoodsMigrateRequest | result: any |

**请求模型**

GoodsQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| page | int | 否 | 当前页 |
| pageSize | int | 否 | 来自 ParameterWithPager |
| cat1Id~cat10Id | int64 | 否 | 类目层级 ID |
| skcExtCode | string | 否 | SKC 外部编码 |
| supportPersonalization | int | 否 | 是否支持定制 |
| bindSiteIds | []int | 否 | 站点列表 |
| productName | string | 否 | 商品名 |
| productSkcIds | []int64 | 否 | SKC 列表 |
| skuExtCodes | []string | 否 | SKU 外部编码列表 |
| quickSellAgtSignStatus | null.Int | 否 | 0/1 |
| matchJitMode | null.Bool | 否 | 是否命中 JIT |
| skcSiteStatus | null.Int | 否 | 0/1 |
| createdAtStart | string | 否 | 时间范围起 |
| createdAtEnd | string | 否 | 时间范围止 |

GoodsCreateRequest（核心字段）

| 字段 | 类型 | 必填 |
|---|---|---|
| cat1Id~cat3Id | int64 | 是 |
| cat4Id~cat10Id | int64 | 否 |
| productWarehouseRouteReq | *GoodsCreateProductWarehouse | 否 |
| productI18nReqs | []GoodsCreateProductI18n | 否 |
| productName | string | 是 |
| productCarouseVideoReqList | []GoodsCreateProductCarouseVideo | 否 |
| productCustomReq | *GoodsCreateProductCustom | 否 |
| carouselImageUrls | []string | 是 |
| carouselImageI18nReqs | []ProductImageUrl | 否 |
| productOuterPackageImageReqs | []GoodsCreateProductOuterPackageImage | 否 |
| materialImgUrl | string | 否 |
| productPropertyReqs | []GoodsCreateProductProperty | 是 |
| productSpecPropertyReqs | []GoodsCreateProductSpecProperty | 否 |
| productSaleExtAttrReq | *GoodsCreateProductSaleExtAttr | 否 |
| productWhExtAttrReq | GoodsCreateProductWhExtAttr | 是 |
| productSkcReqs | []GoodsCreateProductSkc | 是 |
| sizeTemplateIds | []int | 否 |
| goodsModelReqs | []GoodsCreateModel | 否 |
| showSizeTemplateIds | []int64 | 否 |
| productOuterPackageReq | *GoodsCreateProductOuterPackage | 否 |
| productGuideFileReqs | []GoodsCreateProductGuideFile | 否 |
| goodsLayerDecorationReqs | []GoodsCreateGoodsLayerDecoration | 否 |
| personalizationSwitch | int | 否 |
| productSemiManagedReq | *GoodsCreateProductSemiManaged | 否 |
| productShipmentReq | *GoodsCreateProductShipment | 否 |
| addProductChannelType | int | 是 |
| materialMultiLanguages | []string | 否 |

ProductImageUrl

| 字段 | 类型 | 必填 |
|---|---|---|
| imgUrlList | []string | 是 |
| language | string | 是 |

GoodsCreateProductWarehouse

| 字段 | 类型 | 必填 |
|---|---|---|
| targetRouteList | []struct{siteIdList []int, warehouseId string} | 是 |

GoodsCreateProductI18n

| 字段 | 类型 | 必填 |
|---|---|---|
| language | string | 是 |
| productName | string | 是 |

GoodsCreateProductCarouseVideo

| 字段 | 类型 | 必填 |
|---|---|---|
| vid | string | 是 |
| coverUrl | string | 是 |
| videoUrl | string | 是 |
| width | int | 否 |
| height | int | 否 |

GoodsCreateProductCustom

| 字段 | 类型 | 必填 |
|---|---|---|
| goodsLabelName | string | 是 |
| isRecommendedTag | bool | 否 |

GoodsCreateProductOuterPackageImage

| 字段 | 类型 | 必填 |
|---|---|---|
| imageUrl | string | 否 |

GoodsCreateProductProperty

| 字段 | 类型 | 必填 |
|---|---|---|
| templatePid | int64 | 是 |
| pid | int64 | 是 |
| refPid | int64 | 是 |
| propName | string | 是 |
| vid | int64 | 是 |
| propValue | string | 是 |
| valueUnit | string | 否 |
| numberInputValue | string | 否 |
| valueExtendInfo | string | 否 |

GoodsCreateProductSpecProperty

| 字段 | 类型 |
|---|---|
| templatePid / pid / refPid / propName / vid / propValue | 见结构定义 |
| parentSpecId / parentSpecName / specId / specName | 见结构定义 |
| valueGroupId / valueGroupName / valueUnit / numberInputValue / valueExtendInfo | 见结构定义 |

GoodsCreateProductSaleExtAttr

| 字段 | 类型 |
|---|---|
| productSecondHandReq.isSecondHand | bool |
| productSecondHandReq.secondHandLevel | int |
| inventoryRegion | int |
| productNoChargerReq.noChargerProductIds | []int |

GoodsCreateProductWhExtAttr

| 字段 | 类型 |
|---|---|
| outerGoodsUrl | string |
| productOrigin.region1ShortName | string |
| productOrigin.region2Id | string |

GoodsCreateProductSkuSiteSupplierPrice

| 字段 | 类型 |
|---|---|
| siteId | int64 |
| supplierPrice | int64 |

GoodsCreateProductSkuProductSkuStockQuantity

| 字段 | 类型 |
|---|---|
| warehouseStockQuantityReqs[].targetStockAvailable | int |
| warehouseStockQuantityReqs[].warehouseId | string |

GoodsCreateProductSkuProductSkuMultiPack

| 字段 | 类型 |
|---|---|
| numberOfPieces | int |
| productSkuNetContentReq.netContentUnitCode | int |
| productSkuNetContentReq.netContentNumber | int |
| skuClassification | int |
| pieceUnitCode | int |
| individuallyPacked | int |

GoodsCreateProductSkuSuggestedPrice

| 字段 | 类型 |
|---|---|
| specialSuggestedPrice | string |
| suggestedPriceCurrencyType | string |
| suggestedPrice | int |
GoodsCreateProductSkuWhExtAttrSensitiveLimitProductSkuWeight

| 字段 | 类型 |
|---|---|
| value | int |

GoodsCreateProductSkuWhExtAttrSameReferPrice

| 字段 | 类型 |
|---|---|
| url | string |

GoodsCreateProductSkuWhExtAttrSensitiveLimit

| 字段 | 类型 |
|---|---|
| maxBatteryCapacity | int |
| maxBatteryCapacityHp | int |
| maxLiquidCapacity | int |
| maxLiquidCapacityHp | int |
| maxKnifeLength | int |
| maxKnifeLengthHp | int |
| knifeTipAngle.degrees | int |

GoodsCreateProductSkuWhExtAttrVolume

| 字段 | 类型 |
|---|---|
| len | int |
| width | int |
| height | int |

GoodsCreateProductSkuWhExtAttrSensitiveAttr

| 字段 | 类型 |
|---|---|
| isSensitive | int |
| sensitiveList | []int |

GoodsCreateProductSkuWhExtAttrBarCode

| 字段 | 类型 |
|---|---|
| code | string |
| codeType | int |

GoodsCreateProductSkuWhExtAttr

| 字段 | 类型 |
|---|---|
| productSkuWeightReq | GoodsCreateProductSkuWhExtAttrSensitiveLimitProductSkuWeight |
| productSkuSameReferPriceReq | GoodsCreateProductSkuWhExtAttrSameReferPrice |
| productSkuSensitiveLimitReq | *GoodsCreateProductSkuWhExtAttrSensitiveLimit |
| productSkuVolumeReq | GoodsCreateProductSkuWhExtAttrVolume |
| productSkuSensitiveAttrReq | GoodsCreateProductSkuWhExtAttrSensitiveAttr |
| productSkuBarCodeReqs | []GoodsCreateProductSkuWhExtAttrBarCode |

GoodsCreateProductSku

| 字段 | 类型 |
|---|---|
| thumbUrl | string |
| productSkuThumbUrlI18nReqs | []ProductImageUrl |
| currencyType | string |
| productSkuSpecReqs | []entity.Specification |
| supplierPrice | int64 |
| siteSupplierPrices | []GoodsCreateProductSkuSiteSupplierPrice |
| productSkuStockQuantityReq | *GoodsCreateProductSkuProductSkuStockQuantity |
| productSkuMultiPackReq | *GoodsCreateProductSkuProductSkuMultiPack |
| productSkuSuggestedPriceReq | *GoodsCreateProductSkuSuggestedPrice |
| productSkuWhExtAttrReq | *GoodsCreateProductSkuWhExtAttr |
| extCode | string |

GoodsCreateProductSkc

| 字段 | 类型 |
|---|---|
| previewImgUrls | []string |
| productSkcCarouselImageI18nReqs | []ProductImageUrl |
| colorImageUrl | string |
| mainProductSkuSpecReqs | []entity.Specification |
| isBasePlate | int |
| productSkuReqs | []GoodsCreateProductSku |
| extCode | string |

GoodsCreateModel

| 字段 | 类型 |
|---|---|
| modelProfileUrl | string |
| sizeSpecName | string |
| modelId | int |
| sizeSpecId | int |
| modelWaist | string |
| modelType | int |
| modelName | string |
| modelHeight | string |
| modelFeature | int |
| modelFootWidth | string |
| modelBust | string |
| modelFootLength | string |
| tryOnResult | int |
| modelHip | string |

GoodsCreateProductOuterPackage

| 字段 | 类型 |
|---|---|
| packageShape | int |
| packageType | int |

GoodsCreateProductGuideFile

| 字段 | 类型 |
|---|---|
| fileName | string |
| pdfMaterialId | int |
| languages | []string |

GoodsCreateGoodsLayerDecoration

| 字段 | 类型 |
|---|---|
| floorId | null.Int |
| goodsId | int64 |
| lang | string |
| type | string |
| priority | int |
| key | string |
| contentList[].imgUrl | string |
| contentList[].width | int |
| contentList[].text | string |
| contentList[].height | int |
| contentList[].textModuleDetails.backgroundColor | string |
| contentList[].textModuleDetails.fontFamily | int |
| contentList[].textModuleDetails.fontSize | int |
| contentList[].textModuleDetails.align | string |
| contentList[].textModuleDetails.fontColor | string |

GoodsCreateProductSemiManaged

| 字段 | 类型 |
|---|---|
| bindSiteIds | []int |
| emiLanguageStrategy | int |

GoodsCreateProductShipment

| 字段 | 类型 |
|---|---|
| freightTemplateId | string |
| shipmentLimitSecond | int |

GoodsImageUploadRequest

| 字段 | 类型 |
|---|---|
| image | string |
| imageBizType | null.Int |
| options | *GoodsImageUploadOption |

GoodsImageUploadOption

| 字段 | 类型 |
|---|---|
| boost | bool |
| cateId | int |
| doIntelligenceCrop | bool |
| sizeMode | int |

GoodsUpdateRequest

| 字段 | 类型 |
|---|---|
| productId | int64 |
| supplierId | int64 |
| productWhExtAttrReq.productOrigin.region2Id | int64 |
| productWhExtAttrReq.productOrigin.region1ShortName | string |

GoodsEditSensitiveAttrRequest

| 字段 | 类型 |
|---|---|
| productId | int64 |
| skuReqList[].productSkuId | int64 |
| skuReqList[].productSkuSensitiveLimitReq.maxBatteryCapacityHp | int64 |
| skuReqList[].productSkuSensitiveLimitReq.maxLiquidCapacityHp | int64 |
| skuReqList[].productSkuSensitiveLimitReq.maxKnifeLengthHp | int64 |
| skuReqList[].productSkuSensitiveLimitReq.knifeTipAngle.degrees | int |
| skuReqList[].productSkuSensitiveAttrReq.isSensitive | int |
| skuReqList[].productSkuSensitiveAttrReq.sensitiveList | []int |

GoodsEditPropertyRequest

| 字段 | 类型 |
|---|---|
| productId | int64 |
| productProperties | []GoodsEditPropertyItem |

GoodsEditPropertyItem

| 字段 | 类型 |
|---|---|
| vid | int64 |
| valueUnit | string |
| pid | int64 |
| templatePid | int64 |
| numberInputValue | string |
| propValue | string |
| propName | string |
| refPid | int64 |

GoodsMigrateRequest

| 字段 | 类型 |
|---|---|
| migrationList[].productSemiManagedReq.bindSiteIds | []int |
| migrationList[].productSemiManagedReq.semiManagedSiteMode | int |
| migrationList[].productWarehouseRouteReq.targetRouteList[].siteIdList | []int |
| migrationList[].productWarehouseRouteReq.targetRouteList[].warehouseId | string |
| migrationList[].skcDetails[].skuDetails[].currencyType | string |
| migrationList[].skcDetails[].skuDetails[].specList[].specId | int |
| migrationList[].skcDetails[].skuDetails[].specList[].parentSpecName | string |
| migrationList[].skcDetails[].skuDetails[].specList[].parentSpecId | int |
| migrationList[].skcDetails[].skuDetails[].specList[].specName | string |

---

### Goods.Barcode（`client.Services.Goods.Barcode`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.Barcode.NormalGoods | temu.goods.labelv2.get | NormalGoodsBarcodeQueryParams | result.labelCodePageResult.data: []entity.GoodsLabel, result.labelCodePageResult.totalCount |
| Goods.Barcode.NormalGoodsPrintUrl | temu.goods.labelv2.get | NormalGoodsBarcodeQueryParams | result: string（SDK 返回打印 URL） |
| Goods.Barcode.CustomGoods | temu.goods.custom.label.get | CustomGoodsBarcodeQueryParams | result.personalLabelCodePageResult.data: []entity.CustomGoodsLabel, result.personalLabelCodePageResult.totalCount |
| Goods.Barcode.CustomGoodsPrintUrl | temu.goods.custom.label.get | CustomGoodsBarcodeQueryParams | result: string（SDK 返回打印 URL） |
| Goods.Barcode.BoxMark | bg.logistics.boxmarkinfo.get | BoxMarkBarcodeQueryParams | result: []entity.BoxMarkInfo |
| Goods.Barcode.BoxMarkPrintUrl | bg.logistics.boxmarkinfo.get | BoxMarkBarcodeQueryParams | result: string（SDK 返回打印 URL） |

**请求模型**

NormalGoodsBarcodeQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNo | int | 否 | 来自 ParameterWithPager |
| pageSize | int | 否 | 来自 ParameterWithPager |
| productSkuIdList | []int64 | 否 | 商品 SKU ID 列表 |
| skcExtCode | string | 否 | SKC 货号 |
| productSkcIdList | []int64 | 否 | 商品 SKC ID 列表 |
| skuExtCode | string | 否 | SKU 货号 |
| labelCode | int | 否 | 标签条码 |
| return_data_key | null.Bool | 否 | 是否返回 dataKey（SDK 内部用于打印 URL） |

CustomGoodsBarcodeQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNo | int | 否 | 来自 ParameterWithPager |
| pageSize | int | 否 | 来自 ParameterWithPager |
| productSkuIdList | []int64 | 否 | 商品 SKU ID 列表 |
| skcExtCode | string | 否 | SKC 货号 |
| productSkcIdList | []int64 | 否 | 商品 SKC ID 列表 |
| skuExtCode | string | 否 | SKU 货号 |
| labelCode | int64 | 否 | 标签条码 |
| personalProductSkuIdList | []int64 | 否 | 定制品 SKU ID 列表 |
| createTimeStart | string | 否 | 创建时间开始（字符串，SDK 可转毫秒） |
| createTimeEnd | string | 否 | 创建时间结束（字符串，SDK 可转毫秒） |
| return_data_key | null.Bool | 否 | 是否返回 dataKey（SDK 内部用于打印 URL） |

BoxMarkBarcodeQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| return_data_key | null.Bool | 否 | 是否返回 dataKey（SDK 内部用于打印 URL） |
| deliveryOrderSnList | []string | 是 | 发货单号列表 |

---

### Goods.Brand（`client.Services.Goods.Brand`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.Brand.Query | bg.goods.brand.get | GoodsBrandQueryParams | result.pageItems: []entity.GoodsBrand, result.total |

**请求模型**

GoodsBrandQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| page | int | 否 | 来自 ParameterWithPager（内部由 pageNo/pageSize 推导） |
| pageSize | int | 否 | 来自 ParameterWithPager |
| vid | int64 | 否 | 搜索的属性 ID |
| BrandName | string | 否 | 搜索的品牌名称（注意字段大小写） |

---

### Goods.Category（`client.Services.Goods.Category`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.Category.Query | bg.goods.cats.get | GoodsCategoryQueryParams | result.categoryDTOList: []entity.Category |

**请求模型**

GoodsCategoryQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| siteId | int | 是 | 站点 ID（SDK 固定传 1） |
| parentCatId | null.Int | 否 | 上级类目 ID |
| showHidden | null.Bool | 否 | 是否展示隐藏类目 |

---

### Goods.Category.Attribute（`client.Services.Goods.Category.Attribute`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.Category.Attribute.Query | bg.goods.attrs.get | catId | result: entity.GoodsCategoryAttribute |

**请求模型**

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| catId | int64 | 是 | 类目 ID |

---

### Goods.Certification（`client.Services.Goods.Certification`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.Certification.Query | bg.arbok.open.product.cert.query | GoodsCertificationQueryParams | result.productCertList: []entity.GoodsCertification |
| Goods.Certification.QueryNeedUploadItems | bg.arbok.open.cert.queryNeedUploadItems | GoodsCertificationNeedUploadItemRequest | result.certNeedUploadItems: []entity.GoodsCertificationNeedUploadItem |
| Goods.Certification.UploadFile | bg.arbok.open.upload.uploadFile | GoodsCertificationUploadFileRequest | result: string |
| Goods.Certification.Upload | bg.arbok.open.cert.uploadProductCert | GoodsCertificationUploadRequest | result: any |

**请求模型**

GoodsCertificationQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| certTypeList | []int | 否 | 资质类型 ID 列表 |
| productId | int64 | 是 | 商品 ID |
| language | string | 否 | 语言 |

GoodsCertificationNeedUploadItemRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| certType | int | 是 | 资质类型 |
| productId | int64 | 是 | 商品 ID |

GoodsCertificationUploadFileRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| base64File | string | 是 | 文件 base64 内容 |
| fileName | string | 是 | 文件名 |
| isRealPic | bool | 否 | 是否实拍图 |

GoodsCertificationUploadFile

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| fileName | string | 是 | 文件名 |
| fileUrl | string | 是 | 文件 URL |
| showCustomer | bool | 否 | 是否向消费者展示 |
| expireTime | null.Int | 否 | 失效时间 |
| effectiveTime | null.Int | 否 | 生效时间 |

GoodsCertificationUploadRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productId | int64 | 是 | 商品 ID |
| productCatCertReqList[].certType | int | 是 | 资质类型 |
| productCatCertReqList[].authCode | string | 否 | 资质编号 |
| productCatCertReqList[].productCertFiles | []GoodsCertificationUploadFile | 是 | 商品资质文件列表 |
| productCatCertReqList[].inspectReportFiles | []GoodsCertificationUploadFile | 否 | 检测报告文件列表 |
| productCatCertReqList[].realPictures[].imageUrl | string | 否 | 实物图 URL |

---

### Goods.LifeCycle（`client.Services.Goods.LifeCycle`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.LifeCycle.Query | bg.product.search | GoodsLifeCycleQueryParams | result.dataList: []entity.GoodsLifeCycle, result.total |

**请求模型**

GoodsLifeCycleQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNo | int | 否 | 来自 ParameterWithPager |
| pageSize | int | 否 | 来自 ParameterWithPager |
| pageNum | int | 否 | 页码（接口字段） |
| productSkuIdList | []int64 | 否 | SKU ID 列表 |
| mallId | int64 | 否 | 店铺 ID |

---

### Goods.ParentSpecification（`client.Services.Goods.ParentSpecification`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.ParentSpecification.Query | bg.goods.parentspec.get | 无 | result.parentSpecDTOS: []entity.GoodsParentSpecification |

---

### Goods.Specification（`client.Services.Goods.Specification`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.Specification.Create | bg.goods.spec.create | GoodsSpecificationCreateRequest | result.specId |

**请求模型**

GoodsSpecificationCreateRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| parentSpecId | int | 是 | 父规格 ID |
| specName | string | 是 | 子规格名称 |

---

### Goods.Price（`client.Services.Goods.Price`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.Price.Query | temu.goods.price.list.get | GoodsPriceQueryParams | result.productSkuSupplierPriceList: []entity.ProductSkuSupplierPrice |

**请求模型**

GoodsPriceQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productSkuIds | []int64 | 是 | SKU ID 列表 |

---

### Goods.Price.Review（`client.Services.Goods.Price.Review`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.Price.Review.Query | bg.semi.price.review.page.query.order | GoodsPriceReviewQueryParams | result.reviewSamplePriceList: []entity.GoodsReviewSamplePrice, result.total |
| Goods.Price.Review.Confirm | bg.semi.price.review.confirm.order | orderId | result: any |
| Goods.Price.Review.Reject | bg.semi.price.review.reject.order | GoodsPriceReviewRejectRequest | result: any |

**请求模型**

GoodsPriceReviewQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNo | int | 否 | 来自 ParameterWithPager |
| pageSize | int | 否 | 来自 ParameterWithPager |
| idLt | int64 | 否 | ID 上限 |
| idGt | int64 | 否 | ID 下限 |
| orderStatusList | []int | 否 | 核价单状态列表 |

GoodsPriceReviewRejectRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| orderId | int64 | 是 | 核价单 ID |
| bargainReasonList[].type | int | 否 | 重新报价原因类型 |
| bargainReasonList[].reason | string | 否 | 具体原因 |
| externalLinkList | []string | 否 | 外部链接 |
| priceItemList[].productSkuId | int64 | 否 | SKU ID |
| priceItemList[].price | float64 | 否 | 申报价 |

---

### Goods.Price.FullAdjustment（`client.Services.Goods.Price.FullAdjustment`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.Price.FullAdjustment.Query | bg.full.adjust.price.page.query | GoodsPriceFullAdjustmentQueryParams | result.list: []entity.GoodsReviewSamplePrice, result.total |
| Goods.Price.FullAdjustment.Confirm | bg.full.adjust.price.batch.review | GoodsPriceFullAdjustmentConfirmRequest | result: any |

**请求模型**

GoodsPriceFullAdjustmentQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNo | int | 否 | 来自 ParameterWithPager |
| pageSize | int | 否 | 来自 ParameterWithPager |
| skcId | []int64 | 否 | SKC ID 列表 |
| extCodeType | int | 否 | 货号类型 1-skc 2-sku |
| priceOrderSn | []string | 否 | 调价单号 |
| priceType | int | 否 | 价格类型 |
| filterProductSource | int | 否 | 调价来源 |
| source | int | 否 | 申请来源 |
| productName | string | 否 | 商品名称 |
| supportPersonal | int | 否 | 是否定制 |
| extCodes | []string | 否 | 货号列表 |
| createdAtEnd | int64 | 否 | 创建结束时间(毫秒) |
| createdAtBegin | int64 | 否 | 创建开始时间(毫秒) |
| status | int | 否 | 状态 |

GoodsPriceFullAdjustmentConfirmRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| adjustList[].priceOrderSn | string | 是 | 调价单号 |
| adjustList[].result | int | 是 | 审核结果 |

---

### Goods.Quantity（`client.Services.Goods.Quantity`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.Quantity.Query | bg.btg.goods.stock.quantity.get | GoodsQuantityQueryParams | result.productSkuStockList: []entity.GoodsQuantity, result.total |
| Goods.Quantity.Update | bg.btg.goods.stock.quantity.update | GoodsQuantityUpdateRequest | result: normal.Response |

**请求模型**

GoodsQuantityQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productSkcId | int64 | 是 | 商品 SKC ID |

StockChangeItem

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productSkuId | int64 | 是 | SKU ID |
| stockDiff | null.Int | 否 | 变更值 |
| targetStockAvailable | null.Int | 否 | 目标库存 |
| warehouseId | null.String | 否 | 仓库 ID |
| currentShippingMode | null.Int | 否 | 当前发货模式 |
| currentStockAvailable | null.Int | 否 | 当前库存 |

GoodsQuantityUpdateRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| quantityChangeMode | int | 是 | 变更模式 1-增减 2-覆盖 |
| productSkcId | null.Int | 否 | SKC ID |
| skuStockChangeList | []StockChangeItem | 是 | SKU 库存调整列表 |

> 该服务已标记 `Deprecated`，推荐使用 `client.Services.SemiManaged.VirtualInventory` 替代。

---

### Goods.Sales（`client.Services.Goods.Sales`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.Sales.Query | bg.goods.sales.get | GoodsSalesQueryParams | result.subOrderList: []entity.GoodsSales, result.total |

**请求模型**

GoodsSalesQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNo | int | 是 | 来自 ParameterWithPager |
| pageSize | int | 是 | 来自 ParameterWithPager |
| isLack | null.Int | 否 | 是否缺货 |
| productSkcIdList | []int64 | 否 | SKC 列表 |
| maxRemanentInventoryNum | int | 否 | SKU 最大剩余库存 |
| onSalesDurationOfflineLte | int | 否 | 上架时长 <= |
| minRemanentInventoryNum | int | 否 | SKU 最小剩余库存 |
| selectStatusList | []int | 否 | 选品状态列表 |
| todaySaleVolumMax | int | 否 | 今日销量最大 |
| maxAvailableSaleDays | int | 否 | 最大可售天数 |
| onSalesDurationOfflineGte | int | 否 | 上架时长 >= |
| skuExtCodeList | []string | 否 | SKU 货号列表 |
| productName | string | 否 | 商品名称 |
| thirtyDaysSaleVolumMax | int | 否 | 30 天销量最大 |
| thirtyDaysSaleVolumMin | int | 否 | 30 天销量最小 |
| categoryList | []int | 否 | 类目列表 |
| isTrustManagementMall | null.Bool | 否 | 是否托管店铺 |
| sevenDaysSaleVolumMax | int | 否 | 7 天销量最大 |
| settlementType | null.Int | 否 | 结算类型 |
| stockStatusList | []int | 否 | 售罄状态列表 |
| skcExtCodeList | []int | 否 | SKC 货号列表 |
| todaySaleVolumMin | int | 否 | 今日销量最小 |
| sevenDaysSaleVolumMin | int | 否 | 7 天销量最小 |
| orderByDesc | null.Int | 否 | 排序方向 |
| isAdviceStock | null.Bool | 否 | 是否建议备货 |
| pictureAuditStatusList | []int | 否 | 图片审核状态 |
| isCustomGoods | null.Bool | 否 | 是否定制品 |
| orderByParam | string | 否 | 排序字段 |
| minAvailableSaleDays | string | 否 | 最小可售天数 |

---

### Goods.SizeChartClass（`client.Services.Goods.SizeChartClass`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.SizeChartClass.Query | bg.goods.sizecharts.class.get | GoodsSizeChartClassQueryParams | result.sizeSpecClassCat: []entity.GoodsSizeChartClass |

**请求模型**

GoodsSizeChartClassQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| catId | int64 | 是 | 叶子类目 ID |

---

### Goods.SizeChart（`client.Services.Goods.SizeChart`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.SizeChart.Query | bg.goods.sizecharts.get | GoodsSizeChartQueryParams | result.labelCodePageResult.sizeSpecDataVOList: []entity.GoodsSizeChart, result.labelCodePageResult.totalCount |

**请求模型**

GoodsSizeChartQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNo | int | 是 | 来自 ParameterWithPager（从 0 开始） |
| pageSize | int | 是 | 来自 ParameterWithPager |
| catId | int64 | 否 | 类目 ID |

---

### Goods.SizeChartSetting（`client.Services.Goods.SizeChartSetting`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.SizeChartSetting.View | bg.goods.sizecharts.settings.get | catId | result: entity.GoodsSizeChartSetting |

**请求模型**

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| catId | int64 | 是 | 类目 ID |

---

### Goods.SizeChartTemplate（`client.Services.Goods.SizeChartTemplate`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.SizeChartTemplate.Create | bg.goods.sizecharts.template.create | tempBusinessId | result.tempBusinessId |

**请求模型**

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| tempBusinessId | int64 | 是 | 业务模板 ID |

---

### Goods.TopSelling（`client.Services.Goods.TopSelling`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.TopSelling.SoldOut | temu.goods.topselling.soldout.get | 无 | result.sellOutProducts: []entity.GoodsTopSellingSoldOut |

---

### Goods.Warehouse（`client.Services.Goods.Warehouse`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Goods.Warehouse.Query | bg.btg.goods.stock.warehouse.list.get | GoodsWarehouseQueryParams | result.warehouseDTOList: []entity.SiteWarehouses |

**请求模型**

GoodsWarehouseQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| siteIdList | []int | 是 | 站点列表 |
| openApiUser.supplierId | int | 是 | 供应商 ID |

---

### JIT（`client.Services.Jit`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Jit.Activate | temu.jitmode.activate | productId, productSkcId | result: any |

---

### JIT.PresaleRule（`client.Services.Jit.PresaleRule`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Jit.PresaleRule.Query | bg.virtualinventoryjit.rule.get | 无 | result: entity.JitPresaleRule |
| Jit.PresaleRule.Sign | bg.virtualinventoryjit.rule.sign | JitPresaleRuleSignRequest | result: any |

**请求模型**

JitPresaleRuleSignRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productId | int64 | 是 | 商品 ID |
| agtVersion | int | 是 | 协议版本 |
| productAgtType | int | 是 | 协议类型 |
| url | string | 是 | 协议链接 |

---

### JIT.VirtualInventory（`client.Services.Jit.VirtualInventory`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Jit.VirtualInventory.Query | bg.virtualinventoryjit.get | productSkcId | result.productSkuStockList: []entity.JitProductVirtualInventory |
| Jit.VirtualInventory.Edit | bg.virtualinventoryjit.edit | VirtualInventoryJitEditRequest | result: any |

**请求模型**

SkuVirtualStockChangeRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productSkuId | int64 | 是 | SKU ID |
| virtualStockDiff | int | 是 | 虚拟库存变更值 |

VirtualInventoryJitEditRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productSkcId | int64 | 是 | SKC ID |
| skuVirtualStockChangeList | []SkuVirtualStockChangeRequest | 是 | 变更列表 |

---

### Logistics（`client.Services.Logistics`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Logistics.Companies | bg.logistics.company.get | 无 | result.shipList: []entity.LogisticsShippingCompany |

---

### Mall（`client.Services.Mall`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Mall.Type | bg.mall.info.get | 无 | result: entity.MallType |
| Mall.Permission | bg.open.accesstoken.info.get.global | 无 | result: entity.MallPermission |
| Mall.AccessToken | bg.open.accesstoken.create | accessToken, code | result: entity.AccessToken |

**请求模型**

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| accessToken | string | 是 | 当前 AccessToken |
| code | string | 是 | 授权码 |

---

### Mall.DeliveryAddress（`client.Services.Mall.DeliveryAddress`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Mall.DeliveryAddress.Query | bg.mall.address.get | 无 | result: []entity.DeliveryAddress |
| Mall.DeliveryAddress.Create | bg.mall.address.add | CreateDeliveryAddressRequest | result.addressId |

**请求模型**

CreateDeliveryAddressRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| warehouseType | int64 | 是 | 仓库类型 |
| warehouseAreaType | string | 是 | 仓库面积类型 |
| provinceCode | int64 | 是 | 省编码 |
| provinceName | string | 是 | 省名 |
| cityCode | int64 | 是 | 市编码 |
| cityName | string | 是 | 市名 |
| districtCode | int64 | 是 | 区编码 |
| districtName | string | 是 | 区名 |
| townCode | int64 | 否 | 镇编码 |
| townName | string | 否 | 镇名 |
| contactPersonName | string | 是 | 联系人 |
| contactPersonPhoneAreaNo | string | 否 | 电话区号 |
| contactPersonPhone | string | 是 | 联系电话 |
| addressLabel | string | 是 | 地址标签 |
| addressDetail | string | 是 | 详细地址 |

---

### Picture（`client.Services.Picture`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| Picture.Compression | temu.picturecompression.get | PictureCompressionRequest | result.results: []entity.PictureCompressionResult |

**请求模型**

PictureCompressionRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| urls | []string | 是 | 图片 URL 列表 |

---

### PurchaseOrder（`client.Services.PurchaseOrder`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| PurchaseOrder.Query | bg.purchaseorderv2.get | PurchaseOrderQueryParams | result.subOrderForSupplierList: []entity.PurchaseOrder, result.PurchaseOrderStatistic |
| PurchaseOrder.Apply | bg.purchaseorder.apply | PurchaseOrderApplyRequest | result: any |
| PurchaseOrder.Edit | bg.purchaseorder.edit | PurchaseOrderEditRequest | result: any |
| PurchaseOrder.Cancel | bg.purchaseorder.cancel | subPurchaseOrderSnList | result.isSuccess / result.successInfoList / result.errorInfoList |

**请求模型**

PurchaseOrderQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNo | int | 否 | 来自 ParameterWithPager |
| pageSize | int | 否 | 来自 ParameterWithPager |
| settlementType | null.Int | 否 | 结算类型 |
| urgencyType | null.Int | 否 | 是否紧急 |
| statusList | []int | 否 | 订单状态列表 |
| subPurchaseOrderSnList | []string | 否 | 子采购单号 |
| productSnList | []string | 否 | 货号列表 |
| productSkcIdList | []int64 | 否 | SKC 列表 |
| purchaseTimeFrom | string | 否 | 下单时间开始 |
| purchaseTimeTo | string | 否 | 下单时间结束 |
| deliverOrderSnList | []string | 否 | 发货单号列表 |
| isDelayDeliver | null.Bool | 否 | 是否延迟发货 |
| isDelayArrival | null.Bool | 否 | 是否延迟到货 |
| expectLatestDeliverTimeFrom | string | 否 | 最晚发货时间开始 |
| expectLatestDeliverTimeTo | string | 否 | 最晚发货时间结束 |
| expectLatestArrivalTimeFrom | string | 否 | 最晚到货时间开始 |
| expectLatestArrivalTimeTo | string | 否 | 最晚到货时间结束 |
| purchaseStockType | null.Int | 否 | 是否 JIT 备货 |
| isFirst | null.Bool | 否 | 是否首单 |
| isCustomGoods | null.Bool | 否 | 是否定制品 |
| originalPurchaseOrderSnList | []string | 否 | 母采购单号 |
| deliverOrArrivalDelayStatusList | []int | 否 | 发货/到货延迟状态 |
| todayCanDeliver | null.Bool | 否 | 今日可发货 |
| skuLackSnapshot | null.Int | 否 | 创建时缺货 SKU |
| qcReject | null.Int | 否 | 创建时质检不合格 |
| qcOption | null.Int | 否 | 是否存在质检不合格 SKU |
| sourceList | []int | 否 | 下单来源 |
| isSystemAutoPurchaseSource | null.Bool | 否 | 是否系统自动下单 |
| lackOrSoldOutTagList | []int | 否 | 标签（缺货/售罄） |
| isTodayPlatformPurchase | null.Bool | 否 | 是否平台今日下单 |
| joinDeliveryPlatform | null.Bool | 否 | 是否加入发货台 |
| orderType | null.Int | 否 | 订单类型 |

PurchaseOrderApplyDetail

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productSkuId | int64 | 是 | SKU ID |
| productSkuPurchaseQuantity | int | 是 | 备货数量 |

PurchaseOrderApplyRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productSkcId | int64 | 是 | SKC ID |
| expectLatestDeliverTime | string | 否 | 最晚发货时间 |
| expectLatestArrivalTime | string | 否 | 最晚到达时间 |
| purchaseDetailList | []PurchaseOrderApplyDetail | 是 | 明细列表 |

PurchaseOrderEditItem

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productSkuId | int64 | 是 | SKU ID |
| productSkuPurchaseQuantity | int | 是 | 下单数量 |

PurchaseOrderEditRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| subPurchaseOrderSn | string | 是 | 子采购单号 |
| purchaseDetailList | []PurchaseOrderEditItem | 是 | 明细列表 |

PurchaseOrderCancelRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| subPurchaseOrderSnList | []string | 是 | 子采购单号列表 |

---

### SemiManaged.Logistics（`client.Services.SemiManaged.Logistics`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| SemiManaged.Logistics.Companies | bg.logistics.companies.get | regionId | result.items: []entity.SemiLogisticsCompany |
| SemiManaged.Logistics.Templates | temu.logistics.template.get | siteIds | result.freightTemplates: []entity.FreightTemplate |

**请求模型**

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| regionId | int | 是 | 区域 ID |
| siteIds | []int | 是 | 站点列表 |

---

### SemiManaged.OnlineOrder.Logistics.ServiceProvider（`client.Services.SemiManaged.OnlineOrder.Logistics.ServiceProvider`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| SemiManaged.OnlineOrder.Logistics.ServiceProvider.Query | bg.logistics.shippingservices.get | SemiOnlineOrderLogisticsServiceProviderQueryParams | result.onlineChannelDtoList: []entity.SemiOnlineOrderLogisticsChannel |

**请求模型**

SemiOnlineOrderLogisticsServiceProviderQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| warehouseId | string | 是 | 仓库 ID |
| orderSnList | []string | 是 | 子订单号列表 |
| weight | float64 | 是 | 重量 |
| weightUnit | string | 是 | 重量单位（lb/kg） |
| length | null.Float | 否 | 包裹长 |
| width | float64 | 是 | 包裹宽 |
| height | float64 | 是 | 包裹高 |
| dimensionUnit | string | 是 | 尺寸单位（in/cm） |
| signatureOnDelivery | null.Bool | 否 | 是否需要签收服务 |

---

### SemiManaged.OnlineOrder.Logistics.Shipment（`client.Services.SemiManaged.OnlineOrder.Logistics.Shipment`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| SemiManaged.OnlineOrder.Logistics.Shipment.Create | bg.logistics.shipment.create | SemiOnlineOrderLogisticsShipmentCreateRequest | result.packageSnList, result.shipLaterLimitTime |
| SemiManaged.OnlineOrder.Logistics.Shipment.Query | bg.logistics.shipment.result.get | packageSnList | result.packageInfoResultList: []entity.SemiOnlineOrderLogisticsShipmentPackageResult |
| SemiManaged.OnlineOrder.Logistics.Shipment.Update | bg.logistics.shipment.update | SemiOnlineOrderLogisticsShipmentUpdateRequest | result: bool |
| SemiManaged.OnlineOrder.Logistics.Shipment.UpdateShippingType | bg.logistics.shipment.shippingtype.update | SemiOnlineOrderLogisticsShipmentUpdateShippingTypeRequest | result: bool |
| SemiManaged.OnlineOrder.Logistics.Shipment.Document | bg.logistics.shipment.document.get | SemiOnlineOrderLogisticsShipmentDocumentRequest | result.shippingLabelUrlList: []entity.SemiOnlineOrderLogisticsShipmentDocument |

**请求模型**

SemiOnlineOrderLogisticsShipmentPackageItem

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| parentOrderSn | string | 是 | 父订单号 |
| orderSn | string | 是 | 子订单号 |
| goodsId | int64 | 是 | 商品 ID |
| skuId | int64 | 是 | SKU ID |
| quantity | int | 是 | 数量 |

SemiOnlineOrderLogisticsShipmentAdditionalPackage

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| extendWeightUnit | string | 否 | 扩展重量单位 |
| extendWeight | string | 否 | 扩展重量 |
| weightUnit | string | 是 | 重量单位 |
| dimensionUnit | string | 是 | 尺寸单位 |
| weight | string | 是 | 重量 |
| length | string | 是 | 长 |
| height | string | 是 | 高 |
| width | string | 是 | 宽 |
| warehouseId | string | 是 | 仓库 ID |
| shipCompanyId | string | 是 | 物流公司 ID |
| channelId | int64 | 是 | 渠道 ID |
| signServiceId | null.Int | 否 | 签收服务 ID |

SemiOnlineOrderLogisticsShipmentCreateSendItem

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| shipCompanyId | int64 | 是 | 物流公司 ID |
| trackingNumber | null.String | 否 | 运单号 |
| orderSendInfoList | []SemiOnlineOrderLogisticsShipmentPackageItem | 是 | 发货商品信息 |
| warehouseId | string | 是 | 仓库 ID |
| weight | string | 是 | 重量 |
| weightUnit | string | 是 | 重量单位 |
| length | string | 是 | 长 |
| width | string | 是 | 宽 |
| height | string | 是 | 高 |
| dimensionUnit | string | 是 | 尺寸单位 |
| channelId | int64 | 是 | 渠道 ID |
| pickupStartTime | null.Int | 否 | 预约取件开始时间 |
| pickupEndTime | null.Int | 否 | 预约取件结束时间 |
| signServiceId | null.Int | 否 | 签收服务 ID |
| splitSubPackage | bool | 是 | 是否单件 SKU 多包裹 |
| sendSubRequestList | []SemiOnlineOrderLogisticsShipmentAdditionalPackage | 否 | 额外包裹信息 |

SemiOnlineOrderLogisticsShipmentCreateRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| sendType | int | 是 | 发货类型 |
| shipLater | bool | 是 | 是否延迟发货 |
| shipLaterLimitTime | null.Int | 否 | 延迟发货上限 |
| sendRequestList | []SemiOnlineOrderLogisticsShipmentCreateSendItem | 是 | 包裹信息 |

SemiOnlineOrderLogisticsShipmentUpdatePackage

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| packageSn | string | 是 | 包裹号 |
| pickupStartTime | int64 | 是 | 预约开始时间 |
| pickupEndTime | int64 | 是 | 预约结束时间 |
| signServiceId | int64 | 是 | 签收服务 ID |
| channelId | int64 | 是 | 渠道 ID |
| shipCompanyId | int64 | 是 | 物流公司 ID |
| orderSendInfoList | []SemiOnlineOrderLogisticsShipmentPackageItem | 是 | 发货商品信息 |
| splitSubPackage | bool | 是 | 是否单件 SKU 多包裹 |
| sendSubRequestList | []SemiOnlineOrderLogisticsShipmentAdditionalPackage | 是 | 额外包裹信息 |
| confirmAcceptance | []string | 否 | 确认场景 |
| warehouseId | int64 | 是 | 仓库 ID |
| weight | string | 是 | 重量 |
| weightUnit | string | 是 | 重量单位 |
| height | string | 是 | 高 |
| length | string | 是 | 长 |
| width | string | 是 | 宽 |
| dimensionUnit | string | 是 | 尺寸单位 |

SemiOnlineOrderLogisticsShipmentUpdateRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| retrySendPackageRequestList | []SemiOnlineOrderLogisticsShipmentUpdatePackage | 是 | 包裹列表 |

EditPackageRequestItem

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| packageSn | string | 是 | 包裹号 |
| trackingNumber | string | 是 | 运单号 |
| shipCompanyId | int64 | 是 | 物流公司 ID |

SemiOnlineOrderLogisticsShipmentUpdateShippingTypeRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| editPackageRequestList | []EditPackageRequestItem | 是 | 修改列表 |

SemiOnlineOrderLogisticsShipmentDocumentRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| documentType | string | 是 | 文件类型 |
| packageSnList | []string | 是 | 包裹号列表 |
| download | bool | 否 | SDK 扩展字段：是否下载 |
| retryDownload | bool | 否 | SDK 扩展字段：是否重试下载 |

---

### SemiManaged.OnlineOrder.Logistics.Warehouse（`client.Services.SemiManaged.OnlineOrder.Logistics.Warehouse`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| SemiManaged.OnlineOrder.Logistics.Warehouse.Query | bg.logistics.warehouse.list.get | 无 | result.warehouseList: []entity.SemiOnlineOrderLogisticsWarehouse |

---

### SemiManaged.OnlineOrder.Package.Unshipped（`client.Services.SemiManaged.OnlineOrder.Package.Unshipped`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| SemiManaged.OnlineOrder.Package.Unshipped.Query | bg.order.unshipped.package.get | SemiOnlineOrderPlatformLogisticsUnshippedPackageQueryParams | result.unshippedPackage: []entity.SemiOnlineOrderPlatformLogisticsUnshippedPackage, result.totalItemNum |

**请求模型**

SemiOnlineOrderPlatformLogisticsUnshippedPackageQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNo | int | 否 | 来自 ParameterWithPager |
| pageSize | int | 否 | 来自 ParameterWithPager |
| pageNumber | int | 否 | 页码（接口字段） |
| parentOrderSnList | []string | 否 | 父订单号列表 |
| orderSnList | []string | 否 | 子订单号列表 |

---

### SemiManaged.OnlineOrder.Package.Shipped（`client.Services.SemiManaged.OnlineOrder.Package.Shipped`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| SemiManaged.OnlineOrder.Package.Shipped.Confirm | bg.logistics.shipped.package.confirm | SemiOnlineOrderPlatformLogisticsShippedPackageRequest | result.warningMessage: []entity.SemiOnlineOrderShippedPackageConfirmResult |

**请求模型**

SemiOnlineOrderPlatformLogisticsShippedPackageRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| packageSendInfoList[].packageSn | string | 是 | 包裹号 |
| packageSendInfoList[].trackingNumber | string | 是 | 运单号 |
| packageSendInfoList[].packageDetail[].parentOrderSn | string | 是 | 父订单号 |
| packageSendInfoList[].packageDetail[].orderSn | string | 是 | 子订单号 |
| packageSendInfoList[].packageDetail[].quantity | int | 是 | 数量 |

---

### SemiManaged.Order（`client.Services.SemiManaged.Order`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| SemiManaged.Order.Query | bg.order.list.v2.get | SemiOrderQueryParams | result.pageItems: []entity.ParentOrder, result.totalItemNum |
| SemiManaged.Order.ShippingInformation | bg.order.shippinginfo.v2.get | parentOrderSn | result: entity.SemiOrderShippingInformation |
| SemiManaged.Order.CustomizationInformation | bg.order.customization.get | orderSnList | result: []entity.SemiOrderCustomizationInformation |
| SemiManaged.Order.NormalizedCustomizationInformation | bg.order.customization.get | orderSnList | result: []gci.GoodsCustomizedInformation（SDK 解析后） |

**请求模型**

SemiOrderQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNo | int | 否 | 来自 ParameterWithPager |
| pageSize | int | 否 | 来自 ParameterWithPager |
| pageNumber | int | 否 | 页码（接口字段） |
| parentOrderStatus | null.Int | 否 | 父单状态 |
| createBefore | string | 否 | 创建时间结束 |
| createAfter | string | 否 | 创建时间开始 |
| parentOrderSnList | []string | 否 | 父单号列表 |
| expectShipLatestTimeStart | string | 否 | 期望最晚发货时间开始 |
| expectShipLatestTimeEnd | string | 否 | 期望最晚发货时间结束 |
| updateAtStart | string | 否 | 更新时间开始 |
| updateAtEnd | string | 否 | 更新时间结束 |
| regionId | int | 是 | 区域 ID |
| fulfillmentTypeList | []string | 否 | 履约类型列表 |
| parentOrderLabel | []string | 否 | 父单标签 |
| sortby | null.String | 否 | 排序字段 |

---

### SemiManaged.OrderLogisticsShipment（`client.Services.SemiManaged.OrderLogisticsShipment`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| SemiManaged.OrderLogisticsShipment.Query | bg.logistics.shipment.v2.get | SemiOrderLogisticsShipmentQueryParams | result.shipmentInfoDTO: []entity.ShipmentInfo |
| SemiManaged.OrderLogisticsShipment.Confirm | bg.logistics.shipment.v2.confirm | SemiOrderLogisticsShipmentConfirmRequest | result: any |

**请求模型**

SemiOrderLogisticsShipmentQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| parentOrderSn | string | 是 | 父订单号 |
| orderSn | string | 是 | 子订单号 |

SemiOrderLogisticsShipmentConfirmInformationOrder

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| parentOrderSn | string | 是 | 父订单号 |
| orderSn | string | 是 | 子订单号 |
| goodsId | int64 | 是 | 商品 ID |
| skuId | int64 | 是 | SKU ID |
| quantity | int | 是 | 数量 |

SemiOrderLogisticsShipmentConfirmInformation

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| carrierId | int64 | 是 | 物流公司 ID |
| trackingNumber | string | 是 | 运单号 |
| orderSendInfoList | []SemiOrderLogisticsShipmentConfirmInformationOrder | 是 | 发货商品信息 |

SemiOrderLogisticsShipmentConfirmRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| sendType | int | 是 | 发货类型 |
| sendRequestList | []SemiOrderLogisticsShipmentConfirmInformation | 是 | 包裹信息 |

---

### SemiManaged.OrderLogisticsScanForm（`client.Services.SemiManaged.OrderLogisticsScanForm`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| SemiManaged.OrderLogisticsScanForm.Create | temu.logistics.scanform.create | SemiOrderLogisticsScanFormCreateRequest | result.scanFormInfoList: []entity.SemiOrderLogisticsScanFormResult |
| SemiManaged.OrderLogisticsScanForm.Document | temu.logistics.scanform.document.get | scanFormSn | result.url: entity.SignatureUrl（SDK 解码为 entity.File） |

**请求模型**

SemiOrderLogisticsScanFormCreateRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| packageSnList | []string | 是 | 包裹号列表 |
| shipCompanyId | int64 | 是 | 物流公司 ID |
| warehouseId | string | 是 | 仓库 ID |

---

### SemiManaged.VirtualInventory（`client.Services.SemiManaged.VirtualInventory`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| SemiManaged.VirtualInventory.Query | bg.btg.goods.stock.quantity.get | SemiVirtualInventoryQueryParams | result.productSkuStockList: []entity.SemiVirtualInventory |
| SemiManaged.VirtualInventory.Update | bg.btg.goods.stock.quantity.update | SemiVirtualInventoryUpdateRequest | result: normal.Response |

**请求模型**

SemiVirtualInventoryQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productSkcId | int64 | 是 | 商品 SKC ID |

SemiVirtualInventoryChangeItem

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productSkuId | int64 | 是 | SKU ID |
| stockDiff | null.Int | 否 | 变更值 |
| targetStockAvailable | null.Int | 否 | 目标库存 |
| warehouseId | null.String | 否 | 仓库 ID |
| currentShippingMode | null.Int | 否 | 当前发货模式 |
| currentStockAvailable | null.Int | 否 | 当前库存 |

SemiVirtualInventoryUpdateRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| quantityChangeMode | int | 是 | 变更模式 1-增减 2-覆盖 |
| productSkcId | null.Int | 否 | SKC ID |
| skuStockChangeList | []SemiVirtualInventoryChangeItem | 是 | SKU 库存调整列表 |

---

### ShipOrder（`client.Services.ShipOrder`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| ShipOrder.Query | bg.shiporderv2.get | ShipOrderQueryParams | result.list: []entity.ShipOrder, result.total |
| ShipOrder.Create | bg.shiporderv3.create | ShipOrderCreateRequest | result.deliveryOrders / result.isUrgencyType / result.cancelUrgencyType |
| ShipOrder.Cancel | bg.shiporder.cancel | deliveryOrderSn | result: []string |
| ShipOrder.ThirdPartyLogisticsCompanies | bg.shiporder.logistics.get | 无 | result: []entity.LogisticsExpressCompany |

**请求模型**

ShipOrderQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNo | int | 否 | 来自 ParameterWithPager |
| pageSize | int | 否 | 来自 ParameterWithPager |
| deliveryOrderSnList | []string | 否 | 发货单号列表 |
| subPurchaseOrderSnList | []string | 否 | 子采购单号列表 |
| expressDeliverySnList | []string | 否 | 快递单号列表 |
| skcExtCodeList | []string | 否 | 货号列表 |
| productSkcIdList | []int64 | 否 | SKC 列表 |
| subWarehouseIdList | []int64 | 否 | 子仓列表 |
| deliverTimeFrom | string | 否 | 发货时间开始 |
| deliverTimeTo | string | 否 | 发货时间结束 |
| status | null.Int | 否 | 发货单状态 |
| urgencyType | null.Int | 否 | 是否紧急 |
| isCustomProduct | null.Bool | 否 | 是否定制品 |
| isVmi | null.Int | 否 | 是否 VMI |
| isJit | null.Bool | 否 | 是否 JIT |
| latestFeedbackStatusList | []int | 否 | 最新反馈状态列表 |
| sortType | null.Int | 否 | 排序类型 |
| inventoryRegion | []int | 否 | 发货区域 |
| isPrintBoxMark | null.Int | 否 | 是否已打印箱唛 |
| targetReceiveAddress | string | 否 | 收货地址（精确匹配） |
| targetDeliveryAddress | string | 否 | 发货地址（精确匹配） |
| orderType | null.Int | 否 | 订单类型 |

ShipOrderCreateRequestOrderDetailInfo

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productSkuId | int64 | 是 | SKU ID |
| deliverSkuNum | int | 是 | 发货数量 |

ShipOrderCreateRequestPackageInfo

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productSkuId | int64 | 是 | SKU ID |
| skuNum | int | 是 | 发货数量 |

ShipOrderCreateRequestOrderPackage

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| packageDetailSaveInfos | []ShipOrderCreateRequestPackageInfo | 是 | 包裹明细 |

ShipOrderCreateRequestOrderInfo

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| subPurchaseOrderSn | string | 是 | 子采购单号 |
| deliverOrderDetailInfos | []ShipOrderCreateRequestOrderDetailInfo | 否 | 发货明细 |
| packageInfos | []ShipOrderCreateRequestOrderPackage | 否 | 包裹信息 |
| deliveryAddressId | int64 | 是 | 发货地址 ID |

ShipOrderCreateRequestDeliveryOrder

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| deliveryOrderCreateInfos | []ShipOrderCreateRequestOrderInfo | 是 | 发货单创建列表 |
| receiveAddressInfo | *entity.ReceiveAddress | 否 | 收货地址 |
| subWarehouseId | null.Int | 否 | 子仓 ID |

ShipOrderCreateRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| deliveryOrderCreateGroupList | []ShipOrderCreateRequestDeliveryOrder | 是 | 发货单创建组 |

ShipOrderCancelRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| deliveryOrderSn | string | 是 | 发货单号 |

---

### ShipOrder.Logistics（`client.Services.ShipOrder.Logistics`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| ShipOrder.Logistics.Match | bg.shiporderv3.logisticsmatch.get | LogisticsMatchRequest | result.list: []entity.LogisticsMatch |
| ShipOrder.Logistics.Verify | bg.shiporder.logisticsorder.match | LogisticsVerifyRequest | result.checkResultMsg |
| ShipOrder.Logistics.Change | bg.shiporder.logistics.change | LogisticsChangeRequest | result.createExpressErrorRequestList |

**请求模型**

LogisticsMatchRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| deliveryAddressId | int64 | 否 | 发货地址 ID |
| predictTotalPackageWeight | int | 是 | 预估总包裹重量(g) |
| urgencyType | null.Int | 否 | 是否紧急 |
| subWarehouseId | int64 | 是 | 子仓 ID |
| totalPackageNum | int | 是 | 包裹件数 |
| receiveAddressInfo | *entity.ReceiveAddress | 是 | 收货地址 |
| deliveryOrderSns | []string | 是 | 发货单号列表 |

LogisticsVerifyRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| shippingId | int64 | 是 | 物流公司 ID |
| expressNo | string | 是 | 运单号 |

LogisticsChangeRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| expressBatchSn | string | 是 | 发货批次 |
| selfDeliveryInfo | *ShipOrderPackingSendSelfDeliveryInformation | 否 | 自行配送信息 |
| thirdPartyDeliveryInfo | *ShipOrderPackingSendPlatformRecommendationDeliveryInformation | 否 | 平台推荐物流信息 |
| thirdPartyExpressDeliveryInfoVO | *ShipOrderPackingSendThirdPartyDeliveryInformation | 否 | 第三方物流信息 |

---

### ShipOrder.Package（`client.Services.ShipOrder.Package`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| ShipOrder.Package.One | bg.shiporder.package.get | ShipOrderPackageQueryParams | result.packageInfo: []entity.ShipOrderPackage |
| ShipOrder.Package.Update | bg.shiporder.package.edit | ShipOrderPackageUpdateRequest | result: any |

**请求模型**

ShipOrderPackageQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| deliveryOrderSn | string | 是 | 发货单号 |

ShipOrderPackageUpdateRequestDeliverOrderDetail

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productSkuId | int64 | 是 | SKU ID |
| deliverSkuNum | int | 是 | 发货数量 |

ShipOrderPackageUpdateRequestPackageDetail

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| productSkuId | int64 | 是 | SKU ID |
| skuNum | int | 是 | 发货数量 |

ShipOrderPackageUpdateRequestPackage

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| packageDetailSaveInfos | []ShipOrderPackageUpdateRequestPackageDetail | 是 | 包裹明细 |

ShipOrderPackageUpdateRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| deliveryOrderSn | string | 是 | 发货单号 |
| deliverOrderDetailInfos | []ShipOrderPackageUpdateRequestDeliverOrderDetail | 是 | 发货单明细 |
| packageInfos | []ShipOrderPackageUpdateRequestPackage | 是 | 包裹信息 |

---

### ShipOrder.Packing（`client.Services.ShipOrder.Packing`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| ShipOrder.Packing.Send | bg.shiporder.packing.send | ShipOrderPackingSendRequest | result.expressBatchSn |
| ShipOrder.Packing.Match | bg.shiporder.packing.match | ShipOrderPackingMatchRequest | result: entity.ShipOrderPackingMatchResult |

**请求模型**

ShipOrderPackingSendSelfDeliveryInformation

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| driverUid | int | 否 | 司机 UID |
| driverName | string | 否 | 司机姓名 |
| plateNumber | string | 否 | 车牌号 |
| deliveryContactNumber | string | 否 | 电话 |
| deliveryContactAreaNo | string | 否 | 电话区号 |
| expressPackageNum | int | 否 | 包裹数 |

ShipOrderPackingSendPlatformRecommendationDeliveryInformation

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| expressCompanyId | int64 | 否 | 快递公司 ID |
| tmsChannelId | int64 | 否 | TMS 渠道 ID |
| expressCompanyName | string | 否 | 快递公司名称 |
| standbyExpress | bool | 否 | 是否备用快递 |
| expressDeliverySn | string | 否 | 快递单号 |
| predictTotalPackageWeight | int64 | 否 | 预估总重量 |
| expectPickUpGoodsTime | int64 | 否 | 预约取件时间 |
| expressPackageNum | int | 否 | 包裹数 |
| minChargeAmount | float64 | 否 | 最小运费 |
| maxChargeAmount | float64 | 否 | 最大运费 |
| predictId | int64 | 否 | 预测 ID |

ShipOrderPackingSendThirdPartyDeliveryInformation

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| expressCompanyId | int64 | 是 | 快递公司 ID |
| expressCompanyName | string | 是 | 快递公司名称 |
| expressDeliverySn | string | 是 | 快递单号 |
| expressPackageNum | int | 否 | 包裹数 |

ShipOrderPackingSendRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| deliverMethod | null.Int | 是 | 发货方式 |
| deliveryAddressId | int64 | 是 | 发货地址 ID |
| deliveryOrderSnList | []string | 是 | 发货单号列表 |
| selfDeliveryInfo | *ShipOrderPackingSendSelfDeliveryInformation | 否 | 自行配送 |
| thirdPartyDeliveryInfo | *ShipOrderPackingSendPlatformRecommendationDeliveryInformation | 否 | 平台推荐物流 |
| thirdPartyExpressDeliveryInfoVO | *ShipOrderPackingSendThirdPartyDeliveryInformation | 否 | 第三方物流 |

ShipOrderPackingMatchRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| deliveryOrderSnList | []string | 是 | 发货单号列表 |

---

### ShipOrder.ReceiveAddress（`client.Services.ShipOrder.ReceiveAddress`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| ShipOrder.ReceiveAddress.Query | bg.shiporder.receiveaddressv2.get | subPurchaseOrderSnList | result.subPurchaseReceiveAddressGroups: []entity.ShipOrderReceiveAddress |

**请求模型**

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| subPurchaseOrderSnList | []string | 是 | 子采购单号列表 |

---

### ShipOrder.Staging（`client.Services.ShipOrder.Staging`）

**接口列表**

| Go 方法 | type | 请求 | result 结构 |
|---|---|---|---|
| ShipOrder.Staging.Query | bg.shiporder.staging.get | ShipOrderStagingQueryParams | result.list: []entity.ShipOrderStaging, result.total |
| ShipOrder.Staging.Add | bg.shiporder.staging.add | ShipOrderStagingAddRequest | result.joinErrorList / result.existJoinErrorSubPurchase |

**请求模型**

ShipOrderStagingQueryParams

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNo | int | 否 | 来自 ParameterWithPager |
| pageSize | int | 否 | 来自 ParameterWithPager |
| subPurchaseOrderSnList | []string | 否 | 子采购单号列表 |
| skcExtCode | []string | 否 | 货号列表 |
| productSkcIdList | []int64 | 否 | SKC 列表 |
| settlementType | null.Int | 否 | 结算类型 |
| isFirstOrder | null.Bool | 否 | 是否首单 |
| urgencyType | null.Int | 否 | 是否紧急 |
| isJit | null.Bool | 否 | 是否 JIT |
| purchaseStockType | null.Int | 否 | 备货类型 |
| isCustomProduct | null.Bool | 否 | 是否定制品 |
| subWarehouseId | int64 | 否 | 子仓 ID |
| inventoryRegion | []int | 否 | 发货区域 |
| orderType | null.Int | 否 | 订单类型 |

ShipOrderStagingAddInfo

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| subPurchaseOrderSn | string | 是 | 子采购单号 |
| deliveryAddressType | int | 是 | 发货地址类型 |

ShipOrderStagingAddRequest

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| joinInfoList | []ShipOrderStagingAddInfo | 是 | 加入发货台列表 |

---

## 实体模型索引

以下实体位于 `entity/` 目录：

| 文件 |
|---|
| entity/access.token.go |
| entity/ad.go |
| entity/best.seller.invitation.go |
| entity/box.mark.info.go |
| entity/category.go |
| entity/constants.go |
| entity/freight.template.go |
| entity/goods.brand.go |
| entity/goods.category.attribute.go |
| entity/goods.certification.go |
| entity/goods.go |
| entity/goods.image.upload.result.go |
| entity/goods.label.go |
| entity/goods.life.cycle.go |
| entity/goods.parent.specification.go |
| entity/goods.quantity.go |
| entity/goods.review.sample.price.go |
| entity/goods.sales.go |
| entity/goods.size.chart.class.go |
| entity/goods.size.chart.go |
| entity/goods.size.chart.setting.go |
| entity/goods.top.selling.sold.out.go |
| entity/goods.warehouse.site.go |
| entity/jit.presale.rule.go |
| entity/jit.product.virtual.inventory.go |
| entity/logistics.company.go |
| entity/logistics.match.go |
| entity/logistics.match_test.go |
| entity/mall.delivery.address.go |
| entity/mall.permission.go |
| entity/mall.type.go |
| entity/most.used.express.company.go |
| entity/order.go |
| entity/picture.compression.result.go |
| entity/product.sku.supplier.price.go |
| entity/purchase.order.go |
| entity/receive.address.go |
| entity/result.go |
| entity/semi.logistics.company.go |
| entity/semi.online.order.logistics.channel.go |
| entity/semi.online.order.logistics.channel_test.go |
| entity/semi.online.order.logistics.shipment.document.go |
| entity/semi.online.order.logistics.shipment.package.result.go |
| entity/semi.online.order.logistics.unshipped.package.go |
| entity/semi.online.order.logistics.warehouse.go |
| entity/semi.online.order.shipped.package.confirm.result.go |
| entity/semi.order.customization.information.go |
| entity/semi.order.logistics.scanform.result.go |
| entity/semi.order.logistics.shipment.go |
| entity/semi.order.shipping.information.go |
| entity/semi.virtual.inventory.go |
| entity/ship.order.go |
| entity/ship.order.package.go |
| entity/ship.order.packing.match.result.go |
| entity/ship.order.receive.address.go |
| entity/ship.order.staging.go |
| entity/signature.url.go |
| entity/specification.go |
| entity/sub.purchase.order.go |

