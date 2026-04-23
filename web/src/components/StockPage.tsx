'use client';

import type { Key } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Form, Image, Input, InputNumber, message, Modal, Popconfirm, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { EditOutlined, SearchOutlined, ShoppingOutlined, StopOutlined, WarningOutlined } from '@ant-design/icons';

interface Sku {
  skuId: number;
  goodsId: number;
  goodsName: string;
  specName?: string | null;
  stock: number;
  price: number;
  currency?: string | null;
  status4VO: number;
  thumbUrl?: string;
  skuSn?: string | null;
  [key: string]: unknown;
}

const STATUS_MAP: Record<number, { text: string; color: string }> = {
  2: { text: '在售', color: 'green' },
  3: { text: '不可售', color: 'red' },
  4: { text: '未发布', color: 'blue' },
  5: { text: '草稿', color: 'default' },
};

const getCurrencySymbol = (currency?: string | null) => {
  if (currency === 'JPY') return 'JPY';
  if (currency === 'USD') return 'USD';
  return currency || '';
};

const formatMoney = (amount: number, currency?: string | null) =>
  `${getCurrencySymbol(currency)} ${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const getInventoryClass = (stock: number) => {
  if (stock <= 0) return 'danger';
  if (stock <= 10) return 'warning';
  return 'success';
};

export default function StockPage() {
  const [skus, setSkus] = useState<Sku[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [editSku, setEditSku] = useState<Sku | null>(null);
  const [editStock, setEditStock] = useState<number | null>(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);
  const [batchMode, setBatchMode] = useState(false);
  const [batchStock, setBatchStock] = useState<number | null>(null);
  const pageSize = 20;

  const fetchSkus = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        sku_search_type: '2',
        sku_status_filter_type: '2',
        page_no: String(page),
        page_size: String(pageSize),
      });
      if (search) params.set('search_text', search);
      const resp = await fetch(`/api/temu/skus/?${params.toString()}`);
      const json = await resp.json();
      if (json.code === 0) {
        setSkus(json.data?.result?.skuList || []);
        setTotal(json.data?.result?.total || 0);
      } else {
        message.error(json.message || '获取库存失败');
      }
    } catch {
      message.error('获取库存失败');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchSkus();
  }, [fetchSkus]);

  const handleSaveStock = async () => {
    if (!editSku || editStock === null) return;
    try {
      const resp = await fetch('/api/temu/product/stock/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goods_id: editSku.goodsId,
          sku_stock_change_list: [{ skuId: editSku.skuId, stockDiff: editStock - editSku.stock }],
        }),
      });
      const json = await resp.json();
      if (json.code === 0) {
        message.success('库存更新成功');
        setEditSku(null);
        fetchSkus();
      } else {
        message.error(json.message || '更新失败');
      }
    } catch {
      message.error('请求失败');
    }
  };

  const handleBatchUpdate = async () => {
    if (batchStock === null || selectedRowKeys.length === 0) return;
    const selectedSkus = skus.filter((item) => selectedRowKeys.includes(item.skuId));
    const grouped = new Map<number, { skuId: number; stockDiff: number }[]>();
    for (const sku of selectedSkus) {
      if (!grouped.has(sku.goodsId)) grouped.set(sku.goodsId, []);
      grouped.get(sku.goodsId)?.push({ skuId: sku.skuId, stockDiff: batchStock - sku.stock });
    }

    try {
      for (const [goodsId, sku_stock_change_list] of Array.from(grouped.entries())) {
        const resp = await fetch('/api/temu/product/stock/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ goods_id: goodsId, sku_stock_change_list }),
        });
        const json = await resp.json();
        if (json.code !== 0) throw new Error(json.message || '批量更新失败');
      }
      message.success('批量更新成功');
      setSelectedRowKeys([]);
      setBatchMode(false);
      setBatchStock(null);
      fetchSkus();
    } catch (error) {
      message.error(error instanceof Error ? error.message : '批量更新失败');
    }
  };

  const stats = useMemo(
    () => [
      { label: 'SKU 总数', value: total, icon: <ShoppingOutlined />, tone: 'blue' },
      { label: '低库存预警', value: skus.filter((item) => item.stock > 0 && item.stock <= 10).length, icon: <WarningOutlined />, tone: 'orange' },
      { label: '零库存', value: skus.filter((item) => item.stock === 0).length, icon: <StopOutlined />, tone: 'red' },
    ],
    [skus, total],
  );

  const columns: ColumnsType<Sku> = [
    {
      title: '商品',
      key: 'goods',
      width: 320,
      render: (_value, record) => (
        <div className="sh-entity" onClick={(e) => e.stopPropagation()}>
          <Image src={record.thumbUrl} width={52} height={52} preview={false} className="sh-thumb" />
          <div className="sh-entity-content">
            <div className="sh-entity-title">{record.goodsName || '-'}</div>
            <div className="sh-entity-subline">
              <span>{record.specName || record.skuSn || '-'}</span>
              <span>SKU {record.skuId}</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: '商品ID',
      dataIndex: 'goodsId',
      key: 'goodsId',
      width: 150,
      render: (value: number) => <code className="sh-code">{value}</code>,
    },
    {
      title: 'SKU 名称',
      key: 'skuName',
      width: 180,
      render: (_value, record) => (
        <div>
          <div>{record.specName || '-'}</div>
          <div className="sh-muted sh-micro">{record.skuSn || '无 skuSn'}</div>
        </div>
      ),
    },
    {
      title: '价格',
      dataIndex: 'price',
      key: 'price',
      width: 128,
      render: (value: number, record) => <span className="sh-numeric sh-price-primary">{formatMoney(value, record.currency)}</span>,
    },
    {
      title: '库存',
      dataIndex: 'stock',
      key: 'stock',
      width: 96,
      render: (value: number) => <span className={`sh-stock-pill ${getInventoryClass(value)}`}>{value}</span>,
    },
    {
      title: '商品状态',
      dataIndex: 'status4VO',
      key: 'status4VO',
      width: 100,
      render: (value: number) => {
        const mapped = STATUS_MAP[value] || { text: `状态 ${value}`, color: 'default' };
        return <Tag color={mapped.color}>{mapped.text}</Tag>;
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 110,
      fixed: 'right',
      render: (_value, record) => (
        <div className="sh-action-row" onClick={(e) => e.stopPropagation()}>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={(event) => {
              event.stopPropagation();
              setEditSku(record);
              setEditStock(record.stock);
            }}
          >
            调整
          </Button>
          <Popconfirm
            title="重置批量选择？"
            description="会清空当前页已选 SKU"
            onConfirm={() => setSelectedRowKeys([])}
            okText="确认"
            cancelText="取消"
          >
            <Button type="link" size="small" onClick={(event) => event.stopPropagation()}>
              清空
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div className="sh-page-stack sh-page-enter">
      <div className="sh-page-title">库存管理</div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        {stats.map((item, index) => (
          <div
            key={item.label}
            style={{
              flex: 1,
              background: 'var(--sh-bg)',
              border: '1px solid var(--sh-border)',
              borderRadius: 'var(--sh-r-md)',
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <span
              style={{
                fontSize: 24,
                fontWeight: 600,
                color: index === 1 ? '#faad14' : index === 2 ? '#ff4d4f' : '#080808',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {item.value}
            </span>
            <span style={{ fontSize: 13, color: 'var(--sh-gray-300)' }}>{item.label}</span>
          </div>
        ))}
      </div>

      <div className="sh-filter-wrap">
        <div className="sh-filter-row">
          <Input
            placeholder="搜索商品 / SKU / 编码"
            prefix={<SearchOutlined />}
            allowClear
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            style={{ width: 240 }}
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={() => {
            setPage(1);
            setSearch(searchInput.trim());
          }}>查询</Button>
          <Button
            type={batchMode ? 'primary' : 'default'}
            onClick={() => {
              setBatchMode((value) => !value);
              setSelectedRowKeys([]);
            }}
          >
            {batchMode ? '退出批量' : '批量调整'}
          </Button>
        </div>

        {batchMode ? (
          <div className="sh-filter-row">
            <span className="sh-batch-count">已选 {selectedRowKeys.length} 个 SKU</span>
            <InputNumber
              placeholder="目标库存"
              value={batchStock}
              onChange={(value) => setBatchStock(value)}
              min={0}
            />
            <Button type="primary" disabled={batchStock === null || selectedRowKeys.length === 0} onClick={handleBatchUpdate}>
              更新库存
            </Button>
          </div>
        ) : null}
      </div>

      <div className="sh-content-card">
        <div className="sh-table">
          <Table<Sku>
            columns={columns}
            dataSource={skus}
            rowKey="skuId"
            loading={loading}
            scroll={{ x: 1200 }}
            rowSelection={batchMode ? { selectedRowKeys, onChange: setSelectedRowKeys } : undefined}
            pagination={{
              current: page,
              pageSize,
              total,
              showTotal: (value) => `共 ${value} 个 SKU`,
              onChange: (nextPage) => setPage(nextPage),
              size: 'small',
            }}
          />
        </div>
      </div>

      <Modal
        title="调整库存"
        open={!!editSku}
        onCancel={() => setEditSku(null)}
        onOk={handleSaveStock}
        okText="保存"
        cancelText="取消"
      >
        {editSku ? (
          <Form layout="vertical">
            <Form.Item label="商品">
              <div className="sh-form-entity">
                <Image src={editSku.thumbUrl} width={48} height={48} preview={false} className="sh-thumb" />
                <div>
                  <div>{editSku.goodsName}</div>
                  <div className="sh-muted sh-micro">{editSku.specName || editSku.skuSn || editSku.skuId}</div>
                </div>
              </div>
            </Form.Item>
            <Form.Item label="当前库存">
              <div className={`sh-stock-big ${getInventoryClass(editSku.stock)}`}>{editSku.stock}</div>
            </Form.Item>
            <Form.Item label="新库存">
              <InputNumber value={editStock} onChange={(value) => setEditStock(value)} style={{ width: '100%' }} min={0} />
            </Form.Item>
          </Form>
        ) : null}
      </Modal>
    </div>
  );
}
