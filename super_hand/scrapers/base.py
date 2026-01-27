"""
基础爬虫模块
提供入口点来启动商品详情爬取
"""
from spiders.itemDetail import get_item_detail

if __name__ == '__main__':
    """
    程序入口点
    执行商品详情爬取任务
    """
    get_item_detail('825882889808')
    print('开始')