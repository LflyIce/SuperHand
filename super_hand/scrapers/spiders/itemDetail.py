# offerDetail - 商品属性
# pieceWeightScale - 包装信息
# freightInfo - 运费
# offerId - 商品ID
# shopBaseInfo - 商家信息
# skuModel - SKU模型
# images - 图片
# gallery 图库
# mainImage - 商品主图

import requests, re, json

def get_item_detail(item_id):
    cookies = {
        'taklid': '3ec0deab90b24b85aa1175af00874347',
        '_bl_uid': '5wmq0j7ji2b6UhwkveCRl2eoIj3m',
        'tracknick': '',
        'cna': 'MSDRIVYKgxsBASQOA6LvD9Fc',
        'lid': 'tb108835773982',
        'inquiry_preference': 'webIM',
        'is_identity': 'buyer',
        'callClientScheme': 'ali1688im%3Asendmsg',
        'ali_apache_track': 'c_mid=b2b-2218684551508b5aaf|c_lid=tb108835773982|c_ms=1',
        'leftMenuLastMode': 'COLLAPSE',
        'keywordsHistory': '%E5%81%A5%E8%BA%AB%E7%9A%AE%E7%AD%8B%3B%E7%9A%AE%E7%AD%8B%3B%E6%B5%B4%E5%AE%A4%E9%98%B2%E6%BB%91%E5%9E%AB%3B%E7%93%B7%E7%A0%96%E8%B4%B4%E7%BA%B8%3B%E5%8A%A0%E7%BB%92%E9%98%94%E8%85%BF%E8%A3%A4%3B%E4%B9%89%E4%B9%8C%E5%B8%82%E8%89%AF%E9%9B%86%E9%A5%B0%E5%93%81%3B%E5%93%87%E5%8D%A1%E5%93%87%E5%8D%A1%EF%BC%88%E8%8B%8F%E5%B7%9E%EF%BC%89%E6%96%87%E5%8C%96%E5%88%9B%E6%84%8F%3B%E5%93%87%E5%8D%A1%E5%93%87%E5%8D%A1%E6%96%87%E5%8C%96%E5%88%9B%E6%84%8F%3B%E8%8B%8D%E5%8D%97%E5%8E%BF%E5%AE%89%E7%9D%BF%E5%B7%A5%E8%89%BA%E5%93%81%E5%8E%82%3B%E6%B2%99%E5%8F%91%E5%A5%97',
        'xlly_s': '1',
        'cookie1': 'WqH3T%2BqAAuQ4UuhhBeMdggWKknZvy94eV3UmKt5MwcA%3D',
        'cookie2': '19133b5886f7c510ebd03f8536dff160',
        'cookie17': 'UUpgTs84Knt0CV0PKw%3D%3D',
        'sgcookie': 'E100kv3g8fjgLfqY%2ByfoQ%2BsjBETTxmcKXhBOnB4wxead6qBssI1xFiIXWKdGLC%2BRm%2F3Bap%2Ffv1f2y1feBJp6Q3YRjG3pflTnmmyHr0T769r1iSc%3D',
        't': 'aa899ad122fab898b13a7c34b9ccf9cc',
        '_tb_token_': '7e7763fabb0ee',
        'sg': '28e',
        'csg': '2b38884d',
        'unb': '2218684551508',
        'uc4': 'id4=0%40U2gqwYZghGaFJ4kjr8tkWwsrrm75p4XQ&nk4=0%40FY4PbIuoBkRS2Jfv9EbQJDZG3C2ouBZW3g%3D%3D',
        '_nk_': 'tb108835773982',
        '__cn_logon__': 'true',
        '__cn_logon_id__': 'tb108835773982',
        '__last_loginid__': 'b2b-2218684551508b5aaf',
        '__last_memberid__': 'b2b-2218684551508b5aaf',
        'last_mid': 'b2b-2218684551508b5aaf',
        'union': '{"amug_biz":"comad","amug_fl_src":"sem_baidu","creative_url":"https%3A%2F%2Fwww.1688.com%2Fzw%2Fhamlet.html%3Fscene%3D6%26cosite%3Dbaidujj_pz%26location%3Dre%26trackid%3D885662561117990122602%26","creative_time":1768814264851}',
        '__mwb_logon_id__': 'tb108835773982',
        'mwb': 'ng',
        '_user_vitals_session_data_': '{"user_line_track":true,"ul_session_id":"seshe90lklq","last_page_id":"detail.1688.com%2Fyukrq5oiba"}',
        'mtop_partitioned_detect': '1',
        '_m_h5_tk': 'c5390132cdef366480b94c5aedbd2087_1768893934370',
        '_m_h5_tk_enc': '14e8cca20121c2835c6aca0d2f3eaeeb',
        'isg': 'BBQUw2amAag7TpVBbAGWCCCZ5VKGbThXf0WSnq71oB8imbTj1n0I58oLm5EBenCv',
        'tfstk': 'gSsjxfjHsjcjKFyY6jyrN4jFbKK1l8reXA9OKOnqBnKvCc6h1t-NBE3-eKAP0IW2D_11O672Qnn9y0pDHdhtXqHReKAP_cWV_xblT9nV0rxZfnxMXWPUYkkcnhx9tsiIAIXREdeyHVoITCKMXWPrzcL0AhfXgKTHk4pJZdix6dC9y4p9wddtX1dJyppEMhKO68iJBdhtkKpY289MwCK9X1K8FdOJ6hKO6Thr17pulIBbLEiKWhlDOtdSXcI8jEOCHVotXg9XlGBvNtWVVKTXOF69BWIAaOIVmU4ozhXPR1_O97u2Mw9CNe7bOm1CidCW0MegoUYOfG9lr5g6ONBV-NL7HoBWcITWhEMjWn_OiGTclA2henCl-BYYr7v50M86tUG8MTWWMe_1g7m9gw6RNeSraD-d-_s6JHIyjDRQ3q0sFem6FBy7FV0MPjfMsCnPz8LvELS3F8GjSEpkFtw7Fj0MkLvy-8wSGVf..',
    }

    headers = {
        'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
        'accept-language': 'zh-CN,zh;q=0.9',
        'cache-control': 'no-cache',
        'pragma': 'no-cache',
        'priority': 'u=0, i',
        'sec-ch-ua': '"Google Chrome";v="143", "Chromium";v="143", "Not A(Brand";v="24"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"Windows"',
        'sec-fetch-dest': 'document',
        'sec-fetch-mode': 'navigate',
        'sec-fetch-site': 'none',
        'sec-fetch-user': '?1',
        'upgrade-insecure-requests': '1',
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
        # 'cookie': 'taklid=3ec0deab90b24b85aa1175af00874347; _bl_uid=5wmq0j7ji2b6UhwkveCRl2eoIj3m; tracknick=; cna=MSDRIVYKgxsBASQOA6LvD9Fc; lid=tb108835773982; inquiry_preference=webIM; is_identity=buyer; callClientScheme=ali1688im%3Asendmsg; ali_apache_track=c_mid=b2b-2218684551508b5aaf|c_lid=tb108835773982|c_ms=1; leftMenuLastMode=COLLAPSE; keywordsHistory=%E5%81%A5%E8%BA%AB%E7%9A%AE%E7%AD%8B%3B%E7%9A%AE%E7%AD%8B%3B%E6%B5%B4%E5%AE%A4%E9%98%B2%E6%BB%91%E5%9E%AB%3B%E7%93%B7%E7%A0%96%E8%B4%B4%E7%BA%B8%3B%E5%8A%A0%E7%BB%92%E9%98%94%E8%85%BF%E8%A3%A4%3B%E4%B9%89%E4%B9%8C%E5%B8%82%E8%89%AF%E9%9B%86%E9%A5%B0%E5%93%81%3B%E5%93%87%E5%8D%A1%E5%93%87%E5%8D%A1%EF%BC%88%E8%8B%8F%E5%B7%9E%EF%BC%89%E6%96%87%E5%8C%96%E5%88%9B%E6%84%8F%3B%E5%93%87%E5%8D%A1%E5%93%87%E5%8D%A1%E6%96%87%E5%8C%96%E5%88%9B%E6%84%8F%3B%E8%8B%8D%E5%8D%97%E5%8E%BF%E5%AE%89%E7%9D%BF%E5%B7%A5%E8%89%BA%E5%93%81%E5%8E%82%3B%E6%B2%99%E5%8F%91%E5%A5%97; xlly_s=1; cookie1=WqH3T%2BqAAuQ4UuhhBeMdggWKknZvy94eV3UmKt5MwcA%3D; cookie2=19133b5886f7c510ebd03f8536dff160; cookie17=UUpgTs84Knt0CV0PKw%3D%3D; sgcookie=E100kv3g8fjgLfqY%2ByfoQ%2BsjBETTxmcKXhBOnB4wxead6qBssI1xFiIXWKdGLC%2BRm%2F3Bap%2Ffv1f2y1feBJp6Q3YRjG3pflTnmmyHr0T769r1iSc%3D; t=aa899ad122fab898b13a7c34b9ccf9cc; _tb_token_=7e7763fabb0ee; sg=28e; csg=2b38884d; unb=2218684551508; uc4=id4=0%40U2gqwYZghGaFJ4kjr8tkWwsrrm75p4XQ&nk4=0%40FY4PbIuoBkRS2Jfv9EbQJDZG3C2ouBZW3g%3D%3D; _nk_=tb108835773982; __cn_logon__=true; __cn_logon_id__=tb108835773982; __last_loginid__=b2b-2218684551508b5aaf; __last_memberid__=b2b-2218684551508b5aaf; last_mid=b2b-2218684551508b5aaf; union={"amug_biz":"comad","amug_fl_src":"sem_baidu","creative_url":"https%3A%2F%2Fwww.1688.com%2Fzw%2Fhamlet.html%3Fscene%3D6%26cosite%3Dbaidujj_pz%26location%3Dre%26trackid%3D885662561117990122602%26","creative_time":1768814264851}; __mwb_logon_id__=tb108835773982; mwb=ng; _user_vitals_session_data_={"user_line_track":true,"ul_session_id":"seshe90lklq","last_page_id":"detail.1688.com%2Fyukrq5oiba"}; mtop_partitioned_detect=1; _m_h5_tk=c5390132cdef366480b94c5aedbd2087_1768893934370; _m_h5_tk_enc=14e8cca20121c2835c6aca0d2f3eaeeb; isg=BBQUw2amAag7TpVBbAGWCCCZ5VKGbThXf0WSnq71oB8imbTj1n0I58oLm5EBenCv; tfstk=gSsjxfjHsjcjKFyY6jyrN4jFbKK1l8reXA9OKOnqBnKvCc6h1t-NBE3-eKAP0IW2D_11O672Qnn9y0pDHdhtXqHReKAP_cWV_xblT9nV0rxZfnxMXWPUYkkcnhx9tsiIAIXREdeyHVoITCKMXWPrzcL0AhfXgKTHk4pJZdix6dC9y4p9wddtX1dJyppEMhKO68iJBdhtkKpY289MwCK9X1K8FdOJ6hKO6Thr17pulIBbLEiKWhlDOtdSXcI8jEOCHVotXg9XlGBvNtWVVKTXOF69BWIAaOIVmU4ozhXPR1_O97u2Mw9CNe7bOm1CidCW0MegoUYOfG9lr5g6ONBV-NL7HoBWcITWhEMjWn_OiGTclA2henCl-BYYr7v50M86tUG8MTWWMe_1g7m9gw6RNeSraD-d-_s6JHIyjDRQ3q0sFem6FBy7FV0MPjfMsCnPz8LvELS3F8GjSEpkFtw7Fj0MkLvy-8wSGVf..',
    }

    response = requests.get(f'https://detail.1688.com//offer/825882889808.html', cookies=cookies, headers=headers)
    pattern = re.compile(r'\(window\.contextPath,\s*({.*?})\s*\);', re.S)
    data = pattern.search(response.text).group(1)
    # 1. 提取 offerDetail（这是最复杂的一个，因为内容很多）
    offer_detail_pattern = r'"offerDetail":\s*(\{.*?"leafCategoryName":\s*"[^"]*"\s*\})'
    offer_detail_match = re.search(offer_detail_pattern, data, re.DOTALL)

    # 2. 提取 pieceWeightScale
    piece_weight_scale_pattern = r'"pieceWeightScale":\s*(\{[^}]*?(?:\{[^}]*\}[^}]*)*\})'
    piece_weight_scale_match = re.search(piece_weight_scale_pattern, data, re.DOTALL)

    # 3. 提取 freightInfo
    freight_info_pattern = r'"freightInfo":\s*(\{[^}]*?(?:\{[^}]*\}[^}]*)*\})'
    freight_info_match = re.search(freight_info_pattern, data, re.DOTALL)

    # 4. 提取 offerId
    offer_id_pattern = r'"offerId":\s*(\d+)'
    offer_id_match = re.search(offer_id_pattern, data)

    # 5. 提取 shopBaseInfo
    shop_base_info_pattern = r'"shopBaseInfo":\s*(\{[^}]*?(?:\{[^}]*\}[^}]*)*\})'
    shop_base_info_match = re.search(shop_base_info_pattern, data, re.DOTALL)

    # 6. 提取 skuModel
    sku_model_pattern = r'"skuModel":\s*(\{[^}]*?(?:\{[^}]*\}[^}]*)*\})'
    sku_model_match = re.search(sku_model_pattern, data, re.DOTALL)

    # 7. 提取 images
    images_pattern = r'"images":\s*(\[.*?\])'
    images_match = re.search(images_pattern, data, re.DOTALL)

    # 8. 提取 gallery
    gallery_pattern = r'"gallery":\s*(\{[^}]*?(?:\{[^}]*\}[^}]*)*\})'
    gallery_match = re.search(gallery_pattern, data, re.DOTALL)

    # 9. 提取 mainImage（注意：这个是数组）
    main_image_pattern = r'"mainImage":\s*(\[.*?\])'
    main_image_match = re.search(main_image_pattern, data, re.DOTALL)
    offerIDatacenterSellInfo = r'"offerIDatacenterSellInfo":'

    # 打印结果
    print("offerDetail:", offer_detail_match.group(1) if offer_detail_match else "Not found")
    print("\nofferId:", offer_id_match.group(1) if offer_id_match else "Not found")
    print("\npieceWeightScale:", piece_weight_scale_match.group(1) if piece_weight_scale_match else "Not found")
    print("\nfreightInfo:", freight_info_match.group(1) if freight_info_match else "Not found")
    print("\nshopBaseInfo:", shop_base_info_match.group(1) if shop_base_info_match else "Not found")
    print("\nskuModel:", sku_model_match.group(1) if sku_model_match else "Not found")
    print("\nimages:", images_match.group(1) if images_match else "Not found")
    print("\ngallery:", gallery_match.group(1) if gallery_match else "Not found")
    print("\nmainImage:", main_image_match.group(1) if main_image_match else "Not found")
    # skuProps


