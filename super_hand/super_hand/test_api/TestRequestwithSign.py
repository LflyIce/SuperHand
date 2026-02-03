from random import random

import requests
import json
import time
import TestSign as testSign

# Korea Test App & Test mall in "Sandbox Test Shops"
app_secret = "4782d2d827276688bf4758bed55dbdd4bbe79a79"
app_key = "4ebbc9190ae410443d65b4c2faca981f"
access_token = "uplyepsglnfhhropcgjh5e1i3lk8e28mmg8gkuuwnsofj6uve4o6v6wxphf"

# Global Endpoints for shops located in Global Region and app registered in Global Region
url = "https://openapi-b-global.temu.com/openapi/router?app_secret=" + app_secret

# Common Params
# type = "bg.local.goods.cats.get" # Get Categories
# type = "bg.order.list.get"    # Get Orders
type = "bg.local.goods.template.get"   # Get Attributes
version = "V1"
data_type = "JSON"
timestamp = int(time.time())

common_params = {
    "app_key": app_key,
    "data_type": data_type,
    "access_token": access_token,
    "timestamp": timestamp,
    "type": type,
    "version": version
}

# Request Params
parentCatId = 25508
catId = 25536
language = "zh-Hans"
request_params = {
    # "parentCatId": parentCatId,
    "language": language,
    "catId": catId
}

# Before sign Params
before_sign_request = {**common_params, **request_params}

# Sign the request
sign = testSign.api_sign_method(app_secret, before_sign_request)

# Initiate an API request
headers = {
    "Content-Type": "application/json"
}

request_payload = {
    **before_sign_request,
    "sign": sign
}

response = requests.post(url, headers=headers, data=json.dumps(request_payload))

try:
    response_json = response.json()
    formatted_json = json.dumps(response_json, indent=4, ensure_ascii=False)
    print(formatted_json)
except json.JSONDecodeError:
    print("Response is not in JSON format:")
    print(response.text)