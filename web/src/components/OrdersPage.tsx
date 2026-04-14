'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, Select, Table, Tag, Modal, Descriptions, Image } from 'antd';
import { OrderedListOutlined, ClockCircleOutlined, CarOutlined, CheckCircleOutlined } from '@ant-design/icons';

interface OrderItem {
  orderSn: string; goodsName: string; skuName: string; quantity: number;
  thumbUrl: string; orderStatus: number; orderCreateTime: number;
  orderAmount: { amount: string; currencyCode: string } | null;
  spec: string;
}

interface ParentOrderMap {
  parentOrderSn: string;
  parentOrderStatus: number;
  parentOrderTime: number;
  parentShippingTime: number;
  latestDeliveryTime: number;
  shippingMethod: number;
  orderPaymentType: string;
  regionId: number;
  siteId: number;
}

interface Order {
  parentOrderMap: ParentOrderMap;
  orderList: OrderItem[];
}

const STATUS_MAP: Record<number, { text: string; color: string }> = {
  1: { text: '待发货', color: 'orange' },
  2: { text: '已发货', color: 'blue' },
  3: { text: '已完成', color: 'green' },
  4: { text: '已取消', color: 'red' },
  5: { text: '已签收', color: 'green' },
  6: { text: '已退款', color: 'red' },
};

