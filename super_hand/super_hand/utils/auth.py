from temu_api import TemuClient

APP_KEY = '4ebbc9190ae410443d65b4c2faca981f'
APP_SECRET = '4782d2d827276688bf4758bed55dbdd4bbe79a79'
ACCESS_TOKEN = 'uplv3hfyt5kcwoymrgnajnbl1ow5qxlz4sqhev6hl3xosz5dejrtyl2jre7'
BASE_URL = '	https://openapi-b-global.temu.com/openapi/router'

temu_client = TemuClient(APP_KEY, APP_SECRET, ACCESS_TOKEN, BASE_URL)

# 获取当前 access_token 的权限信息
res = temu_client.auth.get_access_token_info()
print(res)

# 创建 access_token（授权回调）
res = temu_client.auth.create_access_token_info()
print(res)


