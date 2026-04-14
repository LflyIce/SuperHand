'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, Input, Radio, Table, Tag, Button, Modal, Descriptions, Image, Popconfirm, message } from 'antd';
import { ShoppingOutlined, CheckCircleOutlined, PauseCircleOutlined, FileTextOutlined, DeleteOutlined } from '@ant-design/icons';

interface Product {
  goodsId: number; goodsName: string; thumbUrl: string; price: number;
  currency: string; status4VO: number; skuIdList: number[]; quantity: number;
  catId: number; retailPrice?: { amount: string; currency: string };
  listPrice?: { amount: string; currency: string } | null;
}

const STATUS_MAP: Record<number, { text: string; color: string }> = {
  2: { text: '在售', color: 'green' },
  3: { text: '下架', color: 'orange' },
  4: { text: '未发布', color: '' },
  5: { text: '草稿', color: '' },
  6: { text: '已删除', color: 'red' },
};

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [statusType, setStatusType] = useState('1');
  const [detail, setDetail] = useState<Product | null>(null);
  const pageSize = 20;

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page_no: String(page), page_size: String(pageSize), goods_search_type: statusType });
      if (search) params.set('search_text', search);
      const resp = await fetch(`/api/temu/products/?${params}`);
      const json = await resp.json();
      if (json.code === 0) { setProducts(json.data?.result?.goodsList || []); setTotal(json.data?.result?.total || 0); }
    } catch {}
    setLoading(false);
  }, [page, search, statusType]);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  const handleDelete = async (goodsId: number) => {
    try {
      const resp = await fetch('/api/temu/product/delete/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ goods_id: goodsId }) });
      const json = await resp.json();
      if (json.code === 0) { message.success('删除成功'); fetchProducts(); } else message.error(json.message || '删除失败');
    } catch { message.error('请求失败'); }
  };

  // 从当前页数据统计（注意这只是当前页的统计，total 才是服务端总数）
  const stats = [
    { label: '商品总数', value: total, icon: <ShoppingOutlined />, cls: 'blue' },
    { label: '在售', value: products.filter(p => p.status4VO === 2).length, icon: <CheckCircleOutlined />, cls: 'green' },
    { label: '下架', value: products.filter(p => p.status4VO === 3).length, icon: <PauseCircleOutlined />, cls: 'orange' },
    { label: '草稿', value: products.filter(p => p.status4VO === 5).length, icon: <FileTextOutlined />, cls: 'gray' },
  ];

  const columns = [
    {
      title: '商品', dataIndex: 'goodsName', key: 'goods',
      render: (_: string, r: Product) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Image src={r.thumbUrl} width={36} height={36} style={{ borderRadius: 6, objectFit: 'cover' }}
            fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88P/BfwAJhAPk2iUKiAAAAABJRU5ErkJggg==" />
          <span style={{ fontSize: 13, maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.goodsName}</span>
        </div>
      ),
    },
    { title: '价格', dataIndex: 'price', key: 'price', width: 110,
      render: (_: number, r: Product) => <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 500 }}>{r.currency === 'JPY' ? '¥' : '$'}{r.retailPrice?.amount || r.price}</span> },
    { title: '状态', dataIndex: 'status4VO', key: 'status', width: 90,
      render: (s: number) => { const st = STATUS_MAP[s] || { text: `状态${s}`, color: '' }; return <Tag color={st.color}>{st.text}</Tag>; } },
    { title: 'SKU', key: 'sku', width: 60, render: (_: any, r: Product) => r.skuIdList?.length || 0 },
    { title: '操作', key: 'action', width: 70,
      render: (_: any, r: Product) => (
        <Popconfirm title="确认删除？" onConfirm={() => handleDelete(r.goodsId)} okText="确认" cancelText="取消">
          <Button type="link" danger icon={<DeleteOutlined />} size="small" onClick={e => e.stopPropagation()} />
        </Popconfirm>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 状态筛选 Tab，在售和下架分开 */}
      <Card className="sh-card" bodyStyle={{ padding: '12px 0 0' }}>
        <div style={{ padding: '0 16px', display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <Radio.Group value={statusType} onChange={e => { setStatusType(e.target.value); setPage(1); }} buttonStyle="solid" size="small">
            <Radio.Button value="1">在售</Radio.Button>
            <Radio.Button value="2">下架</Radio.Button>
            <Radio.Button value="4">未发布</Radio.Button>
            <Radio.Button value="5">草稿</Radio.Button>
            <Radio.Button value="6">已删除</Radio.Button>
          </Radio.Group>
          <div style={{ flex: 1 }} />
          <Input.Search placeholder="搜索商品..." allowClear enterButton size="small" style={{ width: 240 }}
            value={searchInput} onChange={e => setSearchInput(e.target.value)} onSearch={v => { setPage(1); setSearch(v); }} />
        </div>
        <div className="sh-table">
          <Table columns={columns} dataSource={products} rowKey="goodsId" loading={loading}
            onRow={(r) => ({ onClick: () => setDetail(r), style: { cursor: 'pointer' } })}
            pagination={{ current: page, pageSize, total, showTotal: t => `共 ${t} 个`, onChange: p => setPage(p), size: 'small' }} />
        </div>
      </Card>

      <Modal title={<span style={{ fontSize: 14, fontWeight: 600 }}>商品详情</span>}
        open={!!detail} onCancel={() => setDetail(null)} footer={null} width={560}>
        {detail && (
          <Descriptions column={2} bordered size="small">
            <Descriptions.Item label="图片" span={2}>{detail.thumbUrl && <Image src={detail.thumbUrl} style={{ maxHeight: 160 }} />}</Descriptions.Item>
            <Descriptions.Item label="名称" span={2}>{detail.goodsName}</Descriptions.Item>
            <Descriptions.Item label="ID"><code style={{ fontSize: 12 }}>{detail.goodsId}</code></Descriptions.Item>
            <Descriptions.Item label="价格">{detail.currency === 'JPY' ? '¥' : '$'}{detail.retailPrice?.amount || detail.price}</Descriptions.Item>
            <Descriptions.Item label="库存">{detail.quantity}</Descriptions.Item>
            <Descriptions.Item label="SKU">{detail.skuIdList?.length || 0}</Descriptions.Item>
            <Descriptions.Item label="状态" span={2}><Tag color={STATUS_MAP[detail.status4VO]?.color}>{STATUS_MAP[detail.status4VO]?.text || detail.status4VO}</Tag></Descriptions.Item>
          </Descriptions>
        )}
      </Modal>
    </div>
  );
}
