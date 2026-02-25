"""
1688 item detail scraper.
Returns: title, sku_map (with images/weight/price), attributes, package info,
detail content, main images, and detail images.
"""

from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Union
import json
import re
import requests


def _new_session(use_env_proxy: bool = False) -> requests.Session:
    session = requests.Session()
    session.trust_env = use_env_proxy
    return session


@dataclass
class ProductItem:
    """
    产品信息数据类
    包含商品的基本信息、SKU属性、规格参数等
    """
    offer_id: str  # 商品ID
    title: str  # 商品标题
    english_title: str = ""  # 英文标题
    item_category: str = ""  # 商品分类
    sku_props: List[Dict[str, Any]] = field(default_factory=list)  # SKU属性列表
    sku_map: List[Dict[str, Any]] = field(default_factory=list)  # SKU映射信息
    attributes: List[Dict[str, Any]] = field(default_factory=list)  # 商品属性
    price: float = 0  # 价格
    package_info: Dict[str, Any] = field(default_factory=dict)  # 包装信息
    detail: Union[Dict[str, Any], str, None] = None  # 详情信息
    main_images: List[str] = field(default_factory=list)  # 主图列表
    item_detail: List[Dict[str, Any]] = field(default_factory=list)  # 商品详细信息
    detail_images: List[str] = field(default_factory=list)  # 详情图片列表


def _extract_json(text: str) -> Dict[str, Any]:
    """
    解析JSON文本，对JS注释和尾随逗号进行清理
    以处理1688页面中常见的非严格JSON格式
    
    Args:
        text: 需要解析的JSON文本
        
    Returns:
        解析后的字典对象
    """
    def _clean(s: str) -> str:
        # 清除字符串中的注释
        s = re.sub(r"//.*?(?=\n|$)", "", s)
        s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
        # 清除结尾的逗号
        s = re.sub(r",(\s*[}\]])", r"\1", s)
        return s

    try:
        payload = json.loads(text)
    except Exception:
        payload = json.loads(_clean(text))

    if not isinstance(payload, dict):
        raise ValueError("Unexpected payload type")
    return payload


def _safe_get(obj: Dict[str, Any], key: str, default: Any = None):
    """
    安全获取字典中的值，如果键不存在则返回默认值
    
    Args:
        obj: 源字典
        key: 要获取的键名
        default: 默认值
        
    Returns:
        键对应的值或默认值
    """
    value = obj.get(key, default) if isinstance(obj, dict) else default
    return value if value is not None else default


def _get_nested(obj: Dict[str, Any], keys: List[str], default: Any = None):
    """
    获取嵌套字典中的值

    Args:
        obj: 源嵌套字典
        keys: 键路径列表
        default: 默认值

    Returns:
        嵌套字典中指定路径的值或默认值
    """
    cur = obj
    for k in keys:
        if isinstance(cur, dict) and k in cur:
            cur = cur[k]
        else:
            return default
    return cur if cur is not None else default


def _extract_balanced_object(text: str, start: int) -> Optional[str]:
    """
    提取文本中平衡的大括号对象
    
    Args:
        text: 源文本
        start: 开始索引
        
    Returns:
        平衡的大括号对象字符串或None
    """
    depth = 0
    for i in range(start, len(text)):
        ch = text[i]
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return text[start:i + 1]
    return None


def _extract_balanced_array(text: str, start: int) -> Optional[str]:
    """
    提取文本中平衡的方括号数组
    
    Args:
        text: 源文本
        start: 开始索引（指向'['）
        
    Returns:
        平衡的方括号数组字符串或None
    """
    depth = 0
    for i in range(start, len(text)):
        ch = text[i]
        if ch == "[":
            depth += 1
        elif ch == "]":
            depth -= 1
            if depth == 0:
                return text[start:i + 1]
    return None


def _extract_balanced_json(html: str, match_start: int) -> Optional[str]:
    """
    给定HTML和起始索引（'['或'{'），返回平衡的JSON子串
    
    Args:
        html: 源HTML文本
        match_start: 开始匹配的索引
        
    Returns:
        平衡的JSON字符串或None
    """
    if match_start < 0 or match_start >= len(html):
        return None
    ch = html[match_start]
    if ch == "{":
        return _extract_balanced_object(html, match_start)
    if ch == "[":
        return _extract_balanced_array(html, match_start)
    return None


