from super_hand.temu_api import TemuClient

try:
    from . import TestConfig as config
except ImportError:
    import TestConfig as config


if __name__ == "__main__":
    config.validate()
    client = TemuClient(
        config.APP_KEY,
        config.APP_SECRET,
        config.ACCESS_TOKEN,
        config.BASE_URL,
    )
    # 获取类目列表
    # response = client.product.cats_get(1163, "zh-Hans")
    response = client.product.goods_list_query(1, 10, 1)
    print(response)
    # response_name = client.product.category_recommend("创意小熊摇摇笔软胶软萌笔卡通高颜值学生0.5黑不断墨硅胶甩甩笔")
    # catIdList = response["result"]["catIdList"]
    # cat_name = ""
    # if catIdList:
    #     for catId in catIdList:
    #         cat_name += client.product.cats_get(catId, "zh-Hans") + "/"
    # print(cat_name)
    # print(response_name["result"]["catIdList"])
    # print(response_name)
