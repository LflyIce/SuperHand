'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button, DatePicker, Image, Input, Modal, Popconfirm, Select, Space, Table, Tag, message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  DeleteOutlined,
  EyeOutlined,
  ReloadOutlined,
  RocketOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  PublishPreviewPanel,
  normalizePreviewData,
  type PublishPreviewModel,
} from './publishShared';

interface CollectRecord {
  key: string;
  itemId: string;
  title: string;
  image?: string;
  price: number;
  collectedAt: string;
  source: string;
  status: string;
}

const proxyImg = (url?: string) => {
  if (!url) return '';
  if (url.includes('alicdn.com') || url.includes('1688.com'))
    return `/api/temu/image-proxy/?url=${encodeURIComponent(url)}`;
  return url;
};

const normalizeHistory = (input: unknown): CollectRecord[] => {
  const list = Array.isArray(input) ? input : [];
  return list.map((item: any, idx: number) => {
    const savedAt = item.saved_at;
    let timeStr = '-';
    if (typeof savedAt === 'number' && savedAt > 0)
      timeStr = new Date(savedAt * 1000).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    return {
      key: item.collect_id || String(idx),
      itemId: item.offer_id || item.collect_id || '',
      title: item.title || '未命名',
      image: item.image || '',
      price: item.price || 0,
      collectedAt: timeStr,
      source: '插件',
      status: '待处理',
    };
  });
};

const statusColor: Record<string, string> = {
  待处理: 'default', 已预览: 'processing', 已上架: 'success', 失败: 'error',
};

