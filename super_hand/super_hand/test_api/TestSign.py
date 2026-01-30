import json
import hashlib

def api_sign_method(app_secret, request_params):
    temp = []
    # Sort parameters by key
    request_params = sorted(request_params.items())

    for k, v in request_params:
        v = json.dumps(v, ensure_ascii=False, separators=(',', ':'))
        temp.append(str(k) + str(v.strip('"')))

    un_sign = ''.join(temp)
    un_sign = str(app_secret) + un_sign + str(app_secret)
    sign = hashlib.md5(un_sign.encode('utf-8')).hexdigest().upper()
    return sign