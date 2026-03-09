"""测试环境变量配置"""
import os
from pathlib import Path
from dotenv import load_dotenv

# 加载 .env 文件
env_path = Path(__file__).resolve().parent / ".env"
if env_path.exists():
    load_dotenv(env_path)
    print(f"✅ 已加载 .env 文件: {env_path}")
else:
    print(f"❌ .env 文件不存在: {env_path}")

# 检查环境变量
vars_to_check = ["TEMU_APP_KEY", "TEMU_APP_SECRET", "TEMU_ACCESS_TOKEN", "TEMU_BASE_URL"]
all_present = True

for var in vars_to_check:
    value = os.getenv(var, "")
    if value:
        print(f"✅ {var}: {value[:20]}...")
    else:
        print(f"❌ {var}: 未设置")
        all_present = False

if all_present:
    print("\n✅ 所有环境变量都已正确设置！")
else:
    print("\n❌ 部分环境变量缺失！")

# 测试导入 TemuClient
try:
    from super_hand.temu_api import TemuClient
    from super_hand.utils.auth import build_client

    client = build_client()
    print("✅ Temu 客户端创建成功！")
except Exception as e:
    print(f"❌ 创建 Temu 客户端失败: {e}")