export default function CollectPage() {
  const [records, setRecords] = useState<CollectRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [dateRange, setDateRange] = useState<[any, any] | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState<PublishPreviewModel | null>(null);
  const [selectedItem, setSelectedItem] = useState<CollectRecord | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>();
  const [publishingItemId, setPublishingItemId] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/collect/preview/');
      const json = await res.json();
      if (json.code !== 0) throw new Error(json.message);
      setRecords(normalizeHistory(json.data));
    } catch (e: any) { message.error(e?.message || '获取失败'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  const deleteOne = async (collectId: string) => {
    try {
      const res = await fetch(`/api/collect/delete/?collect_id=${collectId}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.code !== 0) throw new Error(json.message);
      message.success('已删除');
      setRecords(r => r.filter(x => x.key !== collectId));
      setSelectedKeys(k => k.filter(x => x !== collectId));
    } catch (e: any) { message.error(e?.message || '删除失败'); }
  };

  const deleteBatch = async () => {
    if (!selectedKeys.length) return;
    try {
      const res = await fetch('/api/collect/batch-delete/', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collect_ids: selectedKeys }),
      });
      const json = await res.json();
      if (json.code !== 0) throw new Error(json.message);
      message.success(`已删除 ${json.data?.deleted || 0} 条`);
      setRecords(r => r.filter(x => !selectedKeys.includes(x.key)));
      setSelectedKeys([]);
    } catch (e: any) { message.error(e?.message || '批量删除失败'); }
  };

  const openPreview = async (record: CollectRecord) => {
    setSelectedItem(record);
    setPreviewOpen(true);
    setPreviewLoading(true);
    setPreview(null);
    try {
      const res = await fetch(`/api/publish/preview/?collect_id=${encodeURIComponent(record.key)}`);
      const json = await res.json();
      if (json.code !== 0) throw new Error(json.message);
      const normalized = normalizePreviewData(json.data);
      setPreview(normalized);
      setSelectedCategoryId(normalized.categories[0]?.id);
    } catch (e: any) { message.error(e?.message || '预览失败'); }
    finally { setPreviewLoading(false); }
  };

  const publishItem = async (record: CollectRecord, categoryId?: string) => {
    const cid = categoryId || selectedCategoryId;
    if (!cid) { message.warning('没有可用类目'); return; }
    setPublishingItemId(record.key);
    try {
      const res = await fetch('/api/publish/', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item_id: record.itemId, target_category_id: Number(cid) }),
      });
      const json = await res.json();
      if (json.code !== 0) throw new Error(json.message);
      message.success('已提交上架');
      setRecords(r => r.map(x => x.key === record.key ? { ...x, status: '已上架' } : x));
      setPreviewOpen(false);
    } catch (e: any) {
      message.error(e?.message || '上架失败');
      setRecords(r => r.map(x => x.key === record.key ? { ...x, status: '失败' } : x));
    } finally { setPublishingItemId(null); }
  };

  // Filtered data
  const filteredRecords = useMemo(() => {
    let data = records;
    if (statusFilter) data = data.filter(r => r.status === statusFilter);
    if (dateRange && dateRange[0] && dateRange[1]) {
      const start = dateRange[0].startOf('day').valueOf();
      const end = dateRange[1].endOf('day').valueOf();
      data = data.filter(r => {
        if (!r.collectedAt || r.collectedAt === '-') return false;
        const t = new Date(r.collectedAt.replace(/\//g, '-')).valueOf();
        return t >= start && t <= end;
      });
    }
    if (searchText) {
      const q = searchText.toLowerCase();
      data = data.filter(r => r.title.toLowerCase().includes(q) || r.itemId.includes(q));
    }
    return data;
  }, [records, statusFilter, dateRange, searchText]);

  const stats = useMemo(() => [
    { label: '总计', value: records.length, color: '#080808' },
    { label: '待处理', value: records.filter(r => r.status === '待处理').length, color: '#ababab' },
    { label: '已上架', value: records.filter(r => r.status === '已上架').length, color: '#00c753' },
  ], [records]);

  const columns: ColumnsType<CollectRecord> = [
    {
      title: '商品', key: 'product', width: 280,
      render: (_, r) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          {r.image ? (
            <Image src={proxyImg(r.image)} width={48} height={48} style={{ borderRadius: 6, objectFit: 'cover', flexShrink: 0, border: '1px solid #eee' }} preview={false} />
          ) : (
            <div style={{ width: 48, height: 48, borderRadius: 6, background: '#f5f5f5', border: '1px solid #eee', flexShrink: 0 }} />
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 500, color: '#080808', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.title}</div>
            <div style={{ fontSize: 12, color: '#ababab', marginTop: 2 }}>¥{r.price || '-'}<span style={{ margin: '0 6px' }}>·</span>{r.itemId}</div>
          </div>
        </div>
      ),
    },
    { title: '采集时间', dataIndex: 'collectedAt', width: 100 },
    {
      title: '目标地址', key: 'targetUrl', width: 80,
      render: (_, r) => (
        <a href={`https://detail.1688.com/offer/${r.itemId}.html`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13 }}>
          查看
        </a>
      ),
    },
    {
      title: '状态', dataIndex: 'status', width: 80,
      render: (v: string) => <Tag color={statusColor[v]}>{v}</Tag>,
    },
    {
      title: '操作', key: 'actions', width: 200, fixed: 'right',
      render: (_, r) => (
        <Space size={16}>
          <Button type="link" size="small" style={{ padding: 0, fontSize: 13 }} onClick={() => openPreview(r)}>预览</Button>
          <Button type="link" size="small" style={{ padding: 0, fontSize: 13, color: '#146ef5' }} icon={<RocketOutlined />} loading={publishingItemId === r.key}
            onClick={() => openPreview(r)}>上架</Button>
          <Popconfirm title="确定删除？" onConfirm={() => deleteOne(r.key)} okText="删除" cancelText="取消">
            <Button type="link" size="small" danger style={{ padding: 0, fontSize: 13 }} icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div className="sh-page-title">采集管理</div>
        </div>

        {/* Stats - three separate cards */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
          {stats.map((s) => (
            <div key={s.label} style={{
              flex: 1, background: 'var(--sh-bg)', border: '1px solid var(--sh-border)',
              borderRadius: 'var(--sh-r-md)', padding: '16px 20px', display: 'flex',
              alignItems: 'center', gap: 12,
            }}>
              <span style={{ fontSize: 24, fontWeight: 600, color: s.color, fontVariantNumeric: 'tabular-nums' }}>{s.value}</span>
              <span style={{ fontSize: 13, color: 'var(--sh-gray-300)' }}>{s.label}</span>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="sh-filter-wrap">
          <div className="sh-filter-row">
            <Input
              placeholder="搜索商品名称 / ID"
              prefix={<SearchOutlined />}
              allowClear
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              style={{ width: 240 }}
            />
            <Select
              placeholder="状态筛选"
              allowClear
              value={statusFilter}
              onChange={v => setStatusFilter(v)}
              style={{ width: 120 }}
              options={[
                { value: '待处理', label: '待处理' },
                { value: '已预览', label: '已预览' },
                { value: '已上架', label: '已上架' },
                { value: '失败', label: '失败' },
              ]}
            />
            <DatePicker.RangePicker
              placeholder={['开始日期', '结束日期']}
              allowClear
              value={dateRange}
              onChange={(dates) => setDateRange(dates as [any, any] | null)}
              style={{ width: 260 }}
            />
            <Button type="primary" icon={<SearchOutlined />} onClick={() => {}} loading={loading}>查询</Button>
          </div>
        </div>

        {/* Batch actions */}
        {selectedKeys.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 13, color: '#5a5a5a' }}>已选 {selectedKeys.length} 项</span>
            <Popconfirm title={`确定删除 ${selectedKeys.length} 条？`} onConfirm={deleteBatch}>
              <Button type="text" danger size="small" icon={<DeleteOutlined />}>批量删除</Button>
            </Popconfirm>
          </div>
        )}

        {/* Table */}
        <div className="sh-content-card">
          <Table
            rowKey="key" size="middle" loading={loading}
            columns={columns} dataSource={filteredRecords}
            rowSelection={{ selectedRowKeys: selectedKeys, onChange: (keys) => setSelectedKeys(keys as string[]) }}
            pagination={{ pageSize: 20, showSizeChanger: false, showTotal: (total) => `共 ${total} 条` }}
            scroll={{ x: 680 }}
          />
        </div>
      </div>

      {/* Preview Modal */}
      <Modal
        title={selectedItem ? `预览 · ${selectedItem.title?.slice(0, 20)}` : '预览'}
        open={previewOpen} onCancel={() => setPreviewOpen(false)} width={1100}
        footer={
          <Space>
            <Button onClick={() => setPreviewOpen(false)}>关闭</Button>
            <Button type="primary" icon={<RocketOutlined />}
              disabled={!preview || !selectedCategoryId}
              loading={!!selectedItem && publishingItemId === selectedItem.key}
              onClick={() => selectedItem && publishItem(selectedItem)}>
              一键上架
            </Button>
          </Space>
        }
      >
        {previewLoading || !preview ? (
          <div style={{ minHeight: 200, display: 'grid', placeItems: 'center', color: '#ababab' }}>
            {previewLoading ? '加载中...' : '暂无数据'}
          </div>
        ) : (
          <PublishPreviewPanel preview={preview} selectedCategoryId={selectedCategoryId}
            onCategoryChange={setSelectedCategoryId} />
        )}
      </Modal>
    </div>
  );
}
