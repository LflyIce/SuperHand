'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, Input, Button, Table, Modal, InputNumber, Form, message } from 'antd';
import { EditOutlined } from '@ant-design/icons';

interface Sku {
  skuId: number; goodsId: number; goodsName: string; specName: string;
  stock: number; price: number; currency: string; status4VO: number;
  thumbUrl: string; skuSn: string;
}

export default function StockPage() {
  const [skus, setSkus] = useState<Sku[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [editSku, setEditSku] = useState<Sku | null>(null);
  const [editStock, setEditStock] = useState<number | null>(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [batchMode, setBatchMode] = useState(false);
  const [batchStock, setBatchStock] = useState<number | null>(null);
  const pageSize = 20;

  const fetchSkus = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ sku_search_type: '2', sku_status_filter_type: '2', page_no: String(page), page_size: String(pageSize) });
      if (search) params.set('search_text', search);
      const resp = await fetch(`/api/temu/skus/?${params}`);
      const json = await resp.json();
      if (json.code === 0) { setSkus(json.data?.result?.skuList || []); setTotal(json.data?.result?.total || 0); }
    } catch {}
    setLoading(false);
  }, [page, search]);

  useEffect(() => { fetchSkus(); }, [fetchSkus]);

  const handleSaveStock = async () => {
    if (!editSku || editStock === null) return;
    try {
      const resp = await fetch('/api/temu/product/stock/', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goods_id: editSku.goodsId, sku_stock_change_list: [{ skuId: editSku.skuId, stockDiff: editStock - editSku.stock }] }),
      });
      const json = await resp.json();
      if (json.code === 0) { message.success('库存更新成功'); setEditSku(null); fetchSkus(); } else message.error(json.message || '更新失败');
    } catch { message.error('请求失败'); }
  };

  const handleBatchUpdate = async () => {
    if (batchStock === null || selectedRowKeys.length === 0) return;
    const selectedSkus = skus.filter(s => selectedRowKeys.includes(s.skuId));
    const grouped = new Map<number, { skuId: number; stockDiff: number }[]>();
    for (const s of selectedSkus) {
      if (!grouped.has(s.goodsId)) grouped.set(s.goodsId, []);
      grouped.get(s.goodsId)!.push({ skuId: s.skuId, stockDiff: batchStock - s.stock });
    }
    try {
      const entries = Array.from(grouped.entries());
      for (let i = 0; i < entries.length; i++) {
        const [goodsId, list] = entries[i];
        await fetch('/api/temu/product/stock/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ goods_id: goodsId, sku_stock_change_list: list }) });
      }
      message.success('批量更新成功'); setSelectedRowKeys([]); setBatchMode(false); setBatchStock(null); fetchSkus();
    } catch { message.error('批量更新失败'); }
  };

  const columns = [
    { title: '商品', key: 'goods', render: (_: any, r: Sku) => (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {r.thumbUrl ? <img src={r.thumbUrl} alt="" style={{ width: 32, height: 32, borderRadius: 6, objectFit: 'cover' }} />
          : <div style={{ width: 32, height: 32, borderRadius: 6, background: 'var(--divider)' }} />}
        <span style={{ fontSize: 13, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.goodsName}</span>
      </div>
    )},
    { title: 'SKU', key: 'spec', width: 140, render: (_: any, r: Sku) => <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{r.specName || r.skuSn || '-'}</span> },
    { title: '价格', dataIndex: 'price', key: 'price', width: 90,
      render: (p: number, r: Sku) => <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 500 }}>{r.currency === 'JPY' ? '¥' : '$'}{p}</span> },
    { title: '库存', dataIndex: 'stock', key: 'stock', width: 80,
      render: (s: number) => <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: s > 10 ? 'var(--green)' : s > 0 ? 'var(--orange)' : 'var(--red)' }}>{s}</span> },
    { title: '操作', key: 'action', width: 90,
      render: (_: any, r: Sku) => <Button type="link" icon={<EditOutlined />} size="small" onClick={() => { setEditSku(r); setEditStock(r.stock); }}>调整</Button> },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Card className="sh-card" bodyStyle={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Input.Search placeholder="搜索 SKU..." allowClear enterButton size="small" style={{ width: 280 }}
            value={searchInput} onChange={e => setSearchInput(e.target.value)} onSearch={v => { setPage(1); setSearch(v); }} />
          <div style={{ flex: 1 }} />
          <Button size="small" type={batchMode ? 'primary' : 'default'} onClick={() => { setBatchMode(!batchMode); setSelectedRowKeys([]); }}>
            {batchMode ? '退出批量' : '批量调整'}
          </Button>
        </div>
        {batchMode && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, padding: 10,
            background: 'var(--accent-light)', borderRadius: 6, border: '1px dashed var(--accent)' }}>
            <span style={{ fontSize: 12, fontWeight: 500 }}>已选 {selectedRowKeys.length}</span>
            <InputNumber placeholder="目标库存" value={batchStock} onChange={v => setBatchStock(v)} style={{ width: 120 }} size="small" />
            <Button type="primary" size="small" onClick={handleBatchUpdate} disabled={batchStock === null || selectedRowKeys.length === 0}>更新</Button>
          </div>
        )}
      </Card>
      <Card className="sh-card" bodyStyle={{ padding: '12px 0 0' }}>
        <div className="sh-table">
          <Table columns={columns} dataSource={skus} rowKey="skuId" loading={loading}
            rowSelection={batchMode ? { selectedRowKeys, onChange: setSelectedRowKeys } : undefined}
            pagination={{ current: page, pageSize, total, showTotal: t => `共 ${t} 个`, onChange: p => setPage(p), size: 'small' }} />
        </div>
      </Card>
      <Modal title={<span style={{ fontSize: 14, fontWeight: 600 }}>调整库存</span>}
        open={!!editSku} onCancel={() => setEditSku(null)} onOk={handleSaveStock} okText="保存" cancelText="取消">
        {editSku && (
          <Form layout="vertical" size="small">
            <Form.Item label="SKU"><span style={{ fontSize: 13 }}>{editSku.specName || editSku.skuSn || editSku.skuId}</span></Form.Item>
            <Form.Item label="当前库存"><span style={{ fontWeight: 700, fontSize: 20, fontVariantNumeric: 'tabular-nums' }}>{editSku.stock}</span></Form.Item>
            <Form.Item label="新库存"><InputNumber value={editStock} onChange={v => setEditStock(v)} style={{ width: '100%' }} min={0} /></Form.Item>
          </Form>
        )}
      </Modal>
    </div>
  );
}