const STATUS_OPTIONS = [
  { value: '', label: '全部' },
  ...Object.entries(STATUS_MAP).map(([k, v]) => ({ value: k, label: v.text })),
];

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [dateAfter, setDateAfter] = useState('');
  const [dateBefore, setDateBefore] = useState('');
  const [detail, setDetail] = useState<Order | null>(null);
  const pageSize = 20;

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page_no: String(page), page_size: String(pageSize) });
      if (statusFilter) params.set('parent_order_status', statusFilter);
      if (dateAfter) params.set('create_after', dateAfter);
      if (dateBefore) params.set('create_before', dateBefore);
      const resp = await fetch(`/api/temu/orders/?${params}`);
      const json = await resp.json();
      if (json.code === 0) { setOrders(json.data?.result?.pageItems || []); setTotal(json.data?.result?.totalItemNum || 0); }
    } catch {}
    setLoading(false);
  }, [page, statusFilter, dateAfter, dateBefore]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  const pending = orders.filter(o => o.parentOrderMap?.parentOrderStatus === 1).length;
  const shipped = orders.filter(o => o.parentOrderMap?.parentOrderStatus === 2).length;
  const done = orders.filter(o => {
    const s = o.parentOrderMap?.parentOrderStatus;
    return s === 3 || s === 5;
  }).length;

  const stats = [
    { label: '订单总数', value: total, icon: <OrderedListOutlined />, cls: 'blue' },
    { label: '待发货', value: pending, icon: <ClockCircleOutlined />, cls: 'orange' },
    { label: '已发货', value: shipped, icon: <CarOutlined />, cls: 'blue' },
    { label: '已完成', value: done, icon: <CheckCircleOutlined />, cls: 'green' },
  ];

  const columns = [
    {
      title: '订单号', key: 'sn', width: 200,
      render: (_: any, r: Order) => <code style={{ fontSize: 12, fontWeight: 500 }}>{r.parentOrderMap?.parentOrderSn || '-'}</code>,
    },
    {
      title: '商品', key: 'goods',
      render: (_: any, r: Order) => {
        const first = r.orderList?.[0];
        if (!first) return '-';
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {first.thumbUrl && <img src={first.thumbUrl} alt="" style={{ width: 28, height: 28, borderRadius: 4, objectFit: 'cover' }} />}
            <span style={{ fontSize: 13, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{first.goodsName}</span>
            {r.orderList?.length > 1 && <span style={{ color: 'var(--accent)', marginLeft: 2, fontSize: 11 }}>+{r.orderList.length - 1}</span>}
          </div>
        );
      },
    },
    {
      title: '子单', key: 'sub', width: 60,
      render: (_: any, r: Order) => r.orderList?.length || 0,
    },
    {
      title: '状态', key: 'status', width: 90,
      render: (_: any, r: Order) => {
        const s = r.parentOrderMap?.parentOrderStatus;
        const st = STATUS_MAP[s] || { text: `${s ?? '-'}`, color: '' };
        return <Tag color={st.color}>{st.text}</Tag>;
      },
    },
    {
      title: '下单时间', key: 'time', width: 160,
      render: (_: any, r: Order) => {
        const t = r.parentOrderMap?.parentOrderTime;
        return <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{t ? new Date(t * 1000).toLocaleString('zh-CN') : '-'}</span>;
      },
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="sh-stat-row">
        {stats.map(s => (
          <div key={s.label} className="sh-stat-card">
            <div className="sh-stat-inner">
              <div className={`sh-stat-icon ${s.cls}`}>{s.icon}</div>
              <div><div className="sh-stat-label">{s.label}</div><div className="sh-stat-value">{s.value}</div></div>
            </div>
          </div>
        ))}
      </div>

      <Card className="sh-card" bodyStyle={{ padding: '12px 0 0' }}>
        <div style={{ padding: '0 16px', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <Select value={statusFilter || undefined} onChange={v => { setStatusFilter(v || ''); setPage(1); }}
            options={STATUS_OPTIONS} style={{ width: 120 }} placeholder="全部" allowClear size="small" />
          <input type="date" value={dateAfter} onChange={e => { setDateAfter(e.target.value); setPage(1); }}
            style={{ padding: '4px 8px', border: '1px solid var(--border-strong)', borderRadius: 4, fontSize: 12, color: 'var(--text-secondary)' }} />
          <span style={{ color: 'var(--text-tertiary)', fontSize: 12 }}>—</span>
          <input type="date" value={dateBefore} onChange={e => { setDateBefore(e.target.value); setPage(1); }}
            style={{ padding: '4px 8px', border: '1px solid var(--border-strong)', borderRadius: 4, fontSize: 12, color: 'var(--text-secondary)' }} />
        </div>
        <div className="sh-table">
          <Table columns={columns} dataSource={orders}
            rowKey={(r: Order) => r.parentOrderMap?.parentOrderSn || Math.random().toString()}
            loading={loading}
            onRow={(r) => ({ onClick: () => setDetail(r), style: { cursor: 'pointer' } })}
            pagination={{ current: page, pageSize, total, showTotal: t => `共 ${t} 个`, onChange: p => setPage(p), size: 'small' }} />
        </div>
      </Card>

      <Modal title={<span style={{ fontSize: 14, fontWeight: 600 }}>订单详情</span>}
        open={!!detail} onCancel={() => setDetail(null)} footer={null} width={600}>
        {detail && (
          <div>
            <Descriptions column={2} bordered size="small" style={{ marginBottom: 12 }}>
              <Descriptions.Item label="订单号"><code style={{ fontSize: 12 }}>{detail.parentOrderMap?.parentOrderSn}</code></Descriptions.Item>
              <Descriptions.Item label="状态">
                <Tag color={STATUS_MAP[detail.parentOrderMap?.parentOrderStatus]?.color}>
                  {STATUS_MAP[detail.parentOrderMap?.parentOrderStatus]?.text || '-'}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="子单数">{detail.orderList?.length || 0}</Descriptions.Item>
              <Descriptions.Item label="下单时间">
                {detail.parentOrderMap?.parentOrderTime ? new Date(detail.parentOrderMap.parentOrderTime * 1000).toLocaleString('zh-CN') : '-'}
              </Descriptions.Item>
              {detail.parentOrderMap?.latestDeliveryTime && (
                <Descriptions.Item label="最迟发货" span={2}>
                  {new Date(detail.parentOrderMap.latestDeliveryTime * 1000).toLocaleString('zh-CN')}
                </Descriptions.Item>
              )}
            </Descriptions>
            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>子订单</div>
            {(detail.orderList || []).map((item, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--divider)' }}>
                {item.thumbUrl && <Image src={item.thumbUrl} width={40} height={40} style={{ borderRadius: 6, objectFit: 'cover' }} />}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.goodsName}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{item.spec || item.skuName} × {item.quantity}</div>
                </div>
                {item.orderAmount && <span style={{ fontWeight: 500, fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>{item.orderAmount.currencyCode} {item.orderAmount.amount}</span>}
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
