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
    response = client.product.cats_get(0, "zh-Hans")
    print(response)