def _locate_embedded_json(html: str) -> Optional[Dict[str, Any]]:
    """
    在HTML中查找内嵌的JSON数据
    
    Args:
        html: HTML源码
        
    Returns:
        找到的JSON字典或None
    """
    # 优先查找传入上下文初始化器的对象: (window.contextPath, { ... });
    m = re.search(r"\(window\.contextPath\s*,\s*\{", html)
    if m:
        brace_idx = m.end() - 1
        obj_text = _extract_balanced_object(html, brace_idx)
        if obj_text:
            try:
                return _extract_json(obj_text)
            except Exception:
                pass

    patterns = [
        r"\(window\.contextPath,\s*({.*?})\s*\);",  # old version
        r"window\.__INIT_DATA__\s*=\s*({.*?})\s*;</script>",
        r"window\.__GLOBAL_DATA__\s*=\s*({.*?})\s*;</script>",
        r"window\._PAGE_DATA_\s*=\s*({.*?})\s*;</script>",
    ]
    for pat in patterns:
        m = re.search(pat, html, re.S)
        if not m:
            continue
        try:
            return _extract_json(m.group(1))
        except Exception as e:
            continue
    return None


def _extract_detail_images(detail_url: Optional[str], *, use_env_proxy: bool = False) -> List[str]:
    """
    从详情页URL提取图片链接
    
    Args:
        detail_url: 详情页URL
        
    Returns:
        图片链接列表
    """
    if not detail_url:
        return []
    try:
        session = _new_session(use_env_proxy=use_env_proxy)
        resp = session.get(detail_url, timeout=10)
        resp.raise_for_status()
        html = resp.text.replace("\\/", "/")
        img_urls = re.findall(r'src=\\"([^"]*)\\"', html, re.I)
        return img_urls
    except Exception:
        return []


def _cookie_str_to_dict(raw: str) -> Dict[str, str]:
    """
    将Cookie头字符串解析为字典
    
    Args:
        raw: 原始Cookie字符串
        
    Returns:
        解析后的Cookie字典
    """
    if not raw:
        return {}
    pairs = [seg.strip() for seg in raw.split(";") if seg.strip()]
    cookies: Dict[str, str] = {}
    for p in pairs:
        if "=" in p:
            k, v = p.split("=", 1)
            cookies[k.strip()] = v.strip()
    return cookies


def _is_punish_page(resp: requests.Response, text: str) -> bool:
    """
    判断是否是惩罚页面（验证码页面）
    
    Args:
        resp: HTTP响应对象
        text: 响应文本内容
        
    Returns:
        如果是惩罚页面返回True，否则返回False
    """
    if "_____tmd_____/punish" in resp.url:
        return True
    if 'window._config_' in text and '"action":"captcha"' in text:
        return True
    return False


