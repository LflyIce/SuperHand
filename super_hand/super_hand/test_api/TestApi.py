from temu_api import TemuClient

import TestConfig as config

if __name__ == '__main__':
    # 输出配置信息
    print(config.APP_KEY)
    print(config.APP_SECRET)
    print(config.ACCESS_TOKEN)
    print(config.BASE_URL)

    client = TemuClient(config.APP_KEY, config.APP_SECRET, config.ACCESS_TOKEN, config.BASE_URL)
    res = client.auth.get_access_token_info()
    print(res)