def get_item_detail(
        item_id: str,
        *,
        cookies: Optional[Dict[str, str]] = None,
        cookie_str: Optional[str] = None,
        timeout: int = 10,
        use_env_proxy: bool = False,
) -> ProductItem:
    """
    获取1688商品详情
    
    Args:
        item_id: 商品ID
        cookies: Cookie字典
        cookie_str: Cookie字符串
        timeout: 请求超时时间
        
    Returns:
        ProductItem对象，包含商品的所有信息
        
    Raises:
        RuntimeError: 当请求被重定向到验证页面时
    """
    url = f"https://detail.1688.com/offer/{item_id}.html"
    headers = {
        "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,"
                  "application/signed-exchange;v=b3;q=0.7",
        "accept-language": "zh-CN,zh;q=0.9",
        "accept-encoding": "gzip, deflate, br",
        "cache-control": "no-cache",
        "pragma": "no-cache",
        "upgrade-insecure-requests": "1",
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 "
                      "Safari/537.36",
        "referer": "https://detail.1688.com/",
        "cookie": "arms_uid=c016660d-c438-4762-be02-e358d9e71f68; taklid=3ec0deab90b24b85aa1175af00874347; _bl_uid=5wmq0j7ji2b6UhwkveCRl2eoIj3m; tracknick=; inquiry_preference=webIM; __mwb_logon_id__=tb108835773982; mwb=tm; xlly_s=1; _samesite_flag_=true; cookie2=19133b5886f7c510ebd03f8536dff160; t=aa899ad122fab898b13a7c34b9ccf9cc; _tb_token_=7e7763fabb0ee; __last_loginid__=b2b-2221060452947b7918; __last_memberid__=b2b-2221060452947b7918; cottoncradle_grayscaleNotHit=1; is_identity=buyer; callClientScheme=ali1688im%3Asendmsg; ali_apache_tracktmp=c_w_signed=Y; tb356624941_grayscaleNotHit=1; cookie1=WqH3T%2BqAAuQ4UuhhBeMdggWKknZvy94eV3UmKt5MwcA%3D; cookie17=UUpgTs84Knt0CV0PKw%3D%3D; sgcookie=E100b2FVxECchJPdqRLZ%2BcnQOZmheLpS4KvzBtnqDDKhQz4lIyRkdI8VB8YhP%2FpgR4nWWYiBV9dAAVRDB%2FCQbv3XhjfbSA6DkbDVEL1Yr7GHv58%3D; sg=28e; csg=434f7fa4; lid=tb108835773982; unb=2218684551508; uc4=nk4=0%40FY4PbIuoBkRS2Jfv9EbQJDZHpdRnKYyHBA%3D%3D&id4=0%40U2gqwYZghGaFJ4kjr8tkWwqd2TaBaSrI; _nk_=tb108835773982; __cn_logon__=true; __cn_logon_id__=tb108835773982; ali_apache_track=c_mid=b2b-2218684551508b5aaf|c_lid=tb108835773982|c_ms=1; last_mid=b2b-2218684551508b5aaf; _csrf_token=1771997161004; leftMenuLastMode=COLLAPSE; leftMenuModeTip=shown; plugin_home_downLoad_cookie=%E4%B8%8B%E8%BD%BD%E6%8F%92%E4%BB%B6; tb108835773982_grayscaleNotHit=1; keywordsHistory=%E6%B4%BB%E9%A1%B5%E5%8F%91%E5%A4%B9%E5%B1%95%E7%A4%BA%E7%9B%B8%E5%86%8C%E6%AF%9B%E6%AF%A1%E5%A4%B4%E9%A5%B0%E6%94%B6%E7%BA%B3%E5%84%BF%E7%AB%A5%E5%8F%AF%E7%88%B1%E5%A4%B9%E5%AD%90%E5%A4%B4%E7%BB%B3%E5%8C%85%E5%82%A8%E7%89%A9%E4%BE%BF%E6%90%BA%E6%94%B6%E7%BA%B3%E5%86%8C; mtop_partitioned_detect=1; _m_h5_tk=b1165cd841114f3757a6de2bb2b66cb4_1772011816344; _m_h5_tk_enc=db2b8ee4f5bc17e8f7dd45491b7430a6; cna=MSDRIVYKgxsBASQOA6LvD9Fc; x5sec=7b22733b32223a2235656361323437353765353831333262222c22617365727665723b33223a22307c434933432b73774745492f676e3744352f2f2f2f2f774561447a49794d5467324f4451314e5445314d4467374e43494b59324677633278705a4756324d6a4477756f6d7742413d3d227d; union={'amug_biz':'comad','amug_fl_src':'sem_baidu','creative_url':'https%3A%2F%2Fwww.1688.com%2Fzw%2Fhamlet.html%3Fscene%3D6%26cosite%3Dbaidujj_pz%26location%3Dre%26trackid%3D885662561117990122602%26','creative_time':1772003747056}; JSESSIONID=363F53276C510D300B7AAFB897C5C27E; _user_vitals_session_data_={'user_line_track':true,'ul_session_id':'380tb43z9fk','last_page_id':'detail.1688.com%2F4k41y5usclh'}; isg=BGVlUKvPYPpy3YTy5R5Xy-k-dCGfohk0cTuuDmdKIRyrfoXwL_IpBPMMCuII5THs; tfstk=g-GoVx4skYy7-qs2sMPWhpiwYzJxN7NQcDCLvWEe3orj9YEpFBY3myXFY6uUxDmYcuHpRUwEmzUOYa5zzqy47PXFY2lL8XmbaJM8vuE3t2iMkhd964g7O7-9XCnbGIdTazWFUy8U3zUykzSDrhk0OW-9Dy8qi5VIqdYgUuW4uoahaayrYo74WozFUWoU0-zaWgPUTD80uyUGzzWzzSW48orUTWoEuE4Q0yPUTDu2oyM9RLqSTjl2jQd4z8yWsbzuEluz443-g9yVFqEc96hmnkZw9ofFTj4r84Ayr1vLbAZ8Bli2M_Vnuym0BYxGZD0E5vymtg8-b2oSi7NMpUwi3xHTExxPtoh8-RPUnw5EoWkzLXVw_i4j34HEN0bhTzG-6Jq_ne5QpSlTQAolRFg4ayoQCXK1NuuE5fMTsQj_rxugigSf3OyjH6a2JjWCd8zbolKf9hoks9cEoEYcQeezlzZ9oEXB88zbSlLDoORLUra7X"
    }

    session = _new_session(use_env_proxy=use_env_proxy)
    session.headers.update(headers)

    merged_cookies = {}
    if cookies:
        merged_cookies.update(cookies)
    if cookie_str:
        merged_cookies.update(_cookie_str_to_dict(cookie_str))
    if merged_cookies:
        session.cookies.update(merged_cookies)

    response = session.get(url, timeout=timeout)
    response.raise_for_status()
    html = response.text

    if _is_punish_page(response, html):
        raise RuntimeError("captcha_required: request was redirected to punish/captcha page; please refresh cookies "
                           "or lower request frequency.")

    payload = _locate_embedded_json(html)

    title = ""
    offer_id = str(item_id)
    main_images: List[str] = []

    raw_sku_map: List[Dict[str, Any]] = []
    sku_props: List[Dict[str, Any]] = []
    sku_info_map: Dict[str, Any] = {}
    package_info: Dict[str, Any] = {}
    attributes: List[Dict[str, Any]] = []
    price: float = 0
    item_detail: List[Dict[str, Any]] = []
    detail_images: List[str] = []
    detail_url = None
    detail: Union[Dict[str, Any], str, None] = None

    if payload:
        data_json = _get_nested(payload, ["result", "data", "Root", "fields", "dataJson"], {})
        offer_detail = _get_nested(payload, ["result", "global", "globalData", "model", "offerDetail"], {})
        if not offer_detail:
            offer_detail = _safe_get(payload, "offerDetail", {})
        sku_model = _safe_get(data_json, "skuModel", {}) or _safe_get(payload, "skuModel", {})
        package_info = _safe_get(_safe_get(data_json, "productPackInfo", {}), "fields", {}) or _safe_get(payload, "pieceWeightScale", {})

        title = _safe_get(offer_detail, "subject") or _get_nested(payload, ["result", "global", "globalData", "title"], "")
        offer_id = str(_get_nested(payload, ["result", "global", "globalData", "offerId"], item_id))
        attributes = (
            _safe_get(offer_detail, "attributes", [])
            or _safe_get(offer_detail, "productFeatureList", [])
            or []
        )

        sku_props = _safe_get(sku_model, "skuProps", []) or _safe_get(offer_detail, "skuProps", [])
        sku_info_map = _safe_get(sku_model, "skuInfoMap", {}) or _safe_get(sku_model, "skuInfoMapOriginal", {})
        if isinstance(sku_info_map, dict) and sku_info_map:
            raw_sku_map = list(sku_info_map.values())
        elif isinstance(sku_info_map, list):
            raw_sku_map = sku_info_map

        main_images = _safe_get(offer_detail, "mainImage", []) or _safe_get(payload, "mainImage", []) or _safe_get(payload, "images", [])
        detail = (
            _safe_get(offer_detail, "descInfo")
            or _safe_get(offer_detail, "desc")
            or _safe_get(offer_detail, "description")
            or _safe_get(payload, "descInfo")
        )

    def _extract_block(pattern: str, default):
        m = re.search(pattern, html, re.S)
        if not m:
            return default
        start = m.start(1)
        balanced = _extract_balanced_json(html, start)
        try_text = balanced or m.group(1)
        try:
            return json.loads(try_text)
        except json.JSONDecodeError:
            # final fallback to cleaned json
            try:
                return _extract_json(try_text)
            except json.JSONDecodeError:
                return default

    if not title:
        m = re.search(r'"subject"\s*:\s*"([^"]+)"', html)
        title = m.group(1) if m else title
    if not main_images:
        main_images = _extract_block(r'"mainImage"\s*:\s*(\[[^\]]+\])', [])
    if not raw_sku_map:
        sku_info_map = _extract_block(r'"skuInfoMap"\s*:\s*(\{.*?\})', {})
        if isinstance(sku_info_map, dict) and sku_info_map:
            raw_sku_map = list(sku_info_map.values())
        else:
            sku_map_dict = _extract_block(r'"skuMap"\s*:\s*(\{.*?\})', {})
            if isinstance(sku_map_dict, dict) and sku_map_dict:
                raw_sku_map = []
                for k, v in sku_map_dict.items():
                    v["specAttrs"] = k
                    raw_sku_map.append(v)
            else:
                raw_sku_map = _extract_block(r'"skuMapOriginal"\s*:\s*(\[[^\]]+\])', [])
    if not package_info:
        piece = _extract_block(r'"pieceWeightScale"\s*:\s*(\{.*?\})', {})
        if piece:
            package_info = piece
        else:
            piece_info = _extract_block(r'"pieceWeightScaleInfo"\s*:\s*(\[[^\]]+\])', [])
            if piece_info:
                package_info = {"pieceWeightScale": {"pieceWeightScaleInfo": piece_info}}


    if detail is None:
        detail = _extract_block(r'"offerDetail"\s*:\s*(\{.*?\})', {})


    if isinstance(detail, dict):
        detail_url = detail.get("detailUrl")

    if detail_url is None:
        detail_images_url = re.search(r'"offerDetail"\s*:\s*\{[^}]*?"detailUrl"\s*:\s*"([^"]*)"', html)
        if detail_images_url:
            detail_images = _extract_detail_images(detail_images_url.group(1), use_env_proxy=use_env_proxy)
    else:
        detail_images = _extract_detail_images(detail_url, use_env_proxy=use_env_proxy)

    if not item_detail:
        item_detail = _extract_block(r'"featureAttributes"\s*:\s*(\[[^\]]+\])', [])

    if not sku_props:
        # regex with balanced brackets to avoid premature cutoff
        m = re.search(r'"skuProps"\s*:\s*\[', html)
        if m:
            arr = _extract_balanced_array(html, m.start() + m.group(0).rfind("["))
            if arr:
                try:
                    sku_props = json.loads(arr)
                except Exception:
                    sku_props = []
        if not sku_props:
            sku_props = _extract_block(r'"skuProps"\s*:\s*(\[[^\]]+\])', [])
    img_map_by_name = {}
    prop_names: List[str] = []
    for prop in sku_props:
        pname = prop.get("prop", "") or prop.get("name", "")
        prop_names.append(pname)
        for val in prop.get("value", []):
            if val.get("imageUrl"):
                img_map_by_name[val.get("name")] = val.get("imageUrl")

    piece_list = []
    if isinstance(package_info, dict):
        piece_list = (
            _safe_get(_safe_get(package_info, "pieceWeightScale", {}), "pieceWeightScaleInfo", [])
            or _safe_get(package_info, "pieceWeightScaleInfo", [])
        )
    weight_by_sku = {str(p.get("skuId")): p for p in piece_list if p.get("skuId")}
    default_pack = {
        "weight": _safe_get(package_info, "weight"),
        "length": _safe_get(package_info, "length"),
        "width": _safe_get(package_info, "width"),
        "height": _safe_get(package_info, "height"),
    }

    def _find_price_by_spec(spec_id: str) -> Optional[str]:
        if not spec_id:
            return None
        m = re.search(rf'"specId"\s*:\s*"{re.escape(spec_id)}".*?"discountPrice"\s*:\s*"([^"]+)"', html, re.S)
        return m.group(1) if m else None

    def _split_spec_attrs(raw: Any) -> List[str]:
        if isinstance(raw, str):
            raw = raw.replace("&gt;", ">")
            raw = raw.replace(">", ";").replace(",", ";")
            return [s.strip() for s in raw.split(";") if s.strip()]
        if isinstance(raw, list):
            return [str(s).strip() for s in raw if str(s).strip()]
        return []

    sku_items: List[Dict[str, Any]] = []
    for sku in raw_sku_map:
        spec_attrs_raw = sku.get("specAttrs") or sku.get("specValues") or sku.get("name")
        spec_parts = _split_spec_attrs(spec_attrs_raw)
        name = ">".join(spec_parts)
        sid = str(sku.get("skuId") or sku.get("specId") or "")
        pack = weight_by_sku.get(sid, {}) or default_pack
        spec_id = str(sku.get("specId") or "")
        sku_price = (
            sku.get("discountPrice")
            or sku.get("price")
            or _find_price_by_spec(spec_id)
        )
        attrs = []
        for idx, val in enumerate(spec_parts):
            prop = prop_names[idx] if idx < len(prop_names) else f"prop{idx + 1}"
            attrs.append({"prop": prop, "value": val})
        image = None
        for val in spec_parts:
            if img_map_by_name.get(val):
                image = img_map_by_name[val]
                break
        sku_items.append(
            {
                "sku_id": sid,
                "name": name,
                "stock": sku.get("canBookCount"),
                "is_promotion": sku.get("promotionSku") or sku.get("isPromotionSku"),
                "price": sku_price,
                "image": image,
                "attrs": attrs,
                "weight_g": pack.get("weight"),
                "length_cm": pack.get("length"),
                "width_cm": pack.get("width"),
                "height_cm": pack.get("height"),
            }
        )

    return ProductItem(
        offer_id=offer_id,
        title=title,
        sku_props=sku_props,
        sku_map=sku_items,
        attributes=attributes,
        package_info=package_info,
        detail=detail,
        item_detail = item_detail,
        main_images=main_images,
        detail_images=detail_images,
    )


if __name__ == "__main__":
    item = get_item_detail("1017147276055")
    print(json.dumps(item.__dict__, ensure_ascii=False, indent=2))
